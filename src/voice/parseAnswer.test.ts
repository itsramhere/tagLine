import { describe, expect, it } from 'vitest'
import { describeAnswer, parseAnswer, type ParseTarget } from './parseAnswer.ts'

const YESNO: ParseTarget = { kind: 'boolean', skippable: false }
const YESNO_SKIPPABLE: ParseTarget = { kind: 'boolean', skippable: true }
const RESP: ParseTarget = { kind: 'number', min: 0, max: 80, skippable: true }
const AGE: ParseTarget = { kind: 'number', min: 0, max: 120, skippable: true }
const AVPU: ParseTarget = { kind: 'avpu', skippable: true }

const value = (v: boolean | number | string) => ({ type: 'value', value: v })

describe('yes / no', () => {
  it.each(['yes', 'Yes.', 'yeah', 'yep', 'yup'])('hears %s as yes', (said) => {
    expect(parseAnswer(said, YESNO)).toEqual(value(true))
  })

  it.each(['no', 'nope', 'negative', 'No!'])('hears %s as no', (said) => {
    expect(parseAnswer(said, YESNO)).toEqual(value(false))
  })

  it('hears "no pulse" as no', () => {
    expect(parseAnswer('no pulse', YESNO)).toEqual(value(false))
  })

  it('hears "yes he can" as yes', () => {
    expect(parseAnswer('yes he can', YESNO)).toEqual(value(true))
  })

  it('returns null when both appear', () => {
    expect(parseAnswer('yes no', YESNO)).toBeNull()
    expect(parseAnswer('no wait yes', YESNO)).toBeNull()
  })

  it('returns null on anything that is not an answer', () => {
    expect(parseAnswer('', YESNO)).toBeNull()
    expect(parseAnswer('he is bleeding badly', YESNO)).toBeNull()
    expect(parseAnswer('not sure', YESNO)).toBeNull()
    expect(parseAnswer("I don't know", YESNO)).toBeNull()
    expect(parseAnswer('no idea', YESNO)).toBeNull()
  })

  it('does not match words that merely contain "no"', () => {
    expect(parseAnswer('I know', YESNO)).toBeNull()
  })
})

describe('numbers', () => {
  it('reads digits', () => {
    expect(parseAnswer('24', RESP)).toEqual(value(24))
    expect(parseAnswer('24 breaths per minute', RESP)).toEqual(value(24))
    expect(parseAnswer('2.5', { kind: 'number', skippable: true })).toEqual(value(2.5))
  })

  it('reads number words', () => {
    expect(parseAnswer('twenty-four', RESP)).toEqual(value(24))
    expect(parseAnswer('twenty four', RESP)).toEqual(value(24))
    expect(parseAnswer('thirty', RESP)).toEqual(value(30))
    expect(parseAnswer('seventeen', RESP)).toEqual(value(17))
    expect(parseAnswer('zero', RESP)).toEqual(value(0))
    expect(parseAnswer('one hundred twenty', AGE)).toEqual(value(120))
    expect(parseAnswer('a hundred', AGE)).toEqual(value(100))
  })

  it('allows a hedge in front', () => {
    expect(parseAnswer('about thirty', RESP)).toEqual(value(30))
    expect(parseAnswer('around 28 or so', RESP)).toEqual(value(28))
  })

  it('returns null when two different numbers are said', () => {
    expect(parseAnswer('between twenty and thirty', RESP)).toBeNull()
    expect(parseAnswer('20 30', RESP)).toBeNull()
    expect(parseAnswer('24-30', RESP)).toBeNull()
    expect(parseAnswer('five ten', RESP)).toBeNull()
  })

  it('accepts the same number said twice', () => {
    expect(parseAnswer('24, twenty four', RESP)).toEqual(value(24))
  })

  it('returns null outside the question range', () => {
    expect(parseAnswer('200', RESP)).toBeNull()
    expect(parseAnswer('one twenty', { kind: 'number', min: 0, max: 80, skippable: true })).toBeNull()
  })

  it('returns null for an age in months or weeks', () => {
    expect(parseAnswer('six months', AGE)).toBeNull()
    expect(parseAnswer('3 weeks old', AGE)).toBeNull()
  })

  it('returns null with no number in it', () => {
    expect(parseAnswer('fast', RESP)).toBeNull()
    expect(parseAnswer('yes', RESP)).toBeNull()
  })
})

describe('AVPU', () => {
  it.each([
    ['alert', 'A'],
    ['voice', 'V'],
    ['pain', 'P'],
    ['painful', 'P'],
    ['unresponsive', 'U'],
    ['he is alert', 'A'],
    ['responds to voice', 'V'],
    ['only responds to pain', 'P'],
  ])('hears "%s" as %s', (said, avpu) => {
    expect(parseAnswer(said, AVPU)).toEqual(value(avpu))
  })

  it('returns null when two levels are named', () => {
    expect(parseAnswer('alert and responds to voice', AVPU)).toBeNull()
  })

  it('returns null when negated', () => {
    expect(parseAnswer('not alert', AVPU)).toBeNull()
    expect(parseAnswer('no response to voice', AVPU)).toBeNull()
  })

  it('does not take single letters or yes/no', () => {
    expect(parseAnswer('a', AVPU)).toBeNull()
    expect(parseAnswer('yes', AVPU)).toBeNull()
  })
})

describe("can't assess / skip", () => {
  it.each(["can't assess", 'cannot assess', 'skip', 'Skip it', "Can't assess this"])(
    'skips on "%s" when the question allows it',
    (said) => {
      expect(parseAnswer(said, RESP)).toEqual({ type: 'skip' })
      expect(parseAnswer(said, YESNO_SKIPPABLE)).toEqual({ type: 'skip' })
    },
  )

  it('never skips a question that cannot be skipped', () => {
    expect(parseAnswer("can't assess", YESNO)).toBeNull()
    expect(parseAnswer('skip', YESNO)).toBeNull()
  })

  it('returns null when a skip comes with an answer', () => {
    expect(parseAnswer("yes can't assess", YESNO_SKIPPABLE)).toBeNull()
    expect(parseAnswer('skip 24', RESP)).toBeNull()
  })
})

describe('describeAnswer', () => {
  const labels = { A: 'Alert', V: 'Voice', P: 'Pain', U: 'Unresponsive' } as const

  it('describes each kind', () => {
    expect(describeAnswer({ type: 'value', value: true }, labels)).toBe('Yes')
    expect(describeAnswer({ type: 'value', value: false }, labels)).toBe('No')
    expect(describeAnswer({ type: 'value', value: 24 }, labels)).toBe('24')
    expect(describeAnswer({ type: 'value', value: 'P' }, labels)).toBe('Pain')
    expect(describeAnswer({ type: 'skip' }, labels)).toBe("Can't assess")
  })
})
