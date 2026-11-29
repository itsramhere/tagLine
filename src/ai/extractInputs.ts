import {
  getCloudModel,
  getHybridJsonModel,
  HYBRID_CLOUD_MODEL_ID,
  routeFromInferenceSource,
} from './models.ts'
import { CHILD_AGE_CUTOFF_YEARS } from '../triage/triage.ts'
import { groundExtraction, type GroundingReport } from './grounding.ts'
import {
  EMPTY_INPUTS,
  type AgeGroup,
  type Avpu,
  type Category,
  type TriageInputs,
} from '../triage/types.ts'

/**
 * Phase 4: medic note (+ optional wound photo) → structured extraction.
 *
 * Short, single-turn, structured output — the on-device constraints. The model
 * is constrained by a JSON Schema (`responseConstraint`), so the decoder can
 * only emit valid JSON: there is no "please reply with JSON" parsing to do.
 *
 * The AI never decides the tag. It fills `TriageInputs` and offers
 * `aiCategory` for cross-checking only. Both inference routes pass through
 * deterministic grounding against the note before returning observations.
 */

export interface ExtractionResult {
  inputs: TriageInputs
  injuries: string[]
  ageGroup: AgeGroup
  /** What the AI alone would have said. Cross-checked, never authoritative. */
  aiCategory: Category | null
}

const CATEGORIES = ['RED', 'YELLOW', 'GREEN', 'BLACK'] as const
const AVPU_VALUES = ['A', 'V', 'P', 'U'] as const
const AGE_GROUPS = ['adult', 'child', 'unknown'] as const

/** `null` is a first-class answer: "the note did not say". */
const nullableBoolean = { anyOf: [{ type: 'boolean' }, { type: 'null' }] } as const
const nullableNumber = { anyOf: [{ type: 'number' }, { type: 'null' }] } as const

/**
 * The contract. Every field is required so the model must commit to `null`
 * rather than silently omitting an observation.
 */
export const EXTRACTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'canWalk',
    'breathing',
    'breathingAfterAirway',
    'respRate',
    'radialPulse',
    'capRefillSec',
    'followsCommands',
    'ageYears',
    'pulse',
    'avpu',
    'breathingAfterRescueBreaths',
    'injuries',
    'ageGroup',
    'aiCategory',
  ],
  properties: {
    canWalk: nullableBoolean,
    breathing: nullableBoolean,
    breathingAfterAirway: nullableBoolean,
    respRate: nullableNumber,
    radialPulse: nullableBoolean,
    capRefillSec: nullableNumber,
    followsCommands: nullableBoolean,
    ageYears: nullableNumber,
    pulse: nullableBoolean,
    avpu: { anyOf: [{ enum: [...AVPU_VALUES] }, { type: 'null' }] },
    breathingAfterRescueBreaths: nullableBoolean,
    injuries: { type: 'array', items: { type: 'string' } },
    ageGroup: { enum: [...AGE_GROUPS] },
    aiCategory: { anyOf: [{ enum: [...CATEGORIES] }, { type: 'null' }] },
  },
} as const

/**
 * Tuned against Gemini Nano directly. Kept short on purpose: the on-device
 * context is about 9k tokens and the model is single-turn, so every line here
 * has to earn its place. The rules below exist because Nano's failure mode is
 * *inferring* a plausible observation from a vague note — the opposite of what
 * a triage record needs.
 */
export const EXTRACTION_SYSTEM_PROMPT = `You convert a medic's note from a mass-casualty scene into triage observations.

Reply with one JSON object matching the schema. Use null for anything the note does not state. Never guess, never round a stated number, never carry a value over from an example.

Field rules:
- canWalk: true only if they walk or stand unaided. "walking wounded" is true.
- breathing: false only if apnoeic before any airway manoeuvre.
- breathingAfterAirway: only when the note describes breathing after repositioning the airway.
- respRate: breaths per minute as a number. "about 34 a minute" is 34.
- radialPulse: false for "no radial pulse", "weak thready radial", "radial absent".
- capRefillSec: capillary refill in seconds. "cap refill 3" is 3.
- followsCommands: false for "unresponsive", "does not respond", "confused", "combative".
- ageYears: the number only when stated. "adult" or "child" alone is null.
- pulse: palpable central pulse. Used for children.
- avpu: A alert, V responds to voice, P responds only to pain, U unresponsive.
- breathingAfterRescueBreaths: only for a child after 5 rescue breaths.
- injuries: short noun phrases, e.g. "open femur fracture". Empty array when none are stated.
- ageGroup: child under 8, adult 8 or older, unknown when no age is given.
- aiCategory: your own START/JumpSTART reading of the note, or null when the note is too thin. This is a cross-check only; it is never the patient's tag.

Examples.

Note: "adult male, not breathing until we repositioned the airway, then about 34 a minute"
{"canWalk":false,"breathing":false,"breathingAfterAirway":true,"respRate":34,"radialPulse":null,"capRefillSec":null,"followsCommands":null,"ageYears":null,"pulse":null,"avpu":null,"breathingAfterRescueBreaths":null,"injuries":[],"ageGroup":"adult","aiCategory":"RED"}

Note: "woman about 40, walking around, small cut on her arm"
{"canWalk":true,"breathing":null,"breathingAfterAirway":null,"respRate":null,"radialPulse":null,"capRefillSec":null,"followsCommands":null,"ageYears":40,"pulse":null,"avpu":null,"breathingAfterRescueBreaths":null,"injuries":["small arm laceration"],"ageGroup":"adult","aiCategory":"GREEN"}`

/** The user turn. Kept separate so it can be unit-tested and reused by the cloud path. */
export function buildExtractionPrompt(note: string): string {
  const trimmed = note.trim()
  return `Medic note:\n"${trimmed}"`
}

function asBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asAvpu(value: unknown): Avpu | null {
  return typeof value === 'string' && (AVPU_VALUES as readonly string[]).includes(value)
    ? (value as Avpu)
    : null
}

function asCategory(value: unknown): Category | null {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value)
    ? (value as Category)
    : null
}

function asInjuries(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  for (const item of value) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed) continue
    seen.add(trimmed)
    if (seen.size === 8) break
  }
  return [...seen]
}

function ageGroupFor(ageYears: number | null, claimed: unknown): AgeGroup {
  if (ageYears !== null) return ageYears < CHILD_AGE_CUTOFF_YEARS ? 'child' : 'adult'
  return typeof claimed === 'string' && (AGE_GROUPS as readonly string[]).includes(claimed)
    ? (claimed as AgeGroup)
    : 'unknown'
}

/**
 * Turn the model's JSON into a `ExtractionResult`, defensively.
 *
 * Constrained decoding should make this unnecessary, but a schema-valid object
 * can still hold a nonsense number ("respRate": -3). Anything that is not the
 * expected type becomes `null`, which the rules engine treats as "ask the
 * medic" — the safe direction.
 */
export function parseExtraction(raw: string): ExtractionResult {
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
  const ageYears = asNumber(record.ageYears)

  const inputs: TriageInputs = {
    ...EMPTY_INPUTS,
    canWalk: asBoolean(record.canWalk),
    breathing: asBoolean(record.breathing),
    breathingAfterAirway: asBoolean(record.breathingAfterAirway),
    respRate: asNumber(record.respRate),
    radialPulse: asBoolean(record.radialPulse),
    capRefillSec: asNumber(record.capRefillSec),
    followsCommands: asBoolean(record.followsCommands),
    ageYears,
    pulse: asBoolean(record.pulse),
    avpu: asAvpu(record.avpu),
    breathingAfterRescueBreaths: asBoolean(record.breathingAfterRescueBreaths),
  }

  return {
    inputs,
    injuries: asInjuries(record.injuries),
    ageGroup: ageGroupFor(ageYears, record.ageGroup),
    aiCategory: asCategory(record.aiCategory),
  }
}

export interface ExtractionCall {
  result: ExtractionResult
  route: 'ON_DEVICE' | 'CLOUD'
  grounding: GroundingReport
}

/**
 * Run the extraction through Firebase AI Logic hybrid inference
 * (`InferenceMode.PREFER_ON_DEVICE`): Gemini Nano in Chrome when it is ready,
 * otherwise the cloud model. `response.inferenceSource` says which one ran.
 *
 * Throws when neither path works (offline with no on-device model, quota,
 * etc.); `router.ts` turns that into a RULES_ONLY downgrade. Tagging must
 * never block on AI.
 */
export async function extractInputs(
  note: string,
  options: { cloudOnly?: boolean } = {},
): Promise<ExtractionCall> {
  // `ondevice_enabled = false` in Remote Config is a kill switch: same prompt
  // and schema, but ONLY_IN_CLOUD.
  const model = options.cloudOnly
    ? await getCloudModel({
        model: HYBRID_CLOUD_MODEL_ID,
        systemPrompt: EXTRACTION_SYSTEM_PROMPT,
        jsonSchema: EXTRACTION_SCHEMA,
      })
    : await getHybridJsonModel({
        key: 'extractInputs',
        systemPrompt: EXTRACTION_SYSTEM_PROMPT,
        jsonSchema: EXTRACTION_SCHEMA,
      })
  const { response } = await model.generateContent(buildExtractionPrompt(note))
  const grounded = groundExtraction(note, parseExtraction(response.text()))
  return {
    result: grounded.result,
    route: routeFromInferenceSource(response.inferenceSource),
    grounding: grounded.report,
  }
}
