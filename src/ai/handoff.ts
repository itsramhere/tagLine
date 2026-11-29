import {
  getCloudModel,
  getHybridJsonModel,
  HYBRID_CLOUD_MODEL_ID,
  routeFromInferenceSource,
} from './models.ts'
import { STRINGS } from '../strings.ts'
import { medicShortId } from '../triage/medicShortId.ts'
import {
  DEFAULT_RETRIAGE_CONFIG,
  dueForRetriage,
  lastAssessedAt,
  type RetriageConfig,
} from '../triage/retriage.ts'
import { CATEGORY_ORDER, type AgeGroup, type Handoff, type Patient, type TriageInputs } from '../triage/types.ts'
import { QUESTIONS } from '../views/medic/questions.ts'

/**
 * On-device ambulance handoff summary (`PREFER_ON_DEVICE`).
 *
 * Safety invariant: the AI never states or changes a triage category. It only
 * summarises observed facts and medic notes into `situation`, `findings`, and
 * `concerns`. `triage` is always built deterministically from the rules result,
 * and `parseHandoff` rejects any field mentioning another triage category.
 */

export type HandoffBody = Omit<Handoff, 'route' | 'latencyMs' | 'at'>

export const HANDOFF_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['situation', 'findings', 'concerns'],
  properties: {
    situation: { type: 'string' },
    findings: { type: 'string' },
    concerns: { type: 'string' },
  },
} as const

export const HANDOFF_SYSTEM_PROMPT = `You write a brief ambulance crew handoff from the patient facts given.

Reply with one JSON object containing situation, findings, and concerns.

Rules:
- Each field must be at most 30 words of plain clinical English.
- Use only the facts given. Invent nothing.
- Never name, repeat, or suggest any triage category, colour, or priority. The protocol's tag is added separately.
- situation: age group, tag number, medic, and when tagged.
- findings: vital signs, observations, and injuries. Say "No findings recorded." if none.
- concerns: items not assessed, overdue re-checks, review flags, or key watches. Say "None recorded." if none.`

const MAX_FIELD_CHARS = 300
const MAX_NOTE_CHARS = 400

const AGE_LABELS: Record<AgeGroup, string> = {
  adult: 'Adult',
  child: 'Child',
  unknown: 'Unknown age',
}

function formatClockTime(at: number): string {
  const date = new Date(at)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function minutesSince(from: number, now: number): number {
  return Math.max(0, Math.round((now - from) / 60_000))
}

function capitalize(text: string): string {
  if (!text) return text
  return text[0].toUpperCase() + text.slice(1)
}

function describeInputs(inputs: TriageInputs): string[] {
  const items: string[] = []
  if (inputs.canWalk !== null) items.push(inputs.canWalk ? 'able to walk' : 'unable to walk')
  if (inputs.breathing !== null) items.push(inputs.breathing ? 'breathing' : 'not breathing')
  if (inputs.breathingAfterAirway !== null) {
    items.push(
      inputs.breathingAfterAirway
        ? 'breathing after airway reposition'
        : 'not breathing after airway reposition',
    )
  }
  if (inputs.respRate !== null) items.push(`respiratory rate ${inputs.respRate}/min`)
  if (inputs.radialPulse !== null) {
    items.push(inputs.radialPulse ? 'radial pulse present' : 'radial pulse absent')
  }
  if (inputs.capRefillSec !== null) items.push(`capillary refill ${inputs.capRefillSec}s`)
  if (inputs.followsCommands !== null) {
    items.push(inputs.followsCommands ? 'follows commands' : 'does not follow commands')
  }
  if (inputs.ageYears !== null) items.push(`age ${inputs.ageYears} years`)
  if (inputs.pulse !== null) {
    items.push(inputs.pulse ? 'palpable central pulse' : 'no palpable central pulse')
  }
  if (inputs.avpu !== null) items.push(`AVPU: ${inputs.avpu}`)
  if (inputs.breathingAfterRescueBreaths !== null) {
    items.push(
      inputs.breathingAfterRescueBreaths
        ? 'breathing after 5 rescue breaths'
        : 'not breathing after 5 rescue breaths',
    )
  }
  return items
}

function notAssessedLabels(patient: Patient): string[] {
  return (patient.notAssessed ?? []).map((key) => QUESTIONS[key]?.label ?? key)
}

function recheckCount(patient: Patient): number {
  const triageEntries = patient.history.filter((entry) => entry.kind !== 'OVERRIDE').length
  return Math.max(0, triageEntries - 1)
}

/**
 * Compact plain-text fact sheet sent to the model. Never includes `category`,
 * `aiCategory`, or `rulesReasonPath`.
 */
export function buildHandoffFacts(
  patient: Patient,
  now: number,
  retriage: RetriageConfig = DEFAULT_RETRIAGE_CONFIG,
): string {
  const observations = describeInputs(patient.inputs)
  const injuries = patient.injuries.map((item) => item.trim()).filter(Boolean)
  const notAssessed = notAssessedLabels(patient)
  const note = patient.note.trim().slice(0, MAX_NOTE_CHARS)
  const mins = minutesSince(patient.createdAtClient, now)
  const recheck = dueForRetriage({ ...patient, status: 'ON_SCENE' }, now, retriage)

  return [
    `Tag: ${patient.tagNumber} (Medic ${medicShortId(patient)})`,
    `Age group: ${patient.ageGroup}`,
    `Tagged: ${formatClockTime(patient.createdAtClient)} (${mins} min ago)`,
    `Re-checks: ${recheckCount(patient)}`,
    recheck.due
      ? `Re-check: overdue by ${recheck.overdueByMin} min (last assessed ${minutesSince(lastAssessedAt(patient), now)} min ago)`
      : 'Re-check: not overdue',
    `Observations: ${observations.length > 0 ? observations.join(', ') : 'none'}`,
    `Injuries: ${injuries.length > 0 ? injuries.join(', ') : 'none'}`,
    `Not assessed: ${notAssessed.length > 0 ? notAssessed.join(', ') : 'none'}`,
    `Review flag: ${patient.needsReview ? 'yes' : 'no'}`,
    `Note: ${note || 'none'}`,
  ].join('\n')
}

/** Deterministic protocol line — never generated by the model. */
export function triageLine(patient: Patient): string {
  const word = STRINGS.categories[patient.category]
  const path = patient.rulesReasonPath.join(' → ')
  const base = path
    ? `${word} (${patient.category}) by protocol: ${path}`
    : `${word} (${patient.category}) by protocol`
  const latest = patient.history.at(-1)
  return latest?.kind === 'OVERRIDE' ? `${base} · category set by command` : base
}

/** Deterministic handoff template used when offline without Nano or on AI error. */
export function fallbackHandoff(
  patient: Patient,
  now: number,
  retriage: RetriageConfig = DEFAULT_RETRIAGE_CONFIG,
): HandoffBody {
  const ageLabel = AGE_LABELS[patient.ageGroup]
  const mins = minutesSince(patient.createdAtClient, now)
  const situation = `${ageLabel}, tag ${patient.tagNumber}, tagged ${formatClockTime(patient.createdAtClient)} (${mins} min ago).`

  const observations = describeInputs(patient.inputs)
  const injuries = patient.injuries.map((item) => item.trim()).filter(Boolean)
  let findings: string
  if (observations.length === 0 && injuries.length === 0) {
    findings = 'No findings recorded.'
  } else if (observations.length > 0 && injuries.length > 0) {
    findings = `${capitalize(observations.join(', '))}. Injuries: ${injuries.join(', ')}.`
  } else if (observations.length > 0) {
    findings = `${capitalize(observations.join(', '))}.`
  } else {
    findings = `Injuries: ${injuries.join(', ')}.`
  }

  const concernParts: string[] = []
  const notAssessed = notAssessedLabels(patient)
  if (notAssessed.length > 0) {
    concernParts.push(`Not assessed: ${notAssessed.join(', ')}.`)
  }
  const recheck = dueForRetriage({ ...patient, status: 'ON_SCENE' }, now, retriage)
  if (recheck.due) {
    concernParts.push(
      STRINGS.command.handoffRecheckOverdue(
        recheck.overdueByMin,
        minutesSince(lastAssessedAt(patient), now),
      ),
    )
  }
  if (patient.needsReview) {
    concernParts.push('Flagged for review: AI reading differed from the protocol.')
  }
  const concerns = concernParts.length > 0 ? concernParts.join(' ') : 'None recorded.'

  return {
    situation,
    findings,
    triage: triageLine(patient),
    concerns,
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mentionsOtherCategory(text: string, ownCategory: Patient['category']): boolean {
  const forbidden: string[] = []
  for (const category of CATEGORY_ORDER) {
    if (category === ownCategory) continue
    forbidden.push(escapeRegExp(category))
    forbidden.push(escapeRegExp(STRINGS.categories[category]))
  }
  const pattern = new RegExp(`\\b(?:${forbidden.join('|')})\\b`, 'i')
  return pattern.test(text)
}

function cleanField(value: unknown, fallback: string, ownCategory: Patient['category']): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim().slice(0, MAX_FIELD_CHARS).trim()
  if (!trimmed) return fallback
  if (mentionsOtherCategory(trimmed, ownCategory)) return fallback
  return trimmed
}

/**
 * Parse and validate the model's JSON handoff defensively.
 *
 * Empty, missing, or cross-category fields fall back individually to
 * `fallbackHandoff`. `triage` is always overwritten with `triageLine(patient)`.
 */
export function parseHandoff(
  raw: string,
  patient: Patient,
  now: number,
  retriage: RetriageConfig = DEFAULT_RETRIAGE_CONFIG,
): HandoffBody {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('On-device model did not return JSON.')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('On-device model returned a non-object.')
  }

  const record = parsed as Record<string, unknown>
  const fallback = fallbackHandoff(patient, now, retriage)

  return {
    situation: cleanField(record.situation, fallback.situation, patient.category),
    findings: cleanField(record.findings, fallback.findings, patient.category),
    triage: triageLine(patient),
    concerns: cleanField(record.concerns, fallback.concerns, patient.category),
  }
}

export interface HandoffCall {
  handoff: HandoffBody
  route: 'ON_DEVICE' | 'CLOUD'
}

/**
 * Generate a handoff summary through Firebase AI Logic hybrid inference
 * (`InferenceMode.PREFER_ON_DEVICE`), falling back to `getCloudModel` when
 * `cloudOnly` is set. Throws when neither path works; `router.ts` turns that
 * into a `RULES_ONLY` deterministic fallback.
 */
export async function writeHandoff(
  patient: Patient,
  options: { cloudOnly?: boolean; retriage?: RetriageConfig } = {},
): Promise<HandoffCall> {
  const model = options.cloudOnly
    ? await getCloudModel({
        model: HYBRID_CLOUD_MODEL_ID,
        systemPrompt: HANDOFF_SYSTEM_PROMPT,
        jsonSchema: HANDOFF_SCHEMA,
      })
    : await getHybridJsonModel({
        key: 'handoff',
        systemPrompt: HANDOFF_SYSTEM_PROMPT,
        jsonSchema: HANDOFF_SCHEMA,
      })

  const now = Date.now()
  const { response } = await model.generateContent(buildHandoffFacts(patient, now, options.retriage))
  return {
    handoff: parseHandoff(response.text(), patient, now, options.retriage),
    route: routeFromInferenceSource(response.inferenceSource),
  }
}
