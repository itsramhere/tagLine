/**
 * Core domain types for Tagline.
 *
 * Safety invariant: `Patient.category` is ALWAYS produced by the deterministic
 * START/JumpSTART rules engine. AI may only fill in `TriageInputs` and propose
 * `aiCategory` for cross-checking.
 */

export type Category = 'RED' | 'YELLOW' | 'GREEN' | 'BLACK'

export type AgeGroup = 'adult' | 'child' | 'unknown'

/** Alert / Voice / Pain / Unresponsive — JumpSTART mental status. */
export type Avpu = 'A' | 'V' | 'P' | 'U'

/** `START` = adults only. `JUMPSTART_AUTO` = JumpSTART for age < 8. */
export type Protocol = 'START' | 'JUMPSTART_AUTO'

/** Where the AI extraction actually ran. */
export type InferenceRoute = 'ON_DEVICE' | 'CLOUD' | 'RULES_ONLY'

export type PatientStatus = 'ON_SCENE' | 'TRANSPORTED'

export type PlanKind = 'DISTRIBUTION' | 'SITREP'

export interface Handoff {
  situation: string  // who and when: age group, tag time, medic, time since tagged
  findings: string   // what was observed: inputs in plain words, injuries
  triage: string     // ALWAYS built by code from the rules result, never by the model
  concerns: string   // not-assessed items, review flag, things to watch
  route: InferenceRoute
  latencyMs: number
  at: number         // Date.now() when written
}

/**
 * Raw observations. `null` means "unknown" — the UI must prompt the medic for
 * any null field the algorithm needs before a category can be assigned.
 */
export interface TriageInputs {
  canWalk: boolean | null
  breathing: boolean | null
  breathingAfterAirway: boolean | null
  respRate: number | null
  radialPulse: boolean | null
  capRefillSec: number | null
  followsCommands: boolean | null
  ageYears: number | null
  /** JumpSTART: palpable (central) pulse. */
  pulse: boolean | null
  /** JumpSTART: AVPU mental status. */
  avpu: Avpu | null
  /** JumpSTART: breathing resumed after 5 rescue breaths. */
  breathingAfterRescueBreaths: boolean | null
}

export interface TriageResult {
  /**
   * `null` means the algorithm cannot decide yet — the UI must collect the
   * fields listed in `missingInputs`. Never persist a patient with a null
   * category.
   */
  category: Category | null
  /** Human-readable audit trail, e.g. ["Not walking", "RR > 30 → RED"]. */
  reasonPath: string[]
  /** Inputs the algorithm still needs before it can decide. */
  missingInputs: (keyof TriageInputs)[]
}

/** A result the rules engine has actually decided. */
export interface DecidedTriageResult extends TriageResult {
  category: Category
  missingInputs: []
}

export function isDecided(result: TriageResult): result is DecidedTriageResult {
  return result.category !== null
}

export interface GeoPoint {
  lat: number
  lng: number
}

export interface PatientHistoryEntry {
  at: number
  category: Category
  by: string
  /**
   * TRIAGE is a medic's assessment and restarts the re-check clock; OVERRIDE is
   * a commander changing the category and does not. Entries written before
   * this field existed have no kind and count as TRIAGE.
   */
  kind?: 'TRIAGE' | 'OVERRIDE'
  /** The "Can't assess" choices in force when this entry was written. */
  notAssessed?: (keyof TriageInputs)[]
}

export interface Patient {
  id: string
  /** e.g. "M2-007": medic short id + counter. */
  tagNumber: string
  category: Category
  rulesReasonPath: string[]
  inputs: TriageInputs
  /**
   * Inputs the medic marked "Can't assess" for this tag, in the order they were
   * skipped. Stored as an array so it survives localStorage and Firestore; the
   * rules engine takes a `NotAssessed` set.
   */
  notAssessed?: (keyof TriageInputs)[]
  /** What the AI alone would have said — used for cross-check only. */
  aiCategory?: Category
  needsReview: boolean
  note: string
  injuries: string[]
  ageGroup: AgeGroup
  route: InferenceRoute
  location: GeoPoint
  medicId: string
  status: PatientStatus
  hospitalId?: string
  createdAtClient: number
  createdAt?: number
  /** Demo clock baseline, persisted so only stale seeded casualties move on load. */
  demoSeededAt?: number
  history: PatientHistoryEntry[]
  handoff?: Handoff
  relayedVia?: 'QR'
  relayedAt?: number
}

export interface Incident {
  id: string
  name: string
  /** 6-character join code. */
  code: string
  protocol: Protocol
  center: GeoPoint
  createdAt: number
  createdBy: string
}

export interface Medic {
  uid: string
  displayName: string
  shortId: string
  lastSeen: number
}

export interface Plan {
  id: string
  kind: PlanKind
  text: string
  createdAt: number
}

/** Display order: most urgent first. */
export const CATEGORY_ORDER: readonly Category[] = ['RED', 'YELLOW', 'GREEN', 'BLACK']

export const CATEGORY_LABEL: Record<Category, string> = {
  RED: 'Immediate',
  YELLOW: 'Delayed',
  GREEN: 'Walking wounded',
  BLACK: 'Deceased / expectant',
}

/** Every field unknown — the starting point for a new patient. */
export const EMPTY_INPUTS: TriageInputs = {
  canWalk: null,
  breathing: null,
  breathingAfterAirway: null,
  respRate: null,
  radialPulse: null,
  capRefillSec: null,
  followsCommands: null,
  ageYears: null,
  pulse: null,
  avpu: null,
  breathingAfterRescueBreaths: null,
}
