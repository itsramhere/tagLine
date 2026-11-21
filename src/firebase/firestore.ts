import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore'
import { getIncident } from '../data/incidents.ts'
import {
  applyRemotePatients,
  getMedic,
  listPatients,
  setMedicUid,
  setPendingIds,
  setRemoteMirror,
} from '../data/localStore.ts'
import type { Patient } from '../triage/types.ts'
import { firebaseApp } from './app.ts'
import { ensureSignedIn } from './auth.ts'

/**
 * Offline-first Firestore.
 *
 * `persistentLocalCache` + `persistentMultipleTabManager` means writes made
 * with no network are stored in IndexedDB and sync automatically when the
 * connection returns — the "board lights up" moment.
 *
 * The views keep talking to the synchronous local store (`data/localStore.ts`);
 * this module mirrors it both ways:
 *   local write  → setDoc / updateDoc (queued offline by the SDK)
 *   onSnapshot   → applyRemotePatients (includes pending local writes)
 */
export const db: Firestore | null = firebaseApp
  ? initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true,
    })
  : null

function stripId(patient: Patient): Omit<Patient, 'id'> {
  const { id: _id, ...rest } = patient
  void _id
  return rest
}

let started = false

/** Sign in, join the incident, and start two-way sync. Safe to call repeatedly. */
export async function startFirestoreSync(): Promise<void> {
  if (started || !db) return
  started = true
  const firestore = db

  const user = await ensureSignedIn()
  if (!user) {
    started = false // retry on the next call (e.g. when back online)
    return
  }
  setMedicUid(user.uid)

  const incident = getIncident()
  const incidentRef = doc(firestore, 'incidents', incident.id)
  const patientsRef = collection(incidentRef, 'patients')
  const medic = getMedic()

  // Membership first: the security rules only let incident medics read/write.
  await setDoc(
    doc(incidentRef, 'medics', user.uid),
    { displayName: medic.displayName, shortId: medic.shortId, lastSeen: serverTimestamp() },
    { merge: true },
  )

  try {
    const snapshot = await getDoc(incidentRef)
    if (!snapshot.exists()) {
      await setDoc(incidentRef, {
        name: incident.name,
        code: incident.code,
        protocol: incident.protocol,
        center: incident.center,
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      })
    }
  } catch (error) {
    console.warn('[tagline] could not read/create incident doc', error)
  }

  setRemoteMirror({
    insert(patient) {
      void setDoc(doc(patientsRef, patient.id), {
        ...stripId(patient),
        createdAt: serverTimestamp(),
      }).catch((error: unknown) => console.warn('[tagline] patient write failed', error))
    },
    patch(id, patch) {
      const { id: _id, ...rest } = patch
      void _id
      void updateDoc(doc(patientsRef, id), rest).catch((error: unknown) =>
        console.warn('[tagline] patient update failed', error),
      )
    },
    clear(ids) {
      for (const id of ids) {
        void deleteDoc(doc(patientsRef, id)).catch((error: unknown) =>
          console.warn('[tagline] patient delete failed', error),
        )
      }
    },
  })

  // Tags made before sync started (e.g. first launch offline) were never
  // written to Firestore — they have no server `createdAt`. Push them now so
  // the first snapshot doesn't drop them.
  for (const patient of listPatients()) {
    if (patient.createdAt === undefined) {
      void setDoc(doc(patientsRef, patient.id), { ...stripId(patient), createdAt: serverTimestamp() }, {
        merge: true,
      }).catch((error: unknown) => console.warn('[tagline] backfill failed', error))
    }
  }

  onSnapshot(
    patientsRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      const next: Patient[] = []
      const pending = new Set<string>()
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data({ serverTimestamps: 'estimate' }) as Omit<Patient, 'id' | 'createdAt'> & {
          createdAt?: { toMillis(): number } | number
        }
        const raw = data.createdAt
        const createdAt = typeof raw === 'number' ? raw : raw ? raw.toMillis() : undefined
        next.push({ ...data, id: docSnap.id, createdAt })
        if (docSnap.metadata.hasPendingWrites) pending.add(docSnap.id)
      }
      next.sort((a, b) => a.createdAtClient - b.createdAtClient)
      applyRemotePatients(next)
      setPendingIds(pending)
    },
    (error) => console.warn('[tagline] patient snapshot failed', error),
  )
}
