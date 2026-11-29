import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_INPUTS, type Patient } from '../triage/types.ts'
import { decideRoute, routeHandoff } from './router.ts'
import * as capability from './capability.ts'
import * as remoteConfig from '../firebase/remoteConfig.ts'
import * as handoffModule from './handoff.ts'

function samplePatient(): Patient {
  return {
    id: 'p-1',
    tagNumber: 'M2-007',
    category: 'RED',
    rulesReasonPath: ['Not walking', 'RR 34 > 30 → RED'],
    inputs: { ...EMPTY_INPUTS, canWalk: false, respRate: 34 },
    needsReview: false,
    note: 'Adult male, RR 34.',
    injuries: [],
    ageGroup: 'adult',
    route: 'RULES_ONLY',
    location: { lat: 37.77, lng: -122.41 },
    medicId: 'medic-2',
    status: 'ON_SCENE',
    createdAtClient: Date.now() - 10 * 60_000,
    history: [{ at: Date.now() - 10 * 60_000, category: 'RED', by: 'medic-2', kind: 'TRIAGE' }],
  }
}

describe('decideRoute', () => {
  it('prefers the on-device model when it is available and enabled', () => {
    expect(decideRoute({ online: true, onDeviceAvailable: true, onDeviceEnabled: true })).toBe(
      'ON_DEVICE',
    )
  })

  it('still uses the on-device model with no network', () => {
    expect(decideRoute({ online: false, onDeviceAvailable: true, onDeviceEnabled: true })).toBe(
      'ON_DEVICE',
    )
  })

  it('falls back to the cloud when the kill switch is on', () => {
    expect(decideRoute({ online: true, onDeviceAvailable: true, onDeviceEnabled: false })).toBe(
      'CLOUD',
    )
  })

  it('falls back to the cloud when no on-device model is present', () => {
    expect(decideRoute({ online: true, onDeviceAvailable: false, onDeviceEnabled: true })).toBe(
      'CLOUD',
    )
  })

  it('uses rules only when offline with no on-device model', () => {
    expect(decideRoute({ online: false, onDeviceAvailable: false, onDeviceEnabled: true })).toBe(
      'RULES_ONLY',
    )
  })

  it('uses rules only when offline and the kill switch is on', () => {
    expect(decideRoute({ online: false, onDeviceAvailable: true, onDeviceEnabled: false })).toBe(
      'RULES_ONLY',
    )
  })
})

describe('routeHandoff', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)
    vi.spyOn(remoteConfig, 'getRetriageConfig').mockReturnValue({ redMin: 5, yellowMin: 10 })
    vi.spyOn(remoteConfig, 'getConfig').mockReturnValue({
      ...remoteConfig.REMOTE_CONFIG_DEFAULTS,
      ondevice_enabled: true,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('returns the deterministic fallback with route RULES_ONLY when offline with no on-device model', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    vi.spyOn(capability, 'getOnDeviceAvailability').mockResolvedValue('unavailable')
    const writeSpy = vi.spyOn(handoffModule, 'writeHandoff')

    const patient = samplePatient()
    const result = await routeHandoff(patient)

    expect(writeSpy).not.toHaveBeenCalled()
    expect(result.route).toBe('RULES_ONLY')
    expect(result.latencyMs).toBe(0)
    expect(result.situation).toContain('M2-007')
    expect(result.triage).toContain('Immediate (RED) by protocol')
    expect(result.concerns).toContain('Re-check overdue by 5 min: last assessed 10 min ago.')
  })

  it('falls back to RULES_ONLY without rejecting when writeHandoff throws', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    vi.spyOn(capability, 'getOnDeviceAvailability').mockResolvedValue('available')
    vi.spyOn(handoffModule, 'writeHandoff').mockRejectedValue(new Error('model failure'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const patient = samplePatient()
    const result = await routeHandoff(patient)

    expect(result.route).toBe('RULES_ONLY')
    expect(result.situation).toContain('M2-007')
    expect(result.triage).toContain('Immediate (RED) by protocol')
    expect(result.concerns).toContain('Re-check overdue by 5 min: last assessed 10 min ago.')
  })

  it('resolves to fallback with route RULES_ONLY when getOnDeviceAvailability rejects', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    vi.spyOn(capability, 'getOnDeviceAvailability').mockRejectedValue(new Error('probe failed'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const patient = samplePatient()
    const result = await routeHandoff(patient)

    expect(result.route).toBe('RULES_ONLY')
    expect(result.situation).toContain('M2-007')
    expect(result.triage).toContain('Immediate (RED) by protocol')
    expect(result.concerns).toContain('Re-check overdue by 5 min: last assessed 10 min ago.')
  })

  it('passes Remote Config re-check thresholds through to the model handoff', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    vi.spyOn(capability, 'getOnDeviceAvailability').mockResolvedValue('available')
    const patient = samplePatient()
    const handoff = handoffModule.fallbackHandoff(patient, Date.now())
    const writeSpy = vi.spyOn(handoffModule, 'writeHandoff').mockResolvedValue({
      handoff,
      route: 'ON_DEVICE',
    })

    const result = await routeHandoff(patient)

    expect(writeSpy).toHaveBeenCalledWith(patient, {
      cloudOnly: false,
      retriage: { redMin: 5, yellowMin: 10 },
    })
    expect(result.route).toBe('ON_DEVICE')
  })

  it('still resolves to fallback if reading the re-check configuration throws', async () => {
    vi.spyOn(remoteConfig, 'getRetriageConfig').mockImplementation(() => {
      throw new Error('config failure')
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const result = await routeHandoff(samplePatient())

    expect(result.route).toBe('RULES_ONLY')
    expect(result.concerns).toBe('None recorded.')
  })
})
