import { describe, expect, it } from 'vitest'
import { EMPTY_INPUTS, type Category, type InferenceRoute, type Patient } from '../../triage/types.ts'
import {
  boardRouteStats,
  countPatients,
  medicSummaries,
  reviewPatients,
  routeStats,
} from './boardStats.ts'

function patient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'p1',
    tagNumber: 'M1-001',
    category: 'GREEN',
    rulesReasonPath: ['Can walk → GREEN'],
    inputs: EMPTY_INPUTS,
    needsReview: false,
    note: '',
    injuries: [],
    ageGroup: 'adult',
    route: 'ON_DEVICE',
    location: { lat: 0, lng: 0 },
    medicId: 'medic-1',
    status: 'ON_SCENE',
    createdAtClient: 1,
    history: [],
    ...overrides,
  }
}

const of = (category: Category, overrides: Partial<Patient> = {}) =>
  patient({ category, ...overrides })

describe('countPatients', () => {
  it('counts an empty board as all zeroes', () => {
    expect(countPatients([])).toEqual({
      byCategory: { RED: 0, YELLOW: 0, GREEN: 0, BLACK: 0 },
      total: 0,
      transported: 0,
      onScene: 0,
      needsReview: 0,
    })
  })

  it('counts each category, transported and review flags', () => {
    const counts = countPatients([
      of('RED'),
      of('RED', { status: 'TRANSPORTED' }),
      of('YELLOW', { needsReview: true }),
      of('GREEN'),
      of('BLACK'),
    ])
    expect(counts.byCategory).toEqual({ RED: 2, YELLOW: 1, GREEN: 1, BLACK: 1 })
    expect(counts.total).toBe(5)
    expect(counts.transported).toBe(1)
    expect(counts.onScene).toBe(4)
    expect(counts.needsReview).toBe(1)
  })
})

describe('routeStats', () => {
  it('reports zeroes with no patients', () => {
    expect(routeStats([])).toEqual({
      total: 0,
      counts: { ON_DEVICE: 0, CLOUD: 0, RULES_ONLY: 0 },
      percentages: { ON_DEVICE: 0, CLOUD: 0, RULES_ONLY: 0 },
    })
  })

  it('counts each route', () => {
    const stats = routeStats([
      patient({ route: 'ON_DEVICE' }),
      patient({ route: 'ON_DEVICE' }),
      patient({ route: 'CLOUD' }),
      patient({ route: 'RULES_ONLY' }),
    ])
    expect(stats.counts).toEqual({ ON_DEVICE: 2, CLOUD: 1, RULES_ONLY: 1 })
    expect(stats.percentages).toEqual({ ON_DEVICE: 50, CLOUD: 25, RULES_ONLY: 25 })
  })

  it('always sums the percentages to 100', () => {
    const routes: InferenceRoute[] = ['ON_DEVICE', 'CLOUD', 'RULES_ONLY']
    for (let size = 1; size <= 40; size += 1) {
      const patients = Array.from({ length: size }, (_, index) =>
        patient({ route: routes[index % routes.length] }),
      )
      const { percentages } = routeStats(patients)
      const sum = percentages.ON_DEVICE + percentages.CLOUD + percentages.RULES_ONLY
      expect(sum).toBe(100)
    }
  })

  it('gives the leftover point to the largest remainder', () => {
    // 1/3 each → 33.33 each → 33 + 33 + 33 = 99, one point to the first.
    const stats = routeStats([
      patient({ route: 'ON_DEVICE' }),
      patient({ route: 'CLOUD' }),
      patient({ route: 'RULES_ONLY' }),
    ])
    expect(stats.percentages).toEqual({ ON_DEVICE: 34, CLOUD: 33, RULES_ONLY: 33 })
  })
})

describe('reviewPatients', () => {
  it('keeps only flagged patients', () => {
    const flagged = of('YELLOW', { needsReview: true, id: 'a' })
    expect(reviewPatients([of('RED'), flagged])).toEqual([flagged])
  })

  it('orders by urgency, then by age of the tag', () => {
    const green = of('GREEN', { needsReview: true, id: 'g', createdAtClient: 1 })
    const redLate = of('RED', { needsReview: true, id: 'r2', createdAtClient: 9 })
    const redEarly = of('RED', { needsReview: true, id: 'r1', createdAtClient: 2 })
    expect(reviewPatients([green, redLate, redEarly]).map((p) => p.id)).toEqual(['r1', 'r2', 'g'])
  })
})

describe('medicSummaries', () => {
  it('groups by medic and keeps the latest tag time', () => {
    const summaries = medicSummaries([
      patient({ medicId: 'm1', tagNumber: 'M1-001', createdAtClient: 10 }),
      patient({ medicId: 'm1', tagNumber: 'M1-002', createdAtClient: 30, status: 'TRANSPORTED' }),
      patient({ medicId: 'm2', tagNumber: 'M2-001', createdAtClient: 20 }),
    ])
    expect(summaries).toEqual([
      { medicId: 'm1', shortId: 'M1', count: 2, onScene: 1, lastAt: 30 },
      { medicId: 'm2', shortId: 'M2', count: 1, onScene: 1, lastAt: 20 },
    ])
  })

  it('is empty with no patients', () => {
    expect(medicSummaries([])).toEqual([])
  })
})

describe('boardRouteStats', () => {
  const seeded = (route: InferenceRoute) =>
    patient({ route, medicId: 'demo-medic-1', demoSeededAt: 1 })

  it('counts only tags made by medics when there are any', () => {
    const stats = boardRouteStats([
      seeded('ON_DEVICE'),
      seeded('ON_DEVICE'),
      seeded('ON_DEVICE'),
      patient({ route: 'CLOUD', medicId: 'uid-1' }),
    ])
    expect(stats.seeded).toBe(false)
    expect(stats.total).toBe(1)
    expect(stats.percentages.CLOUD).toBe(100)
  })

  it('treats a legacy seed without demoSeededAt as demo data', () => {
    const stats = boardRouteStats([
      patient({ route: 'ON_DEVICE', medicId: 'demo-medic-2' }),
      patient({ route: 'RULES_ONLY', medicId: 'uid-1' }),
    ])
    expect(stats.total).toBe(1)
    expect(stats.counts.RULES_ONLY).toBe(1)
  })

  it('falls back to the seeded figures, flagged, when no medic has tagged', () => {
    const stats = boardRouteStats([seeded('ON_DEVICE'), seeded('CLOUD')])
    expect(stats.seeded).toBe(true)
    expect(stats.total).toBe(2)
  })

  it('is empty and unflagged with no patients', () => {
    expect(boardRouteStats([])).toMatchObject({ total: 0, seeded: false })
  })
})
