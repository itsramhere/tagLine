import { describe, expect, it } from 'vitest'
import { triageJumpStart } from './jumpstart.ts'
import { EMPTY_INPUTS, type TriageInputs } from './types.ts'

const inputs = (overrides: Partial<TriageInputs> = {}): TriageInputs => ({
  ...EMPTY_INPUTS,
  ...overrides,
})

/** A child who clears every RED criterion. */
const yellowChild: Partial<TriageInputs> = {
  canWalk: false,
  breathing: true,
  respRate: 25,
  pulse: true,
  capRefillSec: 1,
  avpu: 'A',
}

describe('JumpSTART step 1 — walking', () => {
  it('tags a walking child GREEN', () => {
    const result = triageJumpStart(inputs({ canWalk: true }))
    expect(result.category).toBe('GREEN')
    expect(result.reasonPath).toEqual(['Can walk → GREEN'])
  })

  it('asks whether the child can walk when unknown', () => {
    const result = triageJumpStart(inputs())
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['canWalk'])
  })
})

describe('JumpSTART step 2 — apnoea', () => {
  it('asks for the breathing assessment when unknown', () => {
    const result = triageJumpStart(inputs({ canWalk: false }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['breathing'])
  })

  it('asks for the airway result when the child is apneic', () => {
    const result = triageJumpStart(inputs({ canWalk: false, breathing: false }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['breathingAfterAirway'])
    expect(result.reasonPath).toEqual(['Not walking', 'Apneic'])
  })

  it('tags RED when breathing resumes after the airway is opened', () => {
    const result = triageJumpStart(
      inputs({ canWalk: false, breathing: false, breathingAfterAirway: true }),
    )
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('Breathes after airway opened → RED')
  })

  it('asks for a pulse when the child stays apneic', () => {
    const result = triageJumpStart(
      inputs({ canWalk: false, breathing: false, breathingAfterAirway: false }),
    )
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['pulse'])
  })

  it('tags BLACK when the apneic child has no pulse', () => {
    const result = triageJumpStart(
      inputs({ canWalk: false, breathing: false, breathingAfterAirway: false, pulse: false }),
    )
    expect(result.category).toBe('BLACK')
    expect(result.reasonPath.at(-1)).toBe('No palpable pulse → BLACK')
  })

  it('asks for the rescue-breath result when the apneic child has a pulse', () => {
    const result = triageJumpStart(
      inputs({ canWalk: false, breathing: false, breathingAfterAirway: false, pulse: true }),
    )
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['breathingAfterRescueBreaths'])
  })

  it('tags BLACK when 5 rescue breaths do not restore breathing', () => {
    const result = triageJumpStart(
      inputs({
        canWalk: false,
        breathing: false,
        breathingAfterAirway: false,
        pulse: true,
        breathingAfterRescueBreaths: false,
      }),
    )
    expect(result.category).toBe('BLACK')
    expect(result.reasonPath.at(-1)).toBe('Still apneic after 5 rescue breaths → BLACK')
  })

  it('tags RED when 5 rescue breaths restore breathing', () => {
    const result = triageJumpStart(
      inputs({
        canWalk: false,
        breathing: false,
        breathingAfterAirway: false,
        pulse: true,
        breathingAfterRescueBreaths: true,
      }),
    )
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('Breathes after 5 rescue breaths → RED')
  })
})

describe('JumpSTART step 3 — respiratory rate window', () => {
  it('asks for the respiratory rate when unknown', () => {
    const result = triageJumpStart(inputs({ canWalk: false, breathing: true }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['respRate'])
  })

  it('tags RED below 15', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, respRate: 14 }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toContain('outside 15–45')
  })

  it('tags RED above 45', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, respRate: 46 }))
    expect(result.category).toBe('RED')
  })

  it('accepts the lower bound of 15', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, respRate: 15 }))
    expect(result.category).toBe('YELLOW')
  })

  it('accepts the upper bound of 45', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, respRate: 45 }))
    expect(result.category).toBe('YELLOW')
  })
})

describe('JumpSTART step 4 — circulation', () => {
  it('asks for a pulse when unknown', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, pulse: null }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['pulse'])
  })

  it('tags RED with no palpable pulse', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, pulse: false }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('No palpable pulse → RED')
  })

  it('asks for capillary refill when unknown', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, capRefillSec: null }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['capRefillSec'])
  })

  it('tags RED when capillary refill exceeds 2 seconds', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, capRefillSec: 3 }))
    expect(result.category).toBe('RED')
  })

  it('does not tag RED at exactly 2 seconds', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, capRefillSec: 2 }))
    expect(result.category).toBe('YELLOW')
  })
})

describe('JumpSTART step 5 — AVPU', () => {
  it('asks for AVPU when unknown', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, avpu: null }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['avpu'])
  })

  it('tags RED for "P" (inappropriate response to pain)', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, avpu: 'P' }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('AVPU P → RED')
  })

  it('tags RED for "U" (unresponsive)', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, avpu: 'U' }))
    expect(result.category).toBe('RED')
  })

  it('tags YELLOW for "V" (responds to voice)', () => {
    const result = triageJumpStart(inputs({ ...yellowChild, avpu: 'V' }))
    expect(result.category).toBe('YELLOW')
  })
})

describe('JumpSTART step 6 — default', () => {
  it('tags YELLOW when every RED criterion is absent', () => {
    const result = triageJumpStart(inputs(yellowChild))
    expect(result.category).toBe('YELLOW')
    expect(result.missingInputs).toEqual([])
    expect(result.reasonPath.at(-1)).toBe('All RED criteria absent → YELLOW')
  })

  it('builds a full audit trail in protocol order', () => {
    const result = triageJumpStart(inputs(yellowChild))
    expect(result.reasonPath).toEqual([
      'Not walking',
      'Breathing',
      'RR 25 within 15–45',
      'Palpable pulse',
      'Cap refill 1s ≤ 2s',
      'AVPU A',
      'All RED criteria absent → YELLOW',
    ])
  })
})
