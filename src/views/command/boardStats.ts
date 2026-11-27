import { isDemoPatient } from '../../data/demoIds.ts'
import { medicShortId } from '../../triage/medicShortId.ts'
import { CATEGORY_ORDER, type Category, type InferenceRoute, type Patient } from '../../triage/types.ts'

/**
 * Phase 6: pure derivations for the command board.
 *
 * Everything here reads the local store's patient list, so the board works with
 * no Firestore. When Phase 3 swaps in `onSnapshot` the same functions run over
 * the snapshot — no view code moves.
 */

export interface BoardCounts {
  byCategory: Record<Category, number>
  total: number
  transported: number
  onScene: number
  needsReview: number
}

export function countPatients(patients: readonly Patient[]): BoardCounts {
  const byCategory: Record<Category, number> = { RED: 0, YELLOW: 0, GREEN: 0, BLACK: 0 }
  let transported = 0
  let needsReview = 0

  for (const patient of patients) {
    byCategory[patient.category] += 1
    if (patient.status === 'TRANSPORTED') transported += 1
    if (patient.needsReview) needsReview += 1
  }

  return {
    byCategory,
    total: patients.length,
    transported,
    onScene: patients.length - transported,
    needsReview,
  }
}

export const ROUTES: readonly InferenceRoute[] = ['ON_DEVICE', 'CLOUD', 'RULES_ONLY']

export interface RouteStats {
  total: number
  counts: Record<InferenceRoute, number>
  /** Whole-number percentages that always sum to 100 (largest remainder). */
  percentages: Record<InferenceRoute, number>
}

/**
 * "62% on-device · 30% cloud · 8% rules-only" — the number the video points at.
 *
 * Percentages use the largest-remainder method so three rounded values never
 * add up to 99 or 101 on screen.
 */
export interface BoardRouteStats extends RouteStats {
  /** True when the figures come from the demo seed because no medic has tagged yet. */
  seeded: boolean
}

/**
 * Routing for the board footer. Only tags made by medics count, because the
 * seed's routes are written by hand, not measured. With no real tags yet the
 * seeded figures are shown, flagged so the panel can label them.
 */
export function boardRouteStats(patients: readonly Patient[]): BoardRouteStats {
  const real = patients.filter((patient) => !isDemoPatient(patient))
  if (real.length > 0 || patients.length === 0) return { ...routeStats(real), seeded: false }
  return { ...routeStats(patients), seeded: true }
}

export function routeStats(patients: readonly Patient[]): RouteStats {
  const counts: Record<InferenceRoute, number> = { ON_DEVICE: 0, CLOUD: 0, RULES_ONLY: 0 }
  for (const patient of patients) counts[patient.route] += 1

  const total = patients.length
  const percentages: Record<InferenceRoute, number> = { ON_DEVICE: 0, CLOUD: 0, RULES_ONLY: 0 }
  if (total === 0) return { total, counts, percentages }

  const exact = ROUTES.map((route) => ({ route, value: (counts[route] / total) * 100 }))
  let assigned = 0
  for (const { route, value } of exact) {
    percentages[route] = Math.floor(value)
    assigned += percentages[route]
  }

  const byRemainder = [...exact].sort(
    (a, b) => b.value - Math.floor(b.value) - (a.value - Math.floor(a.value)),
  )
  for (let index = 0; assigned < 100; index += 1) {
    percentages[byRemainder[index % byRemainder.length].route] += 1
    assigned += 1
  }

  return { total, counts, percentages }
}

/** Patients the AI and the rules engine disagreed about, most urgent first. */
export function reviewPatients(patients: readonly Patient[]): Patient[] {
  return patients
    .filter((patient) => patient.needsReview)
    .sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
        a.createdAtClient - b.createdAtClient,
    )
}

export interface MedicSummary {
  medicId: string
  /** "M2", for display; the uid is not meant to be read. */
  shortId: string
  count: number
  onScene: number
  lastAt: number
}

/** One row per medic, most recently active first. */
export function medicSummaries(patients: readonly Patient[]): MedicSummary[] {
  const byMedic = new Map<string, MedicSummary>()

  for (const patient of patients) {
    const existing = byMedic.get(patient.medicId)
    if (existing) {
      existing.count += 1
      if (patient.status === 'ON_SCENE') existing.onScene += 1
      existing.lastAt = Math.max(existing.lastAt, patient.createdAtClient)
    } else {
      byMedic.set(patient.medicId, {
        medicId: patient.medicId,
        shortId: medicShortId(patient),
        count: 1,
        onScene: patient.status === 'ON_SCENE' ? 1 : 0,
        lastAt: patient.createdAtClient,
      })
    }
  }

  return [...byMedic.values()].sort((a, b) => b.lastAt - a.lastAt)
}
