import { beforeEach, describe, expect, it } from 'vitest'
import { DEMO_INCIDENT } from './incidents.ts'
import { buildDemoPatients, DEMO_PATIENT_COUNT, seedDemoIncident } from './demoSeed.ts'
import { clearPatients, listPatients } from './localStore.ts'
import { CATEGORY_ORDER, type Category } from '../triage/types.ts'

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
