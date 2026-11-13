import { describe, expect, it } from 'vitest'
import { EMPTY_INPUTS, type TriageInputs } from '../../triage/types.ts'
import { ageGroupFor, mergeInputs, nextTagNumber } from './tagHelpers.ts'

const inputs = (overrides: Partial<TriageInputs> = {}): TriageInputs => ({
  ...EMPTY_INPUTS,
  ...overrides,
})

describe('mergeInputs', () => {
  it('fills fields the medic has not answered', () => {
    const merged = mergeInputs(
      inputs({ canWalk: false }),
      inputs({ canWalk: true, respRate: 34, breathing: true }),
    )
    expect(merged.canWalk).toBe(false)
    expect(merged.breathing).toBe(true)
    expect(merged.respRate).toBe(34)
  })

  it('never overwrites a human answer with an AI guess', () => {
    const merged = mergeInputs(
      inputs({ canWalk: false, radialPulse: false, capRefillSec: 0 }),
      inputs({ canWalk: true, radialPulse: true, capRefillSec: 4 }),
    )
    expect(merged.canWalk).toBe(false)
    expect(merged.radialPulse).toBe(false)
    expect(merged.capRefillSec).toBe(0)
  })

  it('keeps nulls when neither side has an answer', () => {
    const merged = mergeInputs(inputs(), inputs())
    expect(Object.values(merged).every((value) => value === null)).toBe(true)
  })
})

describe('ageGroupFor', () => {
  it('is unknown without an age', () => {
    expect(ageGroupFor(null)).toBe('unknown')
  })

  it('is a child below the cutoff', () => {
    expect(ageGroupFor(7)).toBe('child')
  })

  it('is an adult at the cutoff', () => {
    expect(ageGroupFor(8)).toBe('adult')
  })
})

describe('nextTagNumber', () => {
  it('starts at 001 for a fresh medic', () => {
    expect(nextTagNumber('M2')).toBe('M2-001')
  })
})
