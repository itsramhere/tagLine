import type { Avpu, TriageInputs } from '../../triage/types.ts'

/**
 * UI copy for the protocol questions. Kept out of `src/triage/` on purpose:
 * the rules engine decides, this file only asks.
 */

export type QuestionKind = 'boolean' | 'number' | 'avpu'

/** JumpSTART mental status, in the order the buttons are shown. */
export const AVPU_LABELS: Record<Avpu, string> = {
  A: 'Alert',
  V: 'Voice',
  P: 'Pain',
  U: 'Unresponsive',
}

export interface Question {
  key: keyof TriageInputs
  label: string
  kind: QuestionKind
  unit?: string
  min?: number
  max?: number
}

export const QUESTIONS: Record<keyof TriageInputs, Question> = {
  canWalk: { key: 'canWalk', label: 'Can they walk?', kind: 'boolean' },
  breathing: { key: 'breathing', label: 'Are they breathing?', kind: 'boolean' },
  breathingAfterAirway: {
    key: 'breathingAfterAirway',
    label: 'Breathing after repositioning the airway?',
    kind: 'boolean',
  },
  respRate: { key: 'respRate', label: 'Breaths per minute', kind: 'number', unit: '/min', min: 0, max: 80 },
  radialPulse: { key: 'radialPulse', label: 'Radial pulse present?', kind: 'boolean' },
  capRefillSec: { key: 'capRefillSec', label: 'Capillary refill', kind: 'number', unit: 's', min: 0, max: 10 },
  followsCommands: { key: 'followsCommands', label: 'Follows simple commands?', kind: 'boolean' },
  ageYears: { key: 'ageYears', label: 'Age', kind: 'number', unit: 'years', min: 0, max: 120 },
  pulse: { key: 'pulse', label: 'Palpable pulse?', kind: 'boolean' },
  avpu: { key: 'avpu', label: 'Mental status (AVPU)', kind: 'avpu' },
  breathingAfterRescueBreaths: {
    key: 'breathingAfterRescueBreaths',
    label: 'Breathing after 5 rescue breaths?',
    kind: 'boolean',
  },
}
