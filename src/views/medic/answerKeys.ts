import type { Avpu } from '../../triage/types.ts'
import type { Question } from './questions.ts'

const AVPU_KEYS: Record<string, Avpu> = { a: 'A', v: 'V', p: 'P', u: 'U' }

/**
 * The answer a single keypress stands for, or `null` when the key means
 * nothing on this question.
 *
 * A shortcut may only ever answer the kind of question it belongs to: Y/N on a
 * yes/no question, A/V/P/U on the mental-status question, and nothing at all on
 * a number question (the medic is typing there).
 */
export function shortcutAnswer(question: Question, key: string): boolean | Avpu | null {
  if (question.kind === 'boolean') {
    const lower = key.toLowerCase()
    if (lower === 'y') return true
    if (lower === 'n') return false
    return null
  }
  if (question.kind === 'avpu') return AVPU_KEYS[key.toLowerCase()] ?? null
  return null
}

/**
 * Guards `answer()`: a value is only accepted when it fits the question's kind,
 * so a stray keypress can never write a boolean into a number field (or the
 * other way round) and tag the patient off the wrong input.
 */
export function acceptsAnswer(question: Question, value: boolean | number | Avpu): boolean {
  switch (question.kind) {
    case 'boolean':
      return typeof value === 'boolean'
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'avpu':
      return value === 'A' || value === 'V' || value === 'P' || value === 'U'
  }
}
