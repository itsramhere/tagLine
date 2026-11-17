import type { Hospital } from '../data/hospitals.ts'
import type { Category, Patient } from '../triage/types.ts'

/**
 * Phase 7: cloud transport planning.
 *
 * The prompt and the response contract are built and tested here; the actual
 * call is `inferenceMode: ONLY_IN_CLOUD` through Firebase AI Logic, which lands
 * with the rest of the Firebase wiring. Until then `generateDistributionPlan`
 * throws a typed error and `PlanPanel` shows a placeholder.
 *
 * Why cloud: this is the heavy, whole-incident reasoning task. It needs every
 * casualty plus every hospital, which is far past the on-device context budget.
 */

export const DISTRIBUTION_PLAN_SYSTEM_PROMPT = `You are the medical planning officer at a mass-casualty incident. Build a transport plan.

Rules:
- RED goes first, then YELLOW. GREEN walks or travels by bus. BLACK is not transported.
- Never assign more patients to a hospital than it has free bays.
- Match capability: burns to a burns centre, children to a paediatric facility, RED to the highest trauma level available.
- Prefer the nearest hospital that can actually treat the patient.
- Assign every patient at most once. Leave a patient unassigned only when no hospital can take them, and say so in the summary.
- Reply with JSON matching the schema. Keep each rationale under 15 words.`

export const DISTRIBUTION_PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'assignments'],
  properties: {
    summary: { type: 'string' },
    assignments: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['tagNumber', 'hospitalId', 'priority', 'rationale'],
        properties: {
          tagNumber: { type: 'string' },
          hospitalId: { type: 'string' },
          priority: { type: 'integer' },
          rationale: { type: 'string' },
        },
      },
    },
  },
} as const

export interface PlanAssignment {
  tagNumber: string
  hospitalId: string
  /** 1 = move first. */
  priority: number
  rationale: string
}

export interface DistributionPlan {
  summary: string
  assignments: PlanAssignment[]
}

/** Thrown until the cloud call is wired in Phase 3. */
export class CloudPlanningUnavailableError extends Error {
  constructor(task: 'distributionPlan' | 'sitrep') {
    super(`${task} needs the cloud model, which is not wired up yet (Phase 3).`)
    this.name = 'CloudPlanningUnavailableError'
  }
}

/** Great-circle distance in km — used to rank hospitals by proximity. */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371
  const toRad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

const TRANSPORTABLE: readonly Category[] = ['RED', 'YELLOW', 'GREEN']

/** Only casualties that can still be moved belong in a transport plan. */
export function transportablePatients(patients: readonly Patient[]): Patient[] {
  return patients
    .filter((patient) => patient.status === 'ON_SCENE' && TRANSPORTABLE.includes(patient.category))
    .sort((a, b) => a.createdAtClient - b.createdAtClient)
}

function describePatient(patient: Patient): string {
  const age = patient.inputs.ageYears === null ? patient.ageGroup : `${patient.inputs.ageYears}y`
  const injuries = patient.injuries.length > 0 ? patient.injuries.join(', ') : 'no injuries recorded'
  return `${patient.tagNumber} ${patient.category} ${age} — ${injuries}`
}

function describeHospital(hospital: Hospital, center: { lat: number; lng: number }): string {
  const capabilities = [
    hospital.traumaLevel ? `trauma L${hospital.traumaLevel}` : 'no trauma designation',
    hospital.pediatric ? 'paediatric' : 'adults only',
    hospital.burns ? 'burns' : 'no burns',
  ].join(', ')
  const km = distanceKm(center, hospital.location).toFixed(1)
  return `${hospital.id} ${hospital.name} — ${hospital.available}/${hospital.capacity} bays free, ${capabilities}, ${km} km`
}

/**
 * The user turn for the transport plan. Pure and unit-tested: the prompt is the
 * product here, so it is worth being able to read it in a test.
 */
export function buildDistributionPlanPrompt(
  patients: readonly Patient[],
  hospitals: readonly Hospital[],
  center: { lat: number; lng: number },
): string {
  const casualties = transportablePatients(patients)
  const lines: string[] = []

  lines.push(`Incident centre: ${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`)
  lines.push('')
  lines.push(`Casualties to move (${casualties.length}):`)
  if (casualties.length === 0) lines.push('none')
  for (const patient of casualties) lines.push(`- ${describePatient(patient)}`)

  lines.push('')
  lines.push(`Hospitals (${hospitals.length}):`)
  for (const hospital of hospitals) lines.push(`- ${describeHospital(hospital, center)}`)

  return lines.join('\n')
}

/**
 * Validate the model's plan against the data we actually have.
 *
 * A hallucinated tag number or hospital id is dropped rather than applied: the
 * commander must never be shown a plan that references a casualty who does not
 * exist.
 */
export function parseDistributionPlan(
  raw: string,
  patients: readonly Patient[],
  hospitals: readonly Hospital[],
): DistributionPlan {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('Transport plan was not JSON.')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Transport plan was not an object.')
  }

  const record = parsed as Record<string, unknown>
  const knownTags = new Set(patients.map((patient) => patient.tagNumber))
  const knownHospitals = new Set(hospitals.map((hospital) => hospital.id))
  const seen = new Set<string>()
  const assignments: PlanAssignment[] = []

  if (Array.isArray(record.assignments)) {
    for (const item of record.assignments) {
      if (typeof item !== 'object' || item === null) continue
      const entry = item as Record<string, unknown>
      const tagNumber = typeof entry.tagNumber === 'string' ? entry.tagNumber : null
      const hospitalId = typeof entry.hospitalId === 'string' ? entry.hospitalId : null
      if (!tagNumber || !hospitalId) continue
      if (!knownTags.has(tagNumber) || !knownHospitals.has(hospitalId)) continue
      if (seen.has(tagNumber)) continue
      seen.add(tagNumber)

      assignments.push({
        tagNumber,
        hospitalId,
        priority:
          typeof entry.priority === 'number' && Number.isFinite(entry.priority)
            ? Math.max(1, Math.round(entry.priority))
            : assignments.length + 1,
        rationale: typeof entry.rationale === 'string' ? entry.rationale.trim() : '',
      })
    }
  }

  assignments.sort((a, b) => a.priority - b.priority)

  return {
    summary: typeof record.summary === 'string' ? record.summary.trim() : '',
    assignments,
  }
}

/**
 * Phase 7: the cloud call itself.
 *
 * Phase 3 replaces the throw with a `getGenerativeModel({ model, inferenceMode:
 * ONLY_IN_CLOUD })` call using `DISTRIBUTION_PLAN_SYSTEM_PROMPT`,
 * `buildDistributionPlanPrompt` and `DISTRIBUTION_PLAN_SCHEMA`.
 */
export async function generateDistributionPlan(
  _patients: readonly Patient[],
  _hospitals: readonly Hospital[],
  _center: { lat: number; lng: number },
): Promise<DistributionPlan> {
  throw new CloudPlanningUnavailableError('distributionPlan')
}
