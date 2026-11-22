import { triageJumpStart } from './jumpstart.ts'
import { triageStart } from './start.ts'
import { NO_SKIPS, type NotAssessed } from './notAssessed.ts'
import type { Protocol, TriageInputs, TriageResult } from './types.ts'

/** Age below which JumpSTART applies when the protocol is `JUMPSTART_AUTO`. */
export const CHILD_AGE_CUTOFF_YEARS = 8

/**
 * Picks the protocol and returns the deterministic category plus its audit
 * trail. This is the only place a triage category is ever decided.
 *
 * `START` forces the adult algorithm. `JUMPSTART_AUTO` needs the age to choose,
 * so an unknown age is reported as a missing input rather than guessed.
 */
export function triage(
  inputs: TriageInputs,
  protocol: Protocol,
  notAssessed: NotAssessed = NO_SKIPS,
): TriageResult {
  if (protocol === 'START') return triageStart(inputs, notAssessed)

  // Age not known: JumpSTART guidance is to use the adult protocol unless the
  // patient clearly looks like a child.
  if (inputs.ageYears === null && notAssessed.has('ageYears')) {
    const adult = triageStart(inputs, notAssessed)
    return { ...adult, reasonPath: ['Age not known → adult START', ...adult.reasonPath] }
  }

  if (inputs.ageYears === null) {
    return {
      category: null,
      reasonPath: ['Age unknown — cannot choose START vs JumpSTART'],
      missingInputs: ['ageYears'],
    }
  }

  return inputs.ageYears < CHILD_AGE_CUTOFF_YEARS
    ? triageJumpStart(inputs, notAssessed)
    : triageStart(inputs, notAssessed)
}
