import { triageJumpStart } from './jumpstart.ts'
import { triageStart } from './start.ts'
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
export function triage(inputs: TriageInputs, protocol: Protocol): TriageResult {
  if (protocol === 'START') return triageStart(inputs)

  if (inputs.ageYears === null) {
    return {
      category: null,
      reasonPath: ['Age unknown — cannot choose START vs JumpSTART'],
      missingInputs: ['ageYears'],
    }
  }

  return inputs.ageYears < CHILD_AGE_CUTOFF_YEARS
    ? triageJumpStart(inputs)
    : triageStart(inputs)
}
