import { useEffect, useState } from 'react'
import type { Patient } from '../triage/types.ts'
import { getPatients, subscribeToPatients } from './patients.ts'

/** Live patient list (local store, mirrored from Firestore `onSnapshot`). */
export function usePatients(): Patient[] {
  const [patients, setPatients] = useState<Patient[]>(() => getPatients())
  useEffect(() => subscribeToPatients(setPatients), [])
  return patients
}
