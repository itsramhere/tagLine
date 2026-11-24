import { STRINGS } from '../../strings.ts'
import type { Question } from './questions.ts'

/** What hands-free mode says for a question: the label, made unambiguous by ear. */
export function spokenQuestion(question: Question): string {
  const text = STRINGS.tagFlow.handsFree
  if (question.kind === 'avpu') return text.spokenAvpu
  if (question.key === 'ageYears') return text.spokenAgeYears
  if (question.key === 'capRefillSec') return text.spokenSeconds(question.label)
  return question.label.endsWith('?') ? question.label : `${question.label}?`
}
