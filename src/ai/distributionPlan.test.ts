import { describe, expect, it, vi } from 'vitest'
import { HOSPITALS } from '../data/hospitals.ts'
import { EMPTY_INPUTS, type Patient } from '../triage/types.ts'
import {
  DISTRIBUTION_PLAN_SCHEMA,
  DISTRIBUTION_PLAN_SYSTEM_PROMPT,
  buildDistributionPlanPrompt,
  distanceKm,
  generateDistributionPlan,
  parseDistributionPlan,
  transportablePatients,
} from './distributionPlan.ts'

const mockReply = vi.hoisted(() => ({ text: '' }))
vi.mock('./models.ts', () => ({
  getCloudModel: vi.fn(async () => ({
    generateContent: async () => ({ response: { text: () => mockReply.text } }),
  })),
}))


const CENTER = { lat: 37.7749, lng: -122.4194 }

function patient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'p1',
    tagNumber: 'M1-001',
    category: 'RED',
    rulesReasonPath: ['Not walking'],
    inputs: EMPTY_INPUTS,
    needsReview: false,
    note: '',
    injuries: [],
    ageGroup: 'adult',
    route: 'ON_DEVICE',
    location: CENTER,
    medicId: 'medic-1',
    status: 'ON_SCENE',
    createdAtClient: 1,
    history: [],
    ...overrides,
  }
}

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(CENTER, CENTER)).toBe(0)
  })

  it('matches a known distance', () => {
    // San Francisco → Oakland is about 13 km.
    expect(distanceKm(CENTER, { lat: 37.8044, lng: -122.2712 })).toBeGreaterThan(12)
    expect(distanceKm(CENTER, { lat: 37.8044, lng: -122.2712 })).toBeLessThan(15)
  })

  it('is symmetric', () => {
    const a = { lat: 37.7, lng: -122.4 }
    const b = { lat: 37.8, lng: -122.5 }
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 10)
  })
})

describe('transportablePatients', () => {
  it('drops BLACK and already-transported casualties', () => {
    const red = patient({ id: 'a', tagNumber: 'M1-001', category: 'RED' })
    const black = patient({ id: 'b', tagNumber: 'M1-002', category: 'BLACK' })
    const gone = patient({ id: 'c', tagNumber: 'M1-003', status: 'TRANSPORTED' })
    expect(transportablePatients([red, black, gone]).map((p) => p.id)).toEqual(['a'])
  })

  it('orders by when the tag was created', () => {
    const late = patient({ id: 'late', tagNumber: 'M1-002', createdAtClient: 20 })
    const early = patient({ id: 'early', tagNumber: 'M1-001', createdAtClient: 10 })
    expect(transportablePatients([late, early]).map((p) => p.id)).toEqual(['early', 'late'])
  })
})

describe('buildDistributionPlanPrompt', () => {
  it('lists the incident centre, casualties and hospitals', () => {
    const prompt = buildDistributionPlanPrompt(
      [patient({ tagNumber: 'M1-001', category: 'RED', injuries: ['flail chest'] })],
      HOSPITALS,
      CENTER,
    )
    expect(prompt).toContain('Incident centre: 37.7749, -122.4194')
    expect(prompt).toContain('Casualties to move (1):')
    expect(prompt).toContain('M1-001 RED adult — flail chest')
    expect(prompt).toContain(`Hospitals (${HOSPITALS.length}):`)
    expect(prompt).toContain('harbor-general Harbor General')
  })

  it('says "none" when nothing can be moved', () => {
    const prompt = buildDistributionPlanPrompt([], HOSPITALS, CENTER)
    expect(prompt).toContain('Casualties to move (0):\nnone')
  })

  it('describes hospital capability and distance', () => {
    const prompt = buildDistributionPlanPrompt([], HOSPITALS, CENTER)
    expect(prompt).toMatch(/harbor-general Harbor General — 12\/48 bays free, trauma L1, paediatric, burns, \d+\.\d km/)
    expect(prompt).toContain('richmond-field Richmond Field Station — 12/12 bays free, no trauma designation')
  })

  it('uses the stated age when there is one', () => {
    const prompt = buildDistributionPlanPrompt(
      [patient({ inputs: { ...EMPTY_INPUTS, ageYears: 6 }, ageGroup: 'child' })],
      HOSPITALS,
      CENTER,
    )
    expect(prompt).toContain('M1-001 RED 6y')
  })

  it('falls back to the age group and a placeholder for injuries', () => {
    const prompt = buildDistributionPlanPrompt(
      [patient({ ageGroup: 'unknown', injuries: [] })],
      HOSPITALS,
      CENTER,
    )
    expect(prompt).toContain('M1-001 RED unknown — no injuries recorded')
  })
})

describe('DISTRIBUTION_PLAN_SCHEMA', () => {
  it('requires a summary and assignments', () => {
    expect(DISTRIBUTION_PLAN_SCHEMA.required).toEqual(['summary', 'assignments'])
  })

  it('requires every assignment field', () => {
    expect(DISTRIBUTION_PLAN_SCHEMA.properties.assignments.items.required).toEqual([
      'tagNumber',
      'hospitalId',
      'priority',
      'rationale',
    ])
  })
})

describe('DISTRIBUTION_PLAN_SYSTEM_PROMPT', () => {
  it('puts RED before YELLOW and never transports BLACK', () => {
    expect(DISTRIBUTION_PLAN_SYSTEM_PROMPT).toContain('RED goes first, then YELLOW')
    expect(DISTRIBUTION_PLAN_SYSTEM_PROMPT).toContain('BLACK is not transported')
  })

  it('forbids overfilling a hospital', () => {
    expect(DISTRIBUTION_PLAN_SYSTEM_PROMPT).toContain('Never assign more patients')
  })
})

describe('parseDistributionPlan', () => {
  const patients = [
    patient({ id: 'a', tagNumber: 'M1-001' }),
    patient({ id: 'b', tagNumber: 'M1-002', category: 'YELLOW' }),
  ]

  it('parses a valid plan and sorts by priority', () => {
    const plan = parseDistributionPlan(
      JSON.stringify({
        summary: 'Two casualties, one hospital.',
        assignments: [
          { tagNumber: 'M1-002', hospitalId: 'mission-trauma', priority: 2, rationale: 'Delayed' },
          { tagNumber: 'M1-001', hospitalId: 'harbor-general', priority: 1, rationale: 'Immediate' },
        ],
      }),
      patients,
      HOSPITALS,
    )
    expect(plan.summary).toBe('Two casualties, one hospital.')
    expect(plan.assignments.map((a) => a.tagNumber)).toEqual(['M1-001', 'M1-002'])
    expect(plan.assignments[0].hospitalId).toBe('harbor-general')
  })

  it('drops assignments for casualties that do not exist', () => {
    const plan = parseDistributionPlan(
      JSON.stringify({
        summary: '',
        assignments: [{ tagNumber: 'M9-999', hospitalId: 'harbor-general', priority: 1, rationale: '' }],
      }),
      patients,
      HOSPITALS,
    )
    expect(plan.assignments).toEqual([])
  })

  it('drops assignments to hospitals that do not exist', () => {
    const plan = parseDistributionPlan(
      JSON.stringify({
        summary: '',
        assignments: [{ tagNumber: 'M1-001', hospitalId: 'made-up', priority: 1, rationale: '' }],
      }),
      patients,
      HOSPITALS,
    )
    expect(plan.assignments).toEqual([])
  })

  it('keeps only the first assignment per casualty', () => {
    const plan = parseDistributionPlan(
      JSON.stringify({
        summary: '',
        assignments: [
          { tagNumber: 'M1-001', hospitalId: 'harbor-general', priority: 1, rationale: 'first' },
          { tagNumber: 'M1-001', hospitalId: 'mission-trauma', priority: 2, rationale: 'second' },
        ],
      }),
      patients,
      HOSPITALS,
    )
    expect(plan.assignments).toHaveLength(1)
    expect(plan.assignments[0].rationale).toBe('first')
  })

  it('numbers missing priorities in order and clamps bad ones', () => {
    const plan = parseDistributionPlan(
      JSON.stringify({
        summary: '',
        assignments: [
          { tagNumber: 'M1-001', hospitalId: 'harbor-general', rationale: 'no priority' },
          { tagNumber: 'M1-002', hospitalId: 'mission-trauma', priority: -4, rationale: 'negative' },
        ],
      }),
      patients,
      HOSPITALS,
    )
    expect(plan.assignments.map((a) => a.priority)).toEqual([1, 1])
  })

  it('tolerates a missing assignments array', () => {
    expect(parseDistributionPlan('{"summary":"quiet"}', patients, HOSPITALS)).toEqual({
      summary: 'quiet',
      assignments: [],
    })
  })

  it('throws on non-JSON', () => {
    expect(() => parseDistributionPlan('not json', patients, HOSPITALS)).toThrow(/not JSON/)
  })

  it('throws on a JSON array', () => {
    expect(() => parseDistributionPlan('[]', patients, HOSPITALS)).toThrow(/not an object/)
  })
})

describe('generateDistributionPlan', () => {
  it('calls the cloud model and parses its JSON', async () => {
    mockReply.text = JSON.stringify({ summary: 'ok', assignments: [] })
    const plan = await generateDistributionPlan([], HOSPITALS, CENTER)
    expect(plan.summary).toBe('ok')
    expect(plan.assignments).toEqual([])
  })
})
