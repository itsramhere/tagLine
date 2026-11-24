import type { NotAssessed } from '../../triage/notAssessed.ts'
import { triage } from '../../triage/triage.ts'
import type { Protocol, TriageInputs, TriageResult } from '../../triage/types.ts'
import { QUESTIONS } from './questions.ts'

/**
 * Item 3: "Change answers" must be able to take back a "Can't assess" answer.
 *
 * A skipped input is not in `missingInputs` — the rules engine has already
 * tagged up — so the questions step has nothing to ask. Removing the key from
 * the not-assessed set puts it back in `missingInputs` on the next triage run.
 */
export function unskip(notAssessed: NotAssessed, key: keyof TriageInputs): NotAssessed {
  if (!notAssessed.has(key)) return notAssessed
  const next = new Set(notAssessed)
  next.delete(key)
  return next
}

/**
 * The question to show. "Assess now" pins the key it just un-skipped so the
 * medic gets that question even when other inputs are also missing.
 */
export function questionKey(
  result: TriageResult,
  focusKey: keyof TriageInputs | null,
): keyof TriageInputs | undefined {
  if (focusKey !== null && result.missingInputs.includes(focusKey)) return focusKey
  return result.missingInputs[0]
}

/**
 * Every input the medic has answered, in the order the protocol asks them.
 * Skipped inputs are not answers — they are listed separately.
 */
export function answeredKeys(
  inputs: TriageInputs,
  notAssessed: NotAssessed,
): (keyof TriageInputs)[] {
  return (Object.keys(QUESTIONS) as (keyof TriageInputs)[]).filter(
    (key) => inputs[key] !== null && !notAssessed.has(key),
  )
}

/**
 * Takes back one answer so the question is asked again. The value goes back to
 * `null`; triage then reports it as a missing input.
 */
export function clearAnswer(inputs: TriageInputs, key: keyof TriageInputs): TriageInputs {
  if (inputs[key] === null) return inputs
  return { ...inputs, [key]: null } as TriageInputs
}

/**
 * Item 3 follow-up: an answer is only editable when clearing it would make the
 * rules engine ask for it again. A breath count on a patient who can walk is
 * recorded but never used, so there is nothing to re-ask.
 */
export function editableKeys(
  inputs: TriageInputs,
  protocol: Protocol,
  notAssessed: NotAssessed,
): (keyof TriageInputs)[] {
  return answeredKeys(inputs, notAssessed).filter((key) =>
    triage(clearAnswer(inputs, key), protocol, notAssessed).missingInputs.includes(key),
  )
}
