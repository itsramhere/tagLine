import {
  EMPTY_INPUTS,
  type AgeGroup,
  type Avpu,
  type Category,
  type InferenceRoute,
  type Patient,
  type PatientHistoryEntry,
  type PatientStatus,
  type TriageInputs,
} from '../triage/types.ts'

export const TAG_CODE_PREFIX = 'TAGLINE1.'

export type DecodeResult =
  | { ok: true; incidentId: string; patient: Patient }
  | { ok: false; reason: 'not-a-tag' | 'invalid' }

const MAX_ID_LEN = 128
const MAX_TAG_LEN = 20
const MAX_NOTE_LEN = 200
const MAX_INJURIES = 4
const MAX_INJURY_LEN = 40
const MAX_REASON_STEPS = 8
const MAX_REASON_LEN = 120
const MAX_HISTORY = 5

const CAT_ENCODE: Record<Category, string> = {
  RED: 'R',
  YELLOW: 'Y',
  GREEN: 'G',
  BLACK: 'B',
}

const CAT_DECODE: Record<string, Category> = {
  R: 'RED',
  Y: 'YELLOW',
  G: 'GREEN',
  B: 'BLACK',
  RED: 'RED',
  YELLOW: 'YELLOW',
  GREEN: 'GREEN',
  BLACK: 'BLACK',
}

const AGE_ENCODE: Record<AgeGroup, string> = {
  adult: 'a',
  child: 'c',
  unknown: 'u',
}

const AGE_DECODE: Record<string, AgeGroup> = {
  a: 'adult',
  c: 'child',
  u: 'unknown',
  adult: 'adult',
  child: 'child',
  unknown: 'unknown',
}

const ROUTE_ENCODE: Record<InferenceRoute, string> = {
  ON_DEVICE: 'D',
  CLOUD: 'C',
  RULES_ONLY: 'R',
}

const ROUTE_DECODE: Record<string, InferenceRoute> = {
  D: 'ON_DEVICE',
  C: 'CLOUD',
  R: 'RULES_ONLY',
  ON_DEVICE: 'ON_DEVICE',
  CLOUD: 'CLOUD',
  RULES_ONLY: 'RULES_ONLY',
}

const STATUS_ENCODE: Record<PatientStatus, string> = {
  ON_SCENE: 'O',
  TRANSPORTED: 'T',
}

const STATUS_DECODE: Record<string, PatientStatus> = {
  O: 'ON_SCENE',
  T: 'TRANSPORTED',
  ON_SCENE: 'ON_SCENE',
  TRANSPORTED: 'TRANSPORTED',
}

const KIND_ENCODE: Record<'TRIAGE' | 'OVERRIDE', string> = {
  TRIAGE: 'T',
  OVERRIDE: 'O',
}

const KIND_DECODE: Record<string, 'TRIAGE' | 'OVERRIDE'> = {
  T: 'TRIAGE',
  O: 'OVERRIDE',
  TRIAGE: 'TRIAGE',
  OVERRIDE: 'OVERRIDE',
}

type InputKey = keyof TriageInputs

const INPUT_TO_SHORT: Record<InputKey, string> = {
  canWalk: 'w',
  breathing: 'b',
  breathingAfterAirway: 'a',
  respRate: 'r',
  radialPulse: 'p',
  capRefillSec: 'c',
  followsCommands: 'f',
  ageYears: 'y',
  pulse: 'u',
  avpu: 'v',
  breathingAfterRescueBreaths: 's',
}

const SHORT_TO_INPUT: Record<string, InputKey> = {
  w: 'canWalk',
  b: 'breathing',
  a: 'breathingAfterAirway',
  r: 'respRate',
  p: 'radialPulse',
  c: 'capRefillSec',
  f: 'followsCommands',
  y: 'ageYears',
  u: 'pulse',
  v: 'avpu',
  s: 'breathingAfterRescueBreaths',
  canWalk: 'canWalk',
  breathing: 'breathing',
  breathingAfterAirway: 'breathingAfterAirway',
  respRate: 'respRate',
  radialPulse: 'radialPulse',
  capRefillSec: 'capRefillSec',
  followsCommands: 'followsCommands',
  ageYears: 'ageYears',
  pulse: 'pulse',
  avpu: 'avpu',
  breathingAfterRescueBreaths: 'breathingAfterRescueBreaths',
}

const AVPU_VALUES = new Set<Avpu>(['A', 'V', 'P', 'U'])

const TOP_KEYS = new Set([
  'i',
  'n',
  't',
  'c',
  'p',
  'x',
  'k',
  'q',
  'v',
  'o',
  'j',
  'g',
  'e',
  'l',
  'm',
  's',
  'd',
  'h',
])

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function hasForbiddenKey(obj: Record<string, unknown>): boolean {
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) return true
  }
  return false
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function round5(value: number): number {
  return Math.round(value * 100_000) / 100_000
}

function truncateNote(note: string): string {
  if (note.length <= MAX_NOTE_LEN) return note
  return `${note.slice(0, MAX_NOTE_LEN - 1)}…`
}

function isValidString(value: unknown, maxLen: number, allowEmpty = false): value is string {
  return (
    typeof value === 'string' &&
    value.length <= maxLen &&
    (allowEmpty || value.length > 0)
  )
}

function decodeBool(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value
  if (value === 1) return true
  if (value === 0) return false
  return null
}

/**
 * Encode a patient tag into a compact QR payload (`TAGLINE1.` + JSON).
 * Only carries fields needed for command triage; omits server/AI handoff metadata.
 */
export function encodeTag(patient: Patient, incidentId: string): string {
  const inputsPayload: Record<string, number | string> = {}
  for (const [key, shortKey] of Object.entries(INPUT_TO_SHORT) as [InputKey, string][]) {
    const val = patient.inputs[key]
    if (val === null || val === undefined) continue
    inputsPayload[shortKey] = typeof val === 'boolean' ? (val ? 1 : 0) : val
  }

  const historyPayload = patient.history.slice(-MAX_HISTORY).map((entry) => {
    const byVal: string | number = entry.by === patient.medicId ? 0 : entry.by
    const cat = CAT_ENCODE[entry.category]
    return entry.kind
      ? [entry.at, cat, byVal, KIND_ENCODE[entry.kind]]
      : [entry.at, cat, byVal]
  })

  const payload: Record<string, unknown> = {
    i: patient.id,
    n: incidentId,
    t: patient.tagNumber,
    c: CAT_ENCODE[patient.category],
    p: patient.rulesReasonPath.slice(0, MAX_REASON_STEPS).map((s) => s.slice(0, MAX_REASON_LEN)),
    x: inputsPayload,
    o: truncateNote(patient.note),
    g: AGE_ENCODE[patient.ageGroup],
    e: ROUTE_ENCODE[patient.route],
    l: [round5(patient.location.lat), round5(patient.location.lng)],
    m: patient.medicId,
    s: STATUS_ENCODE[patient.status],
    d: patient.createdAtClient,
    h: historyPayload,
  }

  if (patient.notAssessed && patient.notAssessed.length > 0) {
    payload.k = patient.notAssessed.map((key) => INPUT_TO_SHORT[key])
  }
  if (patient.aiCategory !== undefined) {
    payload.q = CAT_ENCODE[patient.aiCategory]
  }
  if (patient.needsReview) {
    payload.v = 1
  }
  if (patient.injuries.length > 0) {
    payload.j = patient.injuries.slice(0, MAX_INJURIES).map((item) => item.slice(0, MAX_INJURY_LEN))
  }

  return TAG_CODE_PREFIX + JSON.stringify(payload)
}

/**
 * Parse and strictly validate a scanned QR payload.
 * Never trusts input shapes or spreads unknown properties onto the returned Patient.
 */
export function decodeTag(text: string): DecodeResult {
  if (typeof text !== 'string' || !text.startsWith(TAG_CODE_PREFIX)) {
    return { ok: false, reason: 'not-a-tag' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text.slice(TAG_CODE_PREFIX.length))
  } catch {
    return { ok: false, reason: 'invalid' }
  }

  if (!isPlainObject(parsed) || hasForbiddenKey(parsed)) {
    return { ok: false, reason: 'invalid' }
  }

  for (const key of Object.keys(parsed)) {
    if (!TOP_KEYS.has(key)) {
      return { ok: false, reason: 'invalid' }
    }
  }

  const id = parsed.i
  const incidentId = parsed.n
  const tagNumber = parsed.t
  const rawCategory = parsed.c
  const rawReasonPath = parsed.p
  const rawInputs = parsed.x
  const rawNotAssessed = parsed.k
  const rawAiCategory = parsed.q
  const rawNeedsReview = parsed.v
  const note = parsed.o
  const rawInjuries = parsed.j
  const rawAgeGroup = parsed.g
  const rawRoute = parsed.e
  const rawLocation = parsed.l
  const medicId = parsed.m
  const rawStatus = parsed.s
  const createdAtClient = parsed.d
  const rawHistory = parsed.h

  if (
    !isValidString(id, MAX_ID_LEN) ||
    !isValidString(incidentId, MAX_ID_LEN) ||
    !isValidString(tagNumber, MAX_TAG_LEN) ||
    !isValidString(medicId, MAX_ID_LEN) ||
    !isValidString(note, MAX_NOTE_LEN, true)
  ) {
    return { ok: false, reason: 'invalid' }
  }

  const category = typeof rawCategory === 'string' ? CAT_DECODE[rawCategory] : undefined
  if (!category) return { ok: false, reason: 'invalid' }

  let aiCategory: Category | undefined
  if (rawAiCategory !== undefined) {
    const decodedAi = typeof rawAiCategory === 'string' ? CAT_DECODE[rawAiCategory] : undefined
    if (!decodedAi) return { ok: false, reason: 'invalid' }
    aiCategory = decodedAi
  }

  const ageGroup = typeof rawAgeGroup === 'string' ? AGE_DECODE[rawAgeGroup] : undefined
  if (!ageGroup) return { ok: false, reason: 'invalid' }

  const route = typeof rawRoute === 'string' ? ROUTE_DECODE[rawRoute] : undefined
  if (!route) return { ok: false, reason: 'invalid' }

  const status = typeof rawStatus === 'string' ? STATUS_DECODE[rawStatus] : undefined
  if (!status) return { ok: false, reason: 'invalid' }

  let needsReview = false
  if (rawNeedsReview !== undefined) {
    const b = decodeBool(rawNeedsReview)
    if (b === null) return { ok: false, reason: 'invalid' }
    needsReview = b
  }

  if (typeof createdAtClient !== 'number' || !Number.isFinite(createdAtClient) || createdAtClient < 0) {
    return { ok: false, reason: 'invalid' }
  }

  // Location: [lat, lng]
  if (!Array.isArray(rawLocation) || rawLocation.length !== 2) {
    return { ok: false, reason: 'invalid' }
  }
  const [lat, lng] = rawLocation
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return { ok: false, reason: 'invalid' }
  }

  // Reason path
  if (!Array.isArray(rawReasonPath) || rawReasonPath.length > MAX_REASON_STEPS) {
    return { ok: false, reason: 'invalid' }
  }
  const rulesReasonPath: string[] = []
  for (const step of rawReasonPath) {
    if (!isValidString(step, MAX_REASON_LEN)) return { ok: false, reason: 'invalid' }
    rulesReasonPath.push(step)
  }

  // Injuries (optional, defaults to [])
  const injuries: string[] = []
  if (rawInjuries !== undefined) {
    if (!Array.isArray(rawInjuries) || rawInjuries.length > MAX_INJURIES) {
      return { ok: false, reason: 'invalid' }
    }
    for (const injury of rawInjuries) {
      if (!isValidString(injury, MAX_INJURY_LEN)) return { ok: false, reason: 'invalid' }
      injuries.push(injury)
    }
  }

  // Inputs
  if (!isPlainObject(rawInputs) || hasForbiddenKey(rawInputs)) {
    return { ok: false, reason: 'invalid' }
  }
  const inputs: TriageInputs = { ...EMPTY_INPUTS }
  for (const [rawKey, val] of Object.entries(rawInputs)) {
    const mapped = Object.hasOwn(SHORT_TO_INPUT, rawKey) ? SHORT_TO_INPUT[rawKey] : undefined
    if (!mapped) return { ok: false, reason: 'invalid' }
    if (val === null) continue
    switch (mapped) {
      case 'canWalk':
      case 'breathing':
      case 'breathingAfterAirway':
      case 'radialPulse':
      case 'followsCommands':
      case 'pulse':
      case 'breathingAfterRescueBreaths': {
        const b = decodeBool(val)
        if (b === null) return { ok: false, reason: 'invalid' }
        inputs[mapped] = b
        break
      }
      case 'respRate':
      case 'capRefillSec':
      case 'ageYears': {
        if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
          return { ok: false, reason: 'invalid' }
        }
        inputs[mapped] = val
        break
      }
      case 'avpu': {
        if (typeof val !== 'string' || !AVPU_VALUES.has(val as Avpu)) {
          return { ok: false, reason: 'invalid' }
        }
        inputs.avpu = val as Avpu
        break
      }
    }
  }

  // notAssessed
  let notAssessed: InputKey[] | undefined
  if (rawNotAssessed !== undefined) {
    if (!Array.isArray(rawNotAssessed)) return { ok: false, reason: 'invalid' }
    const seen = new Set<InputKey>()
    const list: InputKey[] = []
    for (const rawKey of rawNotAssessed) {
      if (typeof rawKey !== 'string') return { ok: false, reason: 'invalid' }
      const mapped = Object.hasOwn(SHORT_TO_INPUT, rawKey) ? SHORT_TO_INPUT[rawKey] : undefined
      if (!mapped) return { ok: false, reason: 'invalid' }
      if (!seen.has(mapped)) {
        seen.add(mapped)
        list.push(mapped)
      }
    }
    if (list.length > 0) notAssessed = list
  }

  // History
  if (!Array.isArray(rawHistory) || rawHistory.length === 0 || rawHistory.length > MAX_HISTORY) {
    return { ok: false, reason: 'invalid' }
  }
  const history: PatientHistoryEntry[] = []
  for (const item of rawHistory) {
    if (!Array.isArray(item) || item.length < 3 || item.length > 4) {
      return { ok: false, reason: 'invalid' }
    }
    const [at, rawCat, rawBy, rawKind] = item
    if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) {
      return { ok: false, reason: 'invalid' }
    }
    const entryCat = typeof rawCat === 'string' ? CAT_DECODE[rawCat] : undefined
    if (!entryCat) return { ok: false, reason: 'invalid' }

    let by: string
    if (rawBy === 0) {
      by = medicId
    } else if (isValidString(rawBy, MAX_ID_LEN)) {
      by = rawBy
    } else {
      return { ok: false, reason: 'invalid' }
    }

    const entry: PatientHistoryEntry = { at, category: entryCat, by }
    if (rawKind !== undefined) {
      const kind = typeof rawKind === 'string' ? KIND_DECODE[rawKind] : undefined
      if (!kind) return { ok: false, reason: 'invalid' }
      entry.kind = kind
    }
    history.push(entry)
  }

  const patient: Patient = {
    id,
    tagNumber,
    category,
    rulesReasonPath,
    inputs,
    needsReview,
    note,
    injuries,
    ageGroup,
    route,
    location: { lat, lng },
    medicId,
    status,
    createdAtClient,
    history,
  }
  if (notAssessed !== undefined) patient.notAssessed = notAssessed
  if (aiCategory !== undefined) patient.aiCategory = aiCategory

  return { ok: true, incidentId, patient }
}
