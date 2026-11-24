import type { TriageInputs } from './types.ts'

/**
 * Inputs the medic explicitly could not assess (no watch to count breaths,
 * cold fingers hide cap refill, a patient who can't be roused to test commands).
 * Different from `null`, which only means "not asked yet".
 */
export type NotAssessed = ReadonlySet<keyof TriageInputs>

export const NO_SKIPS: NotAssessed = new Set()

/**
 * Inputs a medic may mark "can't assess". Walking and the breathing/airway
 * checks are never skippable: the protocol cannot start without them.
 */
export const SKIPPABLE: ReadonlySet<keyof TriageInputs> = new Set<keyof TriageInputs>([
  'respRate',
  'radialPulse',
  'capRefillSec',
  'followsCommands',
  'pulse',
  'avpu',
  'ageYears',
])

export const TAG_UP = 'when in doubt, tag up'

/**
 * The persisted form of a skip set. Arrays cross the localStorage/Firestore
 * boundary; the rules engine takes a `NotAssessed` set.
 */
export function toNotAssessed(keys: readonly (keyof TriageInputs)[] | undefined): NotAssessed {
  return new Set<keyof TriageInputs>(keys ?? [])
}

export function fromNotAssessed(notAssessed: NotAssessed): (keyof TriageInputs)[] {
  return [...notAssessed]
}
