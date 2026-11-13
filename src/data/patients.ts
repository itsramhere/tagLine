import type { Patient } from '../triage/types.ts'

/**
 * Phase 3: offline-safe patient writes. Ids come from
 * `doc(collection(...)).id` so they exist before the network does.
 */
export async function addPatient(_patient: Omit<Patient, 'id'>): Promise<string> {
  throw new Error('addPatient is not implemented yet (Phase 3)')
}

export function subscribeToPatients(
  _incidentId: string,
  _onChange: (patients: Patient[]) => void,
): () => void {
  throw new Error('subscribeToPatients is not implemented yet (Phase 3)')
}
