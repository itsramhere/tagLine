import { DEMO_INCIDENT } from './incidents.ts'
import { insertPatient, listPatients } from './localStore.ts'
import { triage } from '../triage/triage.ts'
import {
  EMPTY_INPUTS,
  type AgeGroup,
  type InferenceRoute,
  type Patient,
  type TriageInputs,
} from '../triage/types.ts'

/**
 * Phase 9: the "Route 9 bus collision" demo incident.
 *
 * 25 fictional casualties in a realistic mix — about 15% RED, 25% YELLOW, 55%
 * GREEN, 5% BLACK — scattered around the incident centre. Every category and
 * reason path is produced by the real rules engine, so the seed can never drift
 * from the algorithm the app actually uses.
 *
 * No real personal data: the notes are written, not collected.
 */

interface Spec {
  note: string
  injuries: string[]
  route: InferenceRoute
  inputs: TriageInputs
}

const inputs = (overrides: Partial<TriageInputs>): TriageInputs => ({ ...EMPTY_INPUTS, ...overrides })

/** 4 of 25 — immediate. */
const RED: Spec[] = [
  {
    note: 'Adult male, not breathing until we repositioned the airway, then about 34 a minute.',
    injuries: ['head laceration'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: false,
      breathingAfterAirway: true,
      respRate: 34,
      ageYears: 41,
    }),
  },
  {
    note: 'Woman, breathing fast at about 36 a minute, radial pulse present, follows commands.',
    injuries: ['flail chest'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 36,
      radialPulse: true,
      capRefillSec: 2,
      followsCommands: true,
      ageYears: 29,
    }),
  },
  {
    note: 'Man, pale and clammy, no radial pulse felt, breathing about 24 a minute.',
    injuries: ['crush injury to pelvis'],
    route: 'CLOUD',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 24,
      radialPulse: false,
      ageYears: 55,
    }),
  },
  {
    note: 'Boy about 6, breathing very fast at 50 a minute, pulse present, alert.',
    injuries: ['open forearm fracture'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 50,
      pulse: true,
      capRefillSec: 1,
      avpu: 'A',
      ageYears: 6,
    }),
  },
]

/** 6 of 25 — delayed. */
const YELLOW: Spec[] = [
  {
    note: 'Adult, cannot walk, breathing 22 a minute, radial pulse present, cap refill 2 seconds.',
    injuries: ['closed tibia fracture'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 22,
      radialPulse: true,
      capRefillSec: 2,
      followsCommands: true,
      ageYears: 34,
    }),
  },
  {
    note: 'Woman in her fifties, not walking, RR 26, radial pulse present, follows commands.',
    injuries: ['shoulder dislocation'],
    route: 'CLOUD',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 26,
      radialPulse: true,
      capRefillSec: 1,
      followsCommands: true,
      ageYears: 52,
    }),
  },
  {
    note: 'Man, seated and not walking, breathing 18 a minute, radial pulse present.',
    injuries: ['laceration to scalp'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 18,
      radialPulse: true,
      capRefillSec: 1,
      followsCommands: true,
      ageYears: 47,
    }),
  },
  {
    note: 'Girl about 7, not walking, RR 20, pulse present, cap refill 2, alert.',
    injuries: ['ankle fracture'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 20,
      pulse: true,
      capRefillSec: 2,
      avpu: 'A',
      ageYears: 7,
    }),
  },
  {
    note: 'Adult, dazed but follows commands, not walking, RR 24, radial pulse present.',
    injuries: ['closed head injury'],
    route: 'RULES_ONLY',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 24,
      radialPulse: true,
      capRefillSec: 2,
      followsCommands: true,
      ageYears: 38,
    }),
  },
  {
    note: 'Woman, not walking, breathing 28 a minute, radial pulse present, cap refill 2.',
    injuries: ['rib fractures'],
    route: 'CLOUD',
    inputs: inputs({
      canWalk: false,
      breathing: true,
      respRate: 28,
      radialPulse: true,
      capRefillSec: 2,
      followsCommands: true,
      ageYears: 63,
    }),
  },
]

/** 1 of 25 — deceased / expectant. */
const BLACK: Spec[] = [
  {
    note: 'Adult, not breathing, no breathing after the airway was repositioned.',
    injuries: ['massive head trauma'],
    route: 'ON_DEVICE',
    inputs: inputs({
      canWalk: false,
      breathing: false,
      breathingAfterAirway: false,
      ageYears: 44,
    }),
  },
]

/** 14 of 25 — walking wounded. */
const GREEN_NOTES: { note: string; injuries: string[]; ageYears: number }[] = [
  { note: 'Adult, walking around, small cut on the arm.', injuries: ['arm laceration'], ageYears: 31 },
  { note: 'Woman, walking, bruised shoulder.', injuries: ['shoulder contusion'], ageYears: 26 },
  { note: 'Man, walking, abrasions to both hands.', injuries: ['hand abrasions'], ageYears: 39 },
  { note: 'Teenager, walking, cut above the eye.', injuries: ['eyebrow laceration'], ageYears: 15 },
  { note: 'Adult, walking, twisted ankle.', injuries: ['ankle sprain'], ageYears: 44 },
  { note: 'Woman, walking, mild headache.', injuries: [], ageYears: 22 },
  { note: 'Man, walking, glass in the forearm.', injuries: ['forearm laceration'], ageYears: 58 },
  { note: 'Girl about 9, walking, scraped knee.', injuries: ['knee abrasion'], ageYears: 9 },
  { note: 'Adult, walking, ringing ears after the impact.', injuries: [], ageYears: 35 },
  { note: 'Woman, walking, bruised ribs but breathing fine.', injuries: ['rib contusion'], ageYears: 49 },
  { note: 'Man, walking, small burn on the wrist.', injuries: ['wrist burn'], ageYears: 27 },
  { note: 'Adult, walking, shaken up, no visible injury.', injuries: [], ageYears: 33 },
  { note: 'Boy about 12, walking, cut on the shin.', injuries: ['shin laceration'], ageYears: 12 },
  { note: 'Woman, walking, minor facial cuts.', injuries: ['facial lacerations'], ageYears: 61 },
]

const GREEN: Spec[] = GREEN_NOTES.map(({ note, injuries, ageYears }) => ({
  note,
  injuries,
  route: 'ON_DEVICE' as const,
  inputs: inputs({ canWalk: true, ageYears }),
}))

const MEDICS = ['demo-medic-1', 'demo-medic-2', 'demo-medic-3', 'demo-medic-4'] as const
const SHORT_IDS = ['M1', 'M2', 'M3', 'M4'] as const

/** Deterministic PRNG so the demo looks the same every time it is seeded. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function ageGroupFor(ageYears: number | null): AgeGroup {
  if (ageYears === null) return 'unknown'
  return ageYears < 8 ? 'child' : 'adult'
}

export const DEMO_PATIENT_COUNT = RED.length + YELLOW.length + GREEN.length + BLACK.length

/**
 * Build the demo casualties without touching any store.
 *
 * Categories and reason paths come from `triage()`, so a change to START or
 * JumpSTART immediately shows up in the seeded board.
 */
export function buildDemoPatients(now: number = Date.now()): Omit<Patient, 'id'>[] {
  const specs = [...RED, ...YELLOW, ...GREEN, ...BLACK]
  const random = mulberry32(0x9b05c1)
  const counters = new Map<string, number>()

  return specs.map((spec, index) => {
    const medicIndex = index % MEDICS.length
    const medicId = MEDICS[medicIndex]
    const shortId = SHORT_IDS[medicIndex]
    const used = (counters.get(shortId) ?? 0) + 1
    counters.set(shortId, used)

    const result = triage(spec.inputs, DEMO_INCIDENT.protocol)
    if (!result.category) {
      throw new Error(`Demo patient ${index} does not decide: ${result.missingInputs.join(', ')}`)
    }

    const createdAtClient = now - (specs.length - index) * 45_000

    return {
      tagNumber: `${shortId}-${String(used).padStart(3, '0')}`,
      category: result.category,
      rulesReasonPath: result.reasonPath,
      inputs: spec.inputs,
      needsReview: false,
      note: spec.note,
      injuries: spec.injuries,
      ageGroup: ageGroupFor(spec.inputs.ageYears),
      route: spec.route,
      location: {
        lat: DEMO_INCIDENT.center.lat + (random() - 0.5) * 0.0022,
        lng: DEMO_INCIDENT.center.lng + (random() - 0.5) * 0.0022,
      },
      medicId,
      status: 'ON_SCENE',
      createdAtClient,
      history: [{ at: createdAtClient, category: result.category, by: medicId }],
    }
  })
}

export interface SeedResult {
  seeded: number
  skipped: boolean
}

/**
 * Load the demo incident into the local store.
 *
 * Refuses to double-seed unless `force` is set, so the button is safe to press
 * twice during a rehearsal.
 */
export function seedDemoIncident(options: { now?: number; force?: boolean } = {}): SeedResult {
  const { now = Date.now(), force = false } = options
  if (!force && listPatients().length > 0) return { seeded: 0, skipped: true }

  const patients = buildDemoPatients(now)
  for (const patient of patients) {
    insertPatient({ ...patient, id: crypto.randomUUID() })
  }
  return { seeded: patients.length, skipped: false }
}
