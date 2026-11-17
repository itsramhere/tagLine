import type { Patient } from '../triage/types.ts'

/**
 * Local, offline-first patient store.
 *
 * This is the Phase 5 stand-in for Firestore. It keeps the same shape the
 * Firestore implementation will expose in Phase 3 (`insert`, `patch`,
 * `subscribe`), so swapping the backend is a change to `data/patients.ts`
 * only — no view code moves.
 *
 * State is mirrored into `localStorage` so a demo survives a page reload.
 */

const PATIENTS_KEY = 'tagline.patients.v1'
const MEDIC_KEY = 'tagline.medic.v1'

type Listener = (patients: Patient[]) => void

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function readPatients(): Patient[] {
  const raw = storage()?.getItem(PATIENTS_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Patient[]) : []
  } catch {
    return []
  }
}

let patients: Patient[] = readPatients()
const listeners = new Set<Listener>()

function persist(): void {
  storage()?.setItem(PATIENTS_KEY, JSON.stringify(patients))
}

function emit(): void {
  for (const listener of listeners) listener(patients)
}

export function listPatients(): Patient[] {
  return patients
}

export function findPatient(id: string): Patient | undefined {
  return patients.find((patient) => patient.id === id)
}

export function insertPatient(patient: Patient): void {
  patients = [...patients, patient]
  persist()
  emit()
}

export function patchPatient(id: string, patch: Partial<Patient>): void {
  patients = patients.map((patient) => (patient.id === id ? { ...patient, ...patch } : patient))
  persist()
  emit()
}

/** Wipe the local store (demo reset, and tests). */
export function clearPatients(): void {
  patients = []
  persist()
  emit()
}

export function subscribePatients(listener: Listener): () => void {
  listeners.add(listener)
  listener(patients)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Cross-tab live updates.
 *
 * `localStorage` fires `storage` in every *other* tab of the same origin, so a
 * medic tagging on `/medic` makes the command board on `/command` fill in
 * immediately — the same "board lights up" moment Firestore will give us in
 * Phase 3, with no backend at all.
 */
function onStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== PATIENTS_KEY) return
  patients = readPatients()
  emit()
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', onStorage)
}

export interface LocalMedic {
  uid: string
  shortId: string
  displayName: string
}

/** Stable per-browser medic identity until anonymous auth lands in Phase 3. */
export function getMedic(): LocalMedic {
  const raw = storage()?.getItem(MEDIC_KEY)
  if (raw) {
    try {
      return JSON.parse(raw) as LocalMedic
    } catch {
      // Corrupt value — fall through and mint a new identity.
    }
  }
  const medic: LocalMedic = {
    uid: `local-${Math.random().toString(36).slice(2, 10)}`,
    shortId: `M${1 + Math.floor(Math.random() * 9)}`,
    displayName: 'Medic',
  }
  storage()?.setItem(MEDIC_KEY, JSON.stringify(medic))
  return medic
}
