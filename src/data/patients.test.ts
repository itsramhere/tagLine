import { beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_INPUTS, type Patient } from '../triage/types.ts'
import { clearPatients } from './localStore.ts'
import { addPatient, getPatient, retriagePatient } from './patients.ts'

function patient(overrides: Partial<Omit<Patient, 'id'>> = {}): Omit<Patient, 'id'> {
  return {
    tagNumber: 'M1-001',
    category: 'RED',
    rulesReasonPath: ['Rate not counted → RED'],
    inputs: { ...EMPTY_INPUTS, canWalk: false, breathing: true, ageYears: 40 },
    needsReview: false,
    note: '',
    injuries: [],
    ageGroup: 'adult',
    route: 'RULES_ONLY',
    location: { lat: 0, lng: 0 },
    medicId: 'medic-1',
    status: 'ON_SCENE',
    createdAtClient: 1_700_000_000_000,
    history: [{ at: 1_700_000_000_000, category: 'RED', by: 'medic-1' }],
    ...overrides,
  }
}

describe('"Can\'t assess" choices on a patient', () => {
  beforeEach(() => {
    clearPatients()
  })

  it('saves the skipped inputs with a new patient', () => {
    const created = addPatient(patient({ notAssessed: ['respRate'] }))
    expect(getPatient(created.id)?.notAssessed).toEqual(['respRate'])
  })

  it('replaces the skipped inputs when the patient is re-triaged', () => {
    const created = addPatient(patient({ notAssessed: ['respRate'] }))
    retriagePatient(created.id, { notAssessed: ['radialPulse', 'capRefillSec'] })
    expect(getPatient(created.id)?.notAssessed).toEqual(['radialPulse', 'capRefillSec'])
  })

  it('keeps the skips on the history entry', () => {
    const created = addPatient(
      patient({
        notAssessed: ['respRate'],
        history: [{ at: 1, category: 'RED', by: 'medic-1', notAssessed: ['respRate'] }],
      }),
    )
    expect(getPatient(created.id)?.history[0].notAssessed).toEqual(['respRate'])
  })
})
