import type { Avpu } from '../triage/types.ts'

/**
 * Turns what a gloved medic said into an answer. Pure: no browser APIs.
 *
 * The rule throughout is "null on anything ambiguous". A wrong answer tags a
 * patient off the wrong input; a null only costs the medic a repeat.
 */

export type QuestionKind = 'boolean' | 'number' | 'avpu'

export interface ParseTarget {
  kind: QuestionKind
  min?: number
  max?: number
  /** True when "can't assess" / "skip" is a valid answer here. */
  skippable: boolean
}

export type ParsedAnswer =
  | { type: 'value'; value: boolean | number | Avpu }
  | { type: 'skip' }

const YES = new Set(['yes', 'yeah', 'yep', 'yup', 'affirmative'])
const NO = new Set(['no', 'nope', 'nah', 'negative'])

const AVPU_WORDS: Record<string, Avpu> = {
  alert: 'A',
  voice: 'V',
  pain: 'P',
  painful: 'P',
  unresponsive: 'U',
}

/** Phrases that sound like an answer but mean "I don't know". */
const UNSURE = /\b(no idea|not sure|don'?t know|do not know|unsure|maybe|i guess)\b/
const SKIP = /\b(can'?t assess|cannot assess|can not assess|skip)\b/
/** A number followed by one of these is not in the unit the question asks for. */
const WRONG_UNITS = new Set(['month', 'months', 'week', 'weeks', 'day', 'days'])

const ONES: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
}
const TEENS: Record<string, number> = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

function normalise(transcript: string): string {
  return transcript
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9.'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokens(text: string): string[] {
  return text
    .split(/[\s-]+/)
    .map((token) => token.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean)
}

type Kind = 'none' | 'ones' | 'teens' | 'tens' | 'hundred'

/**
 * Every number the transcript contains, in order. Words are grouped into runs
 * by a small grammar ("twenty four", "one hundred twenty"); a sequence that is
 * not one number ("five ten") closes the run and starts another, so the caller
 * sees two numbers and returns null.
 */
function numbersIn(words: string[]): number[] {
  const found: number[] = []
  let total = 0
  let last: Kind = 'none'
  let open = false

  const close = () => {
    if (open) found.push(total)
    total = 0
    last = 'none'
    open = false
  }

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]

    if (/^\d+(\.\d+)?$/.test(word)) {
      close()
      found.push(Number.parseFloat(word))
      continue
    }

    // "a hundred"
    if (word === 'a' && words[index + 1] === 'hundred') continue

    if (word in ONES) {
      const value = ONES[word]
      const allowed = value === 0 ? last === 'none' : last === 'none' || last === 'tens' || last === 'hundred'
      if (!allowed) close()
      total += value
      last = 'ones'
      open = true
    } else if (word in TEENS) {
      if (last !== 'none' && last !== 'hundred') close()
      total += TEENS[word]
      last = 'teens'
      open = true
    } else if (word in TENS) {
      if (last !== 'none' && last !== 'hundred') close()
      total += TENS[word]
      last = 'tens'
      open = true
    } else if (word === 'hundred') {
      if (last !== 'none' && last !== 'ones') close()
      total = (total === 0 ? 1 : total) * 100
      last = 'hundred'
      open = true
    } else {
      close()
    }
  }
  close()
  return found
}

function parseBoolean(words: string[]): boolean | null {
  const yes = words.some((word) => YES.has(word))
  const no = words.some((word) => NO.has(word))
  if (yes === no) return null
  return yes
}

function parseAvpu(words: string[]): Avpu | null {
  // "not alert", "no response to voice": a negation flips the meaning.
  if (words.some((word) => word === 'not' || word === 'no' || word === 'nor')) return null
  const hits = new Set<Avpu>()
  for (const word of words) {
    const hit = AVPU_WORDS[word]
    if (hit) hits.add(hit)
  }
  if (hits.size !== 1) return null
  return [...hits][0]
}

function parseNumber(words: string[], target: ParseTarget): number | null {
  if (words.some((word) => WRONG_UNITS.has(word))) return null
  const numbers = numbersIn(words)
  if (numbers.length === 0) return null
  if (new Set(numbers).size !== 1) return null
  const value = numbers[0]
  if (target.min !== undefined && value < target.min) return null
  if (target.max !== undefined && value > target.max) return null
  return value
}

/** The answer in a transcript, or `null` when it is missing or ambiguous. */
export function parseAnswer(transcript: string, target: ParseTarget): ParsedAnswer | null {
  const text = normalise(transcript)
  if (!text) return null
  if (UNSURE.test(text)) return null

  const words = tokens(text)
  const wantsSkip = SKIP.test(text)

  let value: boolean | number | Avpu | null
  switch (target.kind) {
    case 'boolean':
      value = parseBoolean(words)
      break
    case 'number':
      value = parseNumber(words, target)
      break
    case 'avpu':
      value = parseAvpu(words)
      break
  }

  if (wantsSkip) {
    // "skip" together with an answer is ambiguous, and a question that cannot
    // be skipped never takes it.
    if (value !== null || !target.skippable) return null
    return { type: 'skip' }
  }
  return value === null ? null : { type: 'value', value }
}

/** What the medic is shown as "Heard: …". */
export function describeAnswer(answer: ParsedAnswer, avpuLabels: Record<Avpu, string>): string {
  if (answer.type === 'skip') return "Can't assess"
  const { value } = answer
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return String(value)
  return avpuLabels[value]
}
