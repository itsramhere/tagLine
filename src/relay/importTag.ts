import { findPatient, insertPatient, patchPatient } from '../data/localStore.ts'
import { triage } from '../triage/triage.ts'
import type { Patient, PatientHistoryEntry } from '../triage/types.ts'
import type { DecodeResult } from './tagCode.ts'

export type ImportTagResult = 'added' | 'updated' | 'unchanged' | 'wrong-incident' | 'rules-mismatch'

export function categoryMatchesRules(patient: Patient): boolean {
  const latest = patient.history.at(-1)
  if (latest?.kind === 'OVERRIDE') return latest.category === patient.category

  const skips = new Set(patient.notAssessed ?? [])
  return (
    triage(patient.inputs, 'START', skips).category === patient.category ||
    triage(patient.inputs, 'JUMPSTART_AUTO', skips).category === patient.category
  )
}

function latestHistoryAt(history: readonly PatientHistoryEntry[]): number {
  let max = -Infinity
  for (const entry of history) {
    if (entry.at > max) max = entry.at
  }
  return max
}

/**
 * Merge a decoded QR tag into the local patient store, preserving its original id
 * so later Firestore sync never creates a duplicate.
 */
export function importRelayedTag(
  decoded: Extract<DecodeResult, { ok: true }>,
  currentIncidentId: string,
  now = Date.now(),
): ImportTagResult {
  if (decoded.incidentId !== currentIncidentId) {
    return 'wrong-incident'
  }
  if (!categoryMatchesRules(decoded.patient)) {
    return 'rules-mismatch'
  }

  const incoming = decoded.patient
  const existing = findPatient(incoming.id)
  if (!existing) {
    insertPatient({
      ...incoming,
      relayedVia: 'QR',
      relayedAt: now,
    })
    return 'added'
  }

  if (latestHistoryAt(incoming.history) > latestHistoryAt(existing.history)) {
    patchPatient(existing.id, {
      category: incoming.category,
      rulesReasonPath: incoming.rulesReasonPath,
      inputs: incoming.inputs,
      notAssessed: incoming.notAssessed,
      needsReview: incoming.needsReview,
      note: incoming.note,
      injuries: incoming.injuries,
      history: incoming.history,
      status: incoming.status,
      relayedVia: 'QR',
      relayedAt: now,
    })
    return 'updated'
  }

  return 'unchanged'
}
