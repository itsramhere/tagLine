import { describe, expect, it } from 'vitest'
import { CHILD_AGE_CUTOFF_YEARS, triage } from './triage.ts'
import { EMPTY_INPUTS, isDecided, type TriageInputs } from './types.ts'

const inputs = (overrides: Partial<TriageInputs> = {}): TriageInputs => ({
  ...EMPTY_INPUTS,
  ...overrides,
})

/**
 * Distinguishing fixture: JumpSTART decides YELLOW from AVPU alone, while START
 * would still need `followsCommands`. So the category proves which ran.
 */
const distinguishing: Partial<TriageInputs> = {
  canWalk: false,
  breathing: true,
  respRate: 20,
  pulse: true,
  radialPulse: true,
  capRefillSec: 1,
  avpu: 'A',
  followsCommands: null,
}

describe('protocol selection', () => {
  it('uses JumpSTART below the age cutoff', () => {
    const result = triage(inputs({ ...distinguishing, ageYears: 7 }), 'JUMPSTART_AUTO')
    expect(result.category).toBe('YELLOW')
    expect(result.missingInputs).toEqual([])
  })

  it('uses START at the age cutoff', () => {
    const result = triage(inputs({ ...distinguishing, ageYears: 8 }), 'JUMPSTART_AUTO')
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['followsCommands'])
  })

  it('uses START well above the cutoff', () => {
    const result = triage(inputs({ ...distinguishing, ageYears: 41 }), 'JUMPSTART_AUTO')
    expect(result.missingInputs).toEqual(['followsCommands'])
  })

  it('asks for the age when the protocol is automatic and age is unknown', () => {
    const result = triage(inputs(distinguishing), 'JUMPSTART_AUTO')
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['ageYears'])
    expect(result.reasonPath).toEqual(['Age unknown — cannot choose START vs JumpSTART'])
  })

  it('ignores age entirely when the protocol is forced to START', () => {
    const result = triage(inputs({ ...distinguishing, ageYears: 5 }), 'START')
    expect(result.missingInputs).toEqual(['followsCommands'])
  })

  it('applies the JumpSTART apnoea rule to a child under JUMPSTART_AUTO', () => {
    const result = triage(
      inputs({
        ageYears: 5,
        canWalk: false,
        breathing: false,
        breathingAfterAirway: false,
        pulse: true,
        breathingAfterRescueBreaths: true,
      }),
      'JUMPSTART_AUTO',
    )
    expect(result.category).toBe('RED')
  })

  it('applies the START apnoea rule to an adult under JUMPSTART_AUTO', () => {
    const result = triage(
      inputs({ ageYears: 30, canWalk: false, breathing: false, breathingAfterAirway: false }),
      'JUMPSTART_AUTO',
    )
    expect(result.category).toBe('BLACK')
  })

  it('exposes the documented cutoff', () => {
    expect(CHILD_AGE_CUTOFF_YEARS).toBe(8)
  })
})

describe('isDecided', () => {
  it('narrows a decided result', () => {
    const result = triage(inputs({ canWalk: true }), 'START')
    expect(isDecided(result)).toBe(true)
    if (isDecided(result)) {
      expect(result.category).toBe('GREEN')
    }
  })

  it('rejects an undecided result', () => {
    const result = triage(inputs(), 'START')
    expect(isDecided(result)).toBe(false)
  })
})
