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

/**
 * Optional remote mirror (Firestore). Registered by `firebase/firestore.ts`
 * once signed in; until then (and in unit tests) the store is local-only.
 */
export interface RemoteMirror {
  insert(patient: Patient): void
  patch(id: string, patch: Partial<Patient>): void
  clear(ids: string[]): void
}

let remote: RemoteMirror | null = null

export function setRemoteMirror(mirror: RemoteMirror | null): void {
  remote = mirror
}

export function insertPatient(patient: Patient): void {
  patients = [...patients, patient]
  persist()
  emit()
  remote?.insert(patient)
}

export function patchPatient(id: string, patch: Partial<Patient>): void {
  patients = patients.map((patient) => (patient.id === id ? { ...patient, ...patch } : patient))
  persist()
  emit()
  remote?.patch(id, patch)
}

/** Wipe the store (demo reset, and tests). Also deletes remotely when mirrored. */
export function clearPatients(): void {
  const ids = patients.map((patient) => patient.id)
  patients = []
  persist()
  emit()
  remote?.clear(ids)
}

/** Replace the whole list with the server's view (Firestore snapshot). Never echoes back. */
export function applyRemotePatients(next: Patient[]): void {
  patients = next
  persist()
  emit()
}

/** Patients written locally that Firestore has not yet acknowledged. */
let pendingIds = new Set<string>()
const pendingListeners = new Set<(count: number) => void>()

export function setPendingIds(ids: Set<string>): void {
  pendingIds = ids
  for (const listener of pendingListeners) listener(pendingIds.size)
}

export function getPendingCount(): number {
  return pendingIds.size
}

export function isPendingSync(patient: Patient): boolean {
  return pendingIds.has(patient.id) || patient.createdAt === undefined
}

export function subscribePending(listener: (count: number) => void): () => void {
  pendingListeners.add(listener)
  listener(pendingIds.size)
  return () => {
    pendingListeners.delete(listener)
  }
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

/**
 * Stable per-browser medic identity. Once anonymous auth succeeds,
 * `setMedicUid` swaps the uid for the Firebase uid (persisted), so tags carry
 * the real signed-in identity.
 */
export function setMedicUid(uid: string): void {
  const medic = getMedic()
  if (medic.uid === uid) return
  const previous = medic.uid
  storage()?.setItem(MEDIC_KEY, JSON.stringify({ ...medic, uid }))
  // Re-own tags made before sign-in so "my tags" still lists them.
  patients = patients.map((patient) => (patient.medicId === previous ? { ...patient, medicId: uid } : patient))
  persist()
  emit()
}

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
