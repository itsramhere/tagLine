import type { Patient } from '../triage/types.ts'

/** The fictional medics the demo seed writes tags for. Real medics have auth uids. */
export const DEMO_MEDIC_IDS = ['demo-medic-1', 'demo-medic-2', 'demo-medic-3', 'demo-medic-4'] as const

/**
 * True for patients written by the demo seed rather than tagged by a medic.
 * Their `route` values are fixed in the seed, so they must never count as
 * measured AI routing.
 */
export function isDemoPatient(patient: Pick<Patient, 'medicId' | 'demoSeededAt'>): boolean {
  return (
    patient.demoSeededAt !== undefined ||
    (DEMO_MEDIC_IDS as readonly string[]).includes(patient.medicId)
  )
}
