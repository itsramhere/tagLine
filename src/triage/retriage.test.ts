import { describe, expect, it } from 'vitest'
import { DEFAULT_RETRIAGE_CONFIG, dueForRetriage, lastAssessedAt } from './retriage.ts'
import { EMPTY_INPUTS, type Category, type Patient } from './types.ts'

const NOW = 1_700_000_000_000
const MIN = 60_000

function patient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'p1',
    tagNumber: 'M1-001',
    category: 'RED',
    rulesReasonPath: [],
    inputs: EMPTY_INPUTS,
    needsReview: false,
    note: '',
    injuries: [],
    ageGroup: 'adult',
    route: 'RULES_ONLY',
    location: { lat: 0, lng: 0 },
    medicId: 'm1',
    status: 'ON_SCENE',
    createdAtClient: NOW - 20 * MIN,
    history: [],
    ...overrides,
  }
}

describe('dueForRetriage', () => {
  it('is not due before the RED threshold', () => {
    const p = patient({ createdAtClient: NOW - 14 * MIN })
    expect(dueForRetriage(p, NOW)).toEqual({ due: false, overdueByMin: 0 })
  })

  it('is due at exactly the RED threshold', () => {
    const p = patient({ createdAtClient: NOW - 15 * MIN })
    expect(dueForRetriage(p, NOW)).toEqual({ due: true, overdueByMin: 0 })
  })

  it('reports whole minutes overdue for RED', () => {
    const p = patient({ createdAtClient: NOW - 27 * MIN })
    expect(dueForRetriage(p, NOW)).toEqual({ due: true, overdueByMin: 12 })
  })

  it('uses the YELLOW threshold', () => {
    const notYet = patient({ category: 'YELLOW', createdAtClient: NOW - 29 * MIN })
    expect(dueForRetriage(notYet, NOW).due).toBe(false)
    const due = patient({ category: 'YELLOW', createdAtClient: NOW - 30 * MIN })
    expect(dueForRetriage(due, NOW)).toEqual({ due: true, overdueByMin: 0 })
  })

  it('never marks GREEN or BLACK due', () => {
    for (const category of ['GREEN', 'BLACK'] as Category[]) {
      const p = patient({ category, createdAtClient: NOW - 600 * MIN })
      expect(dueForRetriage(p, NOW)).toEqual({ due: false, overdueByMin: 0 })
    }
  })

  it('never marks a transported patient due', () => {
    const p = patient({ status: 'TRANSPORTED', createdAtClient: NOW - 600 * MIN })
    expect(dueForRetriage(p, NOW)).toEqual({ due: false, overdueByMin: 0 })
  })

  it('uses the newest history entry as the last assessment', () => {
    const p = patient({
      createdAtClient: NOW - 60 * MIN,
      history: [
        { at: NOW - 50 * MIN, category: 'RED', by: 'm1' },
        { at: NOW - 10 * MIN, category: 'RED', by: 'm1' },
      ],
    })
    expect(lastAssessedAt(p)).toBe(NOW - 10 * MIN)
    expect(dueForRetriage(p, NOW)).toEqual({ due: false, overdueByMin: 0 })
  })

  it('ignores commander overrides when finding the last assessment', () => {
    const p = patient({
      createdAtClient: NOW - 20 * MIN,
      history: [
        { at: NOW - 20 * MIN, category: 'RED', by: 'm1', kind: 'TRIAGE' },
        { at: NOW - 1 * MIN, category: 'RED', by: 'cmd', kind: 'OVERRIDE' },
      ],
    })
    expect(lastAssessedAt(p)).toBe(NOW - 20 * MIN)
  })

  it('keeps an overridden overdue RED patient overdue', () => {
    const p = patient({
      category: 'RED',
      createdAtClient: NOW - 20 * MIN,
      history: [
        { at: NOW - 20 * MIN, category: 'RED', by: 'm1', kind: 'TRIAGE' },
        { at: NOW - 1 * MIN, category: 'RED', by: 'cmd', kind: 'OVERRIDE' },
      ],
    })
    expect(dueForRetriage(p, NOW)).toEqual({ due: true, overdueByMin: 5 })
  })

  it('treats entries with no kind as assessments', () => {
    const p = patient({
      createdAtClient: NOW - 60 * MIN,
      history: [{ at: NOW - 5 * MIN, category: 'RED', by: 'm1' }],
    })
    expect(lastAssessedAt(p)).toBe(NOW - 5 * MIN)
  })

  it('falls back to the tag time when history is empty', () => {
    const p = patient({ createdAtClient: NOW - 20 * MIN, history: [] })
    expect(lastAssessedAt(p)).toBe(NOW - 20 * MIN)
    expect(dueForRetriage(p, NOW)).toEqual({ due: true, overdueByMin: 5 })
  })

  it('honours a custom config', () => {
    const p = patient({ createdAtClient: NOW - 20 * MIN })
    expect(dueForRetriage(p, NOW, { redMin: 25, yellowMin: 40 }).due).toBe(false)
    expect(dueForRetriage(p, NOW, { redMin: 10, yellowMin: 40 })).toEqual({
      due: true,
      overdueByMin: 10,
    })
  })

  it('defaults to 15 and 30 minutes', () => {
    expect(DEFAULT_RETRIAGE_CONFIG).toEqual({ redMin: 15, yellowMin: 30 })
  })
})
