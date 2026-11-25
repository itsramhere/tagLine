import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_INCIDENT } from './incidents.ts'
import {
  buildDemoPatients,
  DEMO_PATIENT_COUNT,
  DEMO_REFRESH_THRESHOLD_MS,
  seedDemoIncident,
} from './demoSeed.ts'
import { clearPatients, listPatients } from './localStore.ts'
import { CATEGORY_ORDER, type Category, type Patient } from '../triage/types.ts'
import { dueForRetriage } from '../triage/retriage.ts'

const NOW = 1_700_000_000_000

function counts(patients: { category: Category }[]): Record<Category, number> {
  const result: Record<Category, number> = { RED: 0, YELLOW: 0, GREEN: 0, BLACK: 0 }
  for (const patient of patients) result[patient.category] += 1
  return result
}

describe('buildDemoPatients', () => {
  it('builds 25 casualties', () => {
    expect(DEMO_PATIENT_COUNT).toBe(25)
    expect(buildDemoPatients(NOW)).toHaveLength(25)
  })

  it('uses the realistic mix: ~15% RED, ~25% YELLOW, ~55% GREEN, ~5% BLACK', () => {
    expect(counts(buildDemoPatients(NOW))).toEqual({ RED: 4, YELLOW: 6, GREEN: 14, BLACK: 1 })
  })

  it('lets the rules engine decide every category', () => {
    for (const patient of buildDemoPatients(NOW)) {
      expect(CATEGORY_ORDER).toContain(patient.category)
      expect(patient.rulesReasonPath.length).toBeGreaterThan(0)
      expect(patient.history).toHaveLength(1)
      expect(patient.history[0].category).toBe(patient.category)
    }
  })

  it('gives every casualty a unique, formatted tag number', () => {
    const tags = buildDemoPatients(NOW).map((patient) => patient.tagNumber)
    expect(new Set(tags).size).toBe(tags.length)
    for (const tag of tags) expect(tag).toMatch(/^M[1-4]-\d{3}$/)
  })

  it('scatters casualties around the incident centre', () => {
    for (const patient of buildDemoPatients(NOW)) {
      expect(Math.abs(patient.location.lat - DEMO_INCIDENT.center.lat)).toBeLessThan(0.0015)
      expect(Math.abs(patient.location.lng - DEMO_INCIDENT.center.lng)).toBeLessThan(0.0015)
    }
  })

  it('is deterministic for a given clock', () => {
    expect(buildDemoPatients(NOW)).toEqual(buildDemoPatients(NOW))
  })

  it('stamps tags in the past, oldest first', () => {
    const patients = buildDemoPatients(NOW)
    for (let index = 1; index < patients.length; index += 1) {
      expect(patients[index].createdAtClient).toBeGreaterThan(patients[index - 1].createdAtClient)
    }
    expect(patients.at(-1)!.createdAtClient).toBeLessThan(NOW)
  })

  it('marks children as children', () => {
    const child = buildDemoPatients(NOW).find((patient) => patient.inputs.ageYears === 6)
    expect(child?.ageGroup).toBe('child')
  })

  it('covers all three inference routes so the routing stats are not flat', () => {
    const routes = new Set(buildDemoPatients(NOW).map((patient) => patient.route))
    expect(routes).toEqual(new Set(['ON_DEVICE', 'CLOUD', 'RULES_ONLY']))
  })

  it('records realistic "Can\'t assess" choices and tags from them', () => {
    const patients = buildDemoPatients(NOW)

    const uncounted = patients.find((patient) => patient.notAssessed?.includes('respRate'))
    expect(uncounted?.category).toBe('RED')
    expect(uncounted?.rulesReasonPath.join(' ')).toContain('Rate not counted')

    const noCapRefill = patients.find((patient) => patient.notAssessed?.includes('capRefillSec'))
    expect(noCapRefill?.category).toBe('YELLOW')
    expect(noCapRefill?.rulesReasonPath.join(' ')).toContain('Cap refill not checked')

    const noPulse = patients.find((patient) => patient.notAssessed?.includes('radialPulse'))
    expect(noPulse?.category).toBe('YELLOW')
    expect(noPulse?.rulesReasonPath.join(' ')).toContain('Radial pulse not checked')
  })

  it('copies the skips into the history entry', () => {
    for (const patient of buildDemoPatients(NOW)) {
      expect(patient.history[0].notAssessed).toEqual(patient.notAssessed)
    }
  })

  it('seeds 2 overdue RED and 1 overdue YELLOW for the re-check demo', () => {
    const overdue = buildDemoPatients(NOW).filter((patient) => dueForRetriage(patient, NOW).due)
    expect(overdue.filter((patient) => patient.category === 'RED')).toHaveLength(2)
    expect(overdue.filter((patient) => patient.category === 'YELLOW')).toHaveLength(1)
  })
})

describe('seedDemoIncident', () => {
  beforeEach(() => {
    clearPatients()
  })

  it('inserts the demo casualties into the local store', () => {
    const result = seedDemoIncident({ now: NOW })
    expect(result).toEqual({ seeded: 25, skipped: false })
    expect(listPatients()).toHaveLength(25)
  })

  it('refuses to double-seed', () => {
    seedDemoIncident({ now: NOW })
    expect(seedDemoIncident({ now: NOW })).toEqual({ seeded: 0, skipped: true })
    expect(listPatients()).toHaveLength(25)
  })

  it('re-seeds when forced', () => {
    seedDemoIncident({ now: NOW })
    expect(seedDemoIncident({ now: NOW, force: true })).toEqual({ seeded: 25, skipped: false })
    expect(listPatients()).toHaveLength(50)
  })
})

describe('demo clock on patient load', () => {
  let store: typeof import('./localStore.ts')
  const mirrorPatch = vi.fn()
  const offset = 30 * 60 * 60 * 1000
  const later = NOW + offset

  function storedDemoPatients(legacy = false): Patient[] {
    return buildDemoPatients(NOW).map((patient, index) => {
      const stored = {
        ...patient,
        id: `demo-${index}`,
        createdAt: patient.createdAtClient + 1000,
      }
      if (legacy) delete stored.demoSeededAt
      return stored
    })
  }

  beforeEach(async () => {
    const values = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    })
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    vi.resetModules()
    store = await import('./localStore.ts')
    await import('./demoClock.ts')
    mirrorPatch.mockClear()
    store.setRemoteMirror({ insert: vi.fn(), patch: mirrorPatch, clear: vi.fn() })
    expect(mirrorPatch).not.toHaveBeenCalled()
  })

  afterEach(() => {
    store.setRemoteMirror(null)
    store.clearPatients()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('refreshes a legacy seed arriving in the first snapshot after 30 hours', () => {
    expect(store.listPatients()).toEqual([])
    const before = storedDemoPatients(true)
    const first = before[0]
    first.history.push({
      at: first.createdAtClient + 2000,
      category: first.category,
      by: 'commander',
      kind: 'OVERRIDE',
    })
    vi.setSystemTime(later)
    store.applyRemotePatients(before)
    const refreshed = store.listPatients()

    expect(refreshed).toHaveLength(25)
    expect(mirrorPatch).toHaveBeenCalledTimes(25)
    for (const [index, patient] of refreshed.entries()) {
      const original = before[index]
      const patch = {
        createdAtClient: original.createdAtClient + offset,
        history: original.history.map((entry) => ({ ...entry, at: entry.at + offset })),
        demoSeededAt: later,
      }
      expect(patient).toEqual({ ...original, ...patch })
      expect(mirrorPatch).toHaveBeenNthCalledWith(index + 1, patient.id, patch)
      expect(patient.createdAt).toBe(original.createdAt)
    }
    const overdue = refreshed.filter((patient) => dueForRetriage(patient, later).due)
    expect(overdue).toHaveLength(3)
    expect(overdue.filter((patient) => patient.category === 'RED')).toHaveLength(2)
    expect(overdue.filter((patient) => patient.category === 'YELLOW')).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem('tagline.patients.v1')!)).toEqual(
      JSON.parse(JSON.stringify(refreshed)),
    )
  })

  it.each([false, true])('leaves a 10-minute-old seed untouched (legacy: %s)', (legacy) => {
    const patients = storedDemoPatients(legacy)
    vi.setSystemTime(NOW + 10 * 60_000)
    store.applyRemotePatients(patients)

    expect(store.listPatients()).toEqual(patients)
    expect(mirrorPatch).not.toHaveBeenCalled()
  })

  it('refreshes only after the 30-minute threshold', () => {
    const patients = storedDemoPatients()
    expect(DEMO_REFRESH_THRESHOLD_MS).toBe(30 * 60_000)
    vi.setSystemTime(NOW + DEMO_REFRESH_THRESHOLD_MS)
    store.applyRemotePatients(patients)
    expect(mirrorPatch).not.toHaveBeenCalled()

    vi.setSystemTime(NOW + DEMO_REFRESH_THRESHOLD_MS + 1)
    store.applyRemotePatients(patients)
    expect(mirrorPatch).toHaveBeenCalledTimes(25)
  })

  it('does not patch again when the refreshed snapshot comes back', () => {
    vi.setSystemTime(later)
    store.applyRemotePatients(storedDemoPatients())
    const refreshed = store.listPatients()
    expect(mirrorPatch).toHaveBeenCalledTimes(25)
    mirrorPatch.mockClear()

    store.applyRemotePatients(refreshed)
    expect(store.listPatients()).toEqual(refreshed)
    expect(mirrorPatch).not.toHaveBeenCalled()
  })

  it('preserves user patients even with a demo tag number and baseline', () => {
    const demo = storedDemoPatients()
    const userPatient = { ...demo[0], id: 'user-patient', medicId: 'local-medic' }
    vi.setSystemTime(later)
    store.applyRemotePatients([...demo, userPatient])

    expect(store.findPatient(userPatient.id)).toEqual(userPatient)
    expect(mirrorPatch).toHaveBeenCalledTimes(25)
    expect(mirrorPatch.mock.calls.some(([id]) => id === userPatient.id)).toBe(false)
  })

  it('refreshes persisted patients once at startup without Firebase', async () => {
    const before = storedDemoPatients()
    localStorage.setItem('tagline.patients.v1', JSON.stringify(before))
    vi.setSystemTime(later)
    vi.resetModules()
    const reloadedStore = await import('./localStore.ts')
    await import('./demoClock.ts')

    expect(reloadedStore.listPatients()).toEqual(
      before.map((patient) => ({
        ...patient,
        createdAtClient: patient.createdAtClient + offset,
        history: patient.history.map((entry) => ({ ...entry, at: entry.at + offset })),
        demoSeededAt: later,
      })),
    )
    expect(
      reloadedStore.listPatients().filter((patient) => dueForRetriage(patient, later).due),
    ).toHaveLength(3)
  })
})
