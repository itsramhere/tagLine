import type { Patient } from './types.ts'

/**
 * The medic's short id ("M2"). Patients carry only the medic's uid, but every
 * tag number is `${shortId}-NNN`, so the prefix is the short id. A tag with no
 * prefix falls back to the tail of the uid.
 */
export function medicShortId(patient: Pick<Patient, 'tagNumber' | 'medicId'>): string {
  const dash = patient.tagNumber.lastIndexOf('-')
  return dash > 0 ? patient.tagNumber.slice(0, dash) : patient.medicId.slice(-6)
}
