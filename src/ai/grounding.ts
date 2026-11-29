import type { ExtractionResult } from './extractInputs.ts'
import { CHILD_AGE_CUTOFF_YEARS } from '../triage/triage.ts'
import type { TriageInputs } from '../triage/types.ts'

export interface GroundingReport {
  dropped: (keyof TriageInputs)[]
  filled: (keyof TriageInputs)[]
}

type NumericField = 'respRate' | 'capRefillSec' | 'ageYears'
type TriggerField = Exclude<keyof TriageInputs, NumericField>

// These are evidence gates, not boolean/AVPU interpreters: polarity stays with the model.
const TRIGGERS: Record<TriggerField, RegExp> = {
  canWalk:
    /\b(?:walk|walking|walked|ambulat\w*|stand|standing|on (?:his|her|their) feet|mobile|get up)\b/i,
  breathing: /\b(?:breath\w*|apno?e\w*|resp\w*|rr|airway)\b/i,
  breathingAfterAirway:
    /\b(?:airway|reposition\w*|jaw thrust|head tilt|chin lift|tilted (?:his|her|their) head back)\b/i,
  radialPulse: /\b(?:radial|wrist pulse|rad pulse|pulse at the wrist)\b/i,
  followsCommands:
    /\b(?:command\w*|obey\w*|follow\w*|respond\w*|unrespons\w*|confus\w*|combative|alert|talk\w*|answer\w*|gcs|squeez\w*|avpu|voice|pain|conscious|unconscious)\b/i,
  pulse: /\b(?:pulse|carotid|femoral|brachial|heartbeat)\b/i,
  avpu: /\b(?:alert|voice|pain|respond\w*|unrespons\w*|avpu|conscious|unconscious|eyes)\b/i,
  breathingAfterRescueBreaths: /\b(?:rescue breaths?|(?:5|five) breaths)\b/i,
}

const SMALL = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
]
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const NUMBER_WORD = `(?:${[...SMALL, ...TENS, 'hundred', 'thousand', 'million'].join('|')})`
// Read a whole phrase before validating it, so "two hundred" cannot become "two".
const NUMBER = new RegExp(
  `(?<![\\w.])(?:[+-]?\\d+(?:\\.\\d+)?|${NUMBER_WORD}(?:(?:[\\s-]+and)?[\\s-]+${NUMBER_WORD})*)(?:(?!\\w|\\.\\d)|(?=y(?:o\\b|/o\\b)))`,
  'gi',
)

interface NumberMention {
  value: number
  before: string
  after: string
}

/** English cardinals 0–199, with spaces/hyphens and optional "and" after hundred. */
function readNumber(text: string): number | null {
  if (/^[+-]?\d+(?:\.\d+)?$/.test(text)) {
    const value = Number(text)
    return Number.isFinite(value) ? value : null
  }
  let words = text.toLowerCase().split(/[\s-]+/)
  let hundreds = 0
  if (words[0] === 'one' && words[1] === 'hundred') {
    hundreds = 100
    words = words.slice(2)
    if (words[0] === 'and') words.shift()
    if (!words.length) return hundreds
  }
  const small = SMALL.indexOf(words[0])
  if (words.length === 1 && small >= 0) return hundreds + small
  const tens = TENS.indexOf(words[0])
  const unit = SMALL.indexOf(words[1])
  if (tens >= 0 && (words.length === 1 || (words.length === 2 && unit > 0 && unit < 10))) {
    return hundreds + (tens + 2) * 10 + (words.length === 2 ? unit : 0)
  }
  return null
}

function numbersIn(note: string): NumberMention[] {
  return [...note.matchAll(NUMBER)].flatMap((match) => {
    const value = readNumber(match[0])
    return value === null
      ? []
      : [
          {
            value,
            before: note.slice(0, match.index),
            after: note.slice(match.index + match[0].length),
          },
        ]
  })
}

const REFILL = /\b(?:cap(?:illary)?\s+refill|crt)\s+(?:(?:of|is|at)\s+)?$/i
const REFILL_BOUND =
  /\b(?:cap(?:illary)?\s+refill|refill|crt)\s+(?:(?:of|is|at)\s+)?(?:under|less than|within|<)\s*$/i

function supportsNumber(field: NumericField, value: number, numbers: NumberMention[]): boolean {
  return numbers.some(
    (number) =>
      number.value === value ||
      (field === 'capRefillSec' &&
        value >= 0 &&
        value <= number.value &&
        REFILL_BOUND.test(number.before)),
  )
}

/** Bounds, ranges, clocks, fractions, and non-year ages are not exact fill candidates. */
function isExact(number: NumberMention): boolean {
  return (
    number.value >= 0 &&
    !/(?:\b(?:under|less than|within|over|more than|at least|at most|up to|not|no)|[<>≤≥])\s*$/i.test(
      number.before,
    ) &&
    !new RegExp(
      `^(?:\\s*(?:[-–—]|to\\b|or\\b)\\s*(?:\\d|${NUMBER_WORD})|:\\d|/\\d|\\s*%|\\s*(?:months?|weeks?|days?|hours?)\\b)`,
      'i',
    ).test(number.after) &&
    !/(?:\d\s*[-–—:/]|\b(?:to|or))\s*$/i.test(number.before)
  )
}

function numericCandidates(field: NumericField, numbers: NumberMention[]): number[] {
  return numbers
    .filter((number) => {
      if (!isExact(number)) return false
      const { before, after } = number
      switch (field) {
        case 'respRate':
          return (
            /\b(?:rr|resp(?:iratory)?\s+rate|respirations)\s+(?:of\s+)?$/i.test(before) ||
            (/\bbreathing\s+(?:(?:at|about|around)\s+)?$/i.test(before) &&
              /^\s+(?:a|per)\s+min(?:ute)?\b/i.test(after)) ||
            (/^\s+breaths\b/i.test(after) &&
              !/\b(?:rescue|gave|given|after|administered|delivered)\s*$/i.test(before)) ||
            /^\s*\/min\b/i.test(after)
          )
        case 'capRefillSec':
          return REFILL.test(before)
        case 'ageYears':
          return (
            /^\s*(?:y\/o\b|yo\b|years?\s+old\b|-year-old\b)/i.test(after) ||
            /\b(?:aged|age)\s+$/i.test(before) ||
            /\b(?:man|woman|male|female|boy|girl|guy|lady|kid|child|toddler|baby),?\s+(?:(?:about|around|approx\.?)\s+)?$/i.test(
              before,
            )
          )
      }
    })
    .map(({ value }) => value)
}

function radialCandidates(note: string): boolean[] {
  const candidates: boolean[] = []
  for (const match of note.matchAll(
    /\b(?:no radial(?: pulse)?|radial (?:pulse )?(?:absent|not palpable|present|palpable|strong|good))\b/gi,
  )) {
    // Avoid turning "no radial pulse present" or "not radial pulse present" into a positive.
    if (/\b(?:not|no)\s*$/i.test(note.slice(0, match.index))) continue
    candidates.push(/^(?:no\b)|\b(?:absent|not palpable)\b/i.test(match[0]) ? false : true)
  }
  return candidates
}

/** Ground both inference routes without mutating the model's parsed result. */
export function groundExtraction(
  note: string,
  result: ExtractionResult,
): { result: ExtractionResult; report: GroundingReport } {
  const inputs = { ...result.inputs }
  const report: GroundingReport = { dropped: [], filled: [] }
  const numbers = numbersIn(note)

  for (const field of Object.keys(TRIGGERS) as TriggerField[]) {
    if (inputs[field] !== null && !TRIGGERS[field].test(note)) {
      inputs[field] = null
      report.dropped.push(field)
    }
  }
  for (const field of ['respRate', 'capRefillSec', 'ageYears'] as const) {
    const value = result.inputs[field]
    if (value !== null) {
      if (!supportsNumber(field, value, numbers)) {
        inputs[field] = null
        report.dropped.push(field)
      }
    } else {
      const candidates = numericCandidates(field, numbers)
      if (candidates.length === 1) {
        inputs[field] = candidates[0]
        report.filled.push(field)
      }
    }
  }
  if (result.inputs.radialPulse === null) {
    const candidates = radialCandidates(note)
    if (candidates.length === 1) {
      inputs.radialPulse = candidates[0]
      report.filled.push('radialPulse')
    }
  }

  const ageGroup =
    inputs.ageYears === result.inputs.ageYears
      ? result.ageGroup
      : inputs.ageYears === null
        ? 'unknown'
        : inputs.ageYears < CHILD_AGE_CUTOFF_YEARS
          ? 'child'
          : 'adult'
  return { result: { ...result, inputs, ageGroup }, report }
}
