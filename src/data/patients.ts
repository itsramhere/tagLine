import type { Category, Handoff, Patient } from '../triage/types.ts'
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

/** The commander accepts the rules engine's category and clears the flag. */
export function acceptReview(id: string): void {
  patchPatient(id, { needsReview: false })
}

/**
 * The commander overrides the category. The rules engine's original path is
 * kept in `rulesReasonPath` and the change is appended to `history`, so the
 * audit trail never loses who decided what.
 */
export function overrideCategory(id: string, category: Category, by: string): void {
  const patient = findPatient(id)
  if (!patient) return
  patchPatient(id, {
    category,
    needsReview: false,
    history: [...patient.history, { at: Date.now(), category, by, kind: 'OVERRIDE' }],
  })
}

const inFlightHandoffs = new Map<string, Promise<Handoff | null>>()

export function prepareHandoff(id: string): Promise<Handoff | null> {
  const existing = inFlightHandoffs.get(id)
  if (existing) return existing

  const run = (async (): Promise<Handoff | null> => {
    try {
      const patient = findPatient(id)
      if (!patient) return null
      const { routeHandoff } = await import('../ai/router.ts')
      const handoff = await routeHandoff(patient)
      patchPatient(id, { handoff })
      return handoff
    } catch (error) {
      console.warn('[tagline] handoff failed', error)
      return null
    } finally {
      inFlightHandoffs.delete(id)
    }
  })()

  inFlightHandoffs.set(id, run)
  return run
}

export function markTransported(id: string, hospitalId?: string): void {
  patchPatient(id, { status: 'TRANSPORTED', ...(hospitalId ? { hospitalId } : {}) })
  const patient = findPatient(id)
  if (patient && !patient.handoff) {
    void prepareHandoff(id)
  }
}
