import { describe, expect, it } from 'vitest'
import { NO_SKIPS } from '../../triage/notAssessed.ts'
import { triage } from '../../triage/triage.ts'
import { EMPTY_INPUTS, type TriageInputs, type TriageResult } from '../../triage/types.ts'
import { answeredKeys, clearAnswer, editableKeys, questionKey, unskip } from './skipAnswers.ts'

/** An adult who is not walking but is breathing: the rate is the next check. */
const adult: TriageInputs = {
  ...EMPTY_INPUTS,
  canWalk: false,
  breathing: true,
  ageYears: 40,
}

function result(missingInputs: (keyof TriageInputs)[]): TriageResult {
  return { category: null, reasonPath: [], missingInputs }
}

describe('unskip', () => {
  it('removes only the chosen key and leaves the set untouched', () => {
    const before = new Set<keyof TriageInputs>(['respRate', 'followsCommands'])
    const after = unskip(before, 'respRate')
    expect([...after]).toEqual(['followsCommands'])
    expect([...before]).toEqual(['respRate', 'followsCommands'])
  })

  it('returns the same set when the key was not skipped', () => {
    expect(unskip(NO_SKIPS, 'respRate')).toBe(NO_SKIPS)
  })
})

describe('questionKey', () => {
  it('prefers the key the medic asked to assess', () => {
    expect(questionKey(result(['radialPulse', 'respRate']), 'respRate')).toBe('respRate')
  })

  it('falls back to the first missing input', () => {
    expect(questionKey(result(['radialPulse']), 'respRate')).toBe('radialPulse')
  })

  it('returns undefined when nothing is missing', () => {
    expect(questionKey(result([]), null)).toBeUndefined()
  })
})

describe('taking back a skipped respiratory rate', () => {
  const skipped = new Set<keyof TriageInputs>(['respRate'])

  it('tags up while the rate is skipped', () => {
    const taggedUp = triage(adult, 'START', skipped)
    expect(taggedUp.category).toBe('RED')
    expect(taggedUp.reasonPath.join(' ')).toContain('Rate not counted')
  })

  it('asks for the rate again once the skip is removed', () => {
    const reopened = triage(adult, 'START', unskip(skipped, 'respRate'))
    expect(reopened.category).toBeNull()
    expect(reopened.missingInputs).toEqual(['respRate'])
  })

  it('recomputes from the entered rate, not the skip', () => {
    const answered = triage(
      { ...adult, respRate: 20, radialPulse: true, capRefillSec: 1, followsCommands: true },
      'START',
      unskip(skipped, 'respRate'),
    )
    expect(answered.category).toBe('YELLOW')
    expect(answered.reasonPath.join(' ')).toContain('RR 20 ≤ 30')
    expect(answered.reasonPath.join(' ')).not.toContain('Rate not counted')
  })
})

describe('answeredKeys', () => {
  it('lists answered inputs in question order and leaves out skipped ones', () => {
    const inputs: TriageInputs = {
      ...EMPTY_INPUTS,
      ageYears: 40,
      canWalk: false,
      breathing: true,
      respRate: 20,
    }
    expect(answeredKeys(inputs, new Set<keyof TriageInputs>(['respRate']))).toEqual([
      'canWalk',
      'breathing',
      'ageYears',
    ])
  })

  it('is empty when nothing has been answered', () => {
    expect(answeredKeys(EMPTY_INPUTS, NO_SKIPS)).toEqual([])
  })
})

describe('clearAnswer', () => {
  it('clears only the chosen answer and leaves the rest', () => {
    const before: TriageInputs = { ...EMPTY_INPUTS, canWalk: false, breathing: true }
    const after = clearAnswer(before, 'canWalk')
    expect(after.canWalk).toBeNull()
    expect(after.breathing).toBe(true)
    expect(before.canWalk).toBe(false)
  })

  it('returns the same inputs when the answer is already empty', () => {
    expect(clearAnswer(EMPTY_INPUTS, 'canWalk')).toBe(EMPTY_INPUTS)
  })
})

describe('editableKeys', () => {
  it('offers Edit only for answers the protocol still depends on', () => {
    const inputs: TriageInputs = {
      ...EMPTY_INPUTS,
      ageYears: 40,
      canWalk: false,
      breathing: true,
    }
    expect(editableKeys(inputs, 'START', NO_SKIPS)).toEqual(['canWalk', 'breathing'])
  })

  it('does not offer to edit a breath count on a patient who can walk', () => {
    const walking: TriageInputs = {
      ...EMPTY_INPUTS,
      canWalk: true,
      respRate: 20,
      ageYears: 40,
    }
    expect(editableKeys(walking, 'START', NO_SKIPS)).toEqual(['canWalk'])
    expect(editableKeys(walking, 'START', NO_SKIPS)).not.toContain('respRate')
  })
})

describe('changing the walking answer', () => {
  it('asks walking again, then tags Minor when the answer is Yes', () => {
    const answered: TriageInputs = {
      ...EMPTY_INPUTS,
      ageYears: 40,
      canWalk: false,
      breathing: true,
    }
    const cleared = clearAnswer(answered, 'canWalk')

    const reopened = triage(cleared, 'START')
    expect(reopened.category).toBeNull()
    expect(questionKey(reopened, 'canWalk')).toBe('canWalk')

    const walked = triage({ ...cleared, canWalk: true }, 'START')
    expect(walked.category).toBe('GREEN')
  })
})
