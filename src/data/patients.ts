import type { Patient } from '../triage/types.ts'
import { findPatient, insertPatient, listPatients, patchPatient, subscribePatients } from './localStore.ts'

/**
 * Patient reads and writes.
 *
 * Phase 3 swaps the bodies for Firestore (`doc(collection(...)).id` so ids
 * exist offline, `onSnapshot` for live updates). The signatures stay put.
 */

export function addPatient(patient: Omit<Patient, 'id'>): Patient {
  const created: Patient = { ...patient, id: crypto.randomUUID() }
  insertPatient(created)
  return created
}

export function retriagePatient(id: string, patch: Partial<Patient>): void {
  patchPatient(id, patch)
}

export function getPatients(): Patient[] {
  return listPatients()
}

export function getPatient(id: string): Patient | undefined {
  return findPatient(id)
}

export function subscribeToPatients(onChange: (patients: Patient[]) => void): () => void {
  return subscribePatients(onChange)
}
