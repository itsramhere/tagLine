import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildDemoPatients } from '../data/demoSeed.ts'
import type { Patient } from '../triage/types.ts'
import { decodeTag, encodeTag } from './tagCode.ts'

const NOW = 1_700_000_000_000
const INCIDENT_ID = 'demo-route-9'

describe('importRelayedTag', () => {
  let store: typeof import('../data/localStore.ts')
  let importer: typeof import('./importTag.ts')

  beforeEach(async () => {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    })
    vi.resetModules()
    store = await import('../data/localStore.ts')
    importer = await import('./importTag.ts')
  })

  afterEach(() => {
    store.clearPatients()
    vi.unstubAllGlobals()
  })

  function makeDecoded(overrides: Partial<Patient> = {}, incidentId = INCIDENT_ID) {
    const base: Patient = {
      ...buildDemoPatients(NOW)[0],
      id: 'patient-abc-123',
      ...overrides,
    }
    const decoded = decodeTag(encodeTag(base, incidentId))
    if (!decoded.ok) throw new Error('expected valid encoded tag')
    return decoded
  }

  it('adds a new patient preserving its id and setting relayedVia/relayedAt', () => {
    const decoded = makeDecoded()
    const res = importer.importRelayedTag(decoded, INCIDENT_ID, NOW + 5000)

    expect(res).toBe('added')
    const saved = store.findPatient('patient-abc-123')
    expect(saved).toBeDefined()
    expect(saved?.id).toBe('patient-abc-123')
    expect(saved?.relayedVia).toBe('QR')
    expect(saved?.relayedAt).toBe(NOW + 5000)
  })

  it('returns unchanged on a duplicate import with the same history timestamp', () => {
    const decoded = makeDecoded()
    expect(importer.importRelayedTag(decoded, INCIDENT_ID, NOW + 5000)).toBe('added')
    expect(importer.importRelayedTag(decoded, INCIDENT_ID, NOW + 9000)).toBe('unchanged')
    expect(store.listPatients()).toHaveLength(1)
    expect(store.findPatient('patient-abc-123')?.relayedAt).toBe(NOW + 5000)
  })

  it('updates an existing patient when the decoded history is newer', () => {
    const initial = makeDecoded()
    expect(importer.importRelayedTag(initial, INCIDENT_ID, NOW + 1000)).toBe('added')

    const updated = makeDecoded({
      category: 'YELLOW',
      note: 'Re-checked and stable',
      status: 'TRANSPORTED',
      history: [
        ...initial.patient.history,
        { at: NOW + 60_000, category: 'YELLOW', by: initial.patient.medicId, kind: 'TRIAGE' },
      ],
    })

    const res = importer.importRelayedTag(updated, INCIDENT_ID, NOW + 70_000)
    expect(res).toBe('updated')
    const saved = store.findPatient('patient-abc-123')
    expect(saved?.category).toBe('YELLOW')
    expect(saved?.note).toBe('Re-checked and stable')
    expect(saved?.status).toBe('TRANSPORTED')
    expect(saved?.relayedVia).toBe('QR')
    expect(saved?.relayedAt).toBe(NOW + 70_000)
    expect(store.listPatients()).toHaveLength(1)
  })

  it('rejects a tag from a different incident without touching the store', () => {
    const decoded = makeDecoded({}, 'other-incident')
    const res = importer.importRelayedTag(decoded, INCIDENT_ID, NOW + 5000)

    expect(res).toBe('wrong-incident')
    expect(store.listPatients()).toHaveLength(0)
  })
})
