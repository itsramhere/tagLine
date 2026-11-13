import { describe, expect, it } from 'vitest'
import { triageStart } from './start.ts'
import { EMPTY_INPUTS, type TriageInputs } from './types.ts'

const inputs = (overrides: Partial<TriageInputs> = {}): TriageInputs => ({
  ...EMPTY_INPUTS,
  ...overrides,
})

/** An adult who clears every RED criterion. */
const yellowAdult: Partial<TriageInputs> = {
  canWalk: false,
  breathing: true,
  respRate: 20,
  radialPulse: true,
  capRefillSec: 1,
  followsCommands: true,
}

describe('START step 1 — walking', () => {
  it('tags a walking patient GREEN without asking anything else', () => {
    const result = triageStart(inputs({ canWalk: true }))
    expect(result.category).toBe('GREEN')
    expect(result.missingInputs).toEqual([])
    expect(result.reasonPath).toEqual(['Can walk → GREEN'])
  })

  it('asks whether the patient can walk when unknown', () => {
    const result = triageStart(inputs())
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['canWalk'])
  })
})

describe('START step 2 — breathing', () => {
  it('asks for the breathing assessment when unknown', () => {
    const result = triageStart(inputs({ canWalk: false }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['breathing'])
    expect(result.reasonPath).toEqual(['Not walking'])
  })

  it('asks for the airway result when the patient is not breathing', () => {
    const result = triageStart(inputs({ canWalk: false, breathing: false }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['breathingAfterAirway'])
    expect(result.reasonPath).toEqual(['Not walking', 'Not breathing'])
  })

  it('tags BLACK when the airway manoeuvre does not restore breathing', () => {
    const result = triageStart(
      inputs({ canWalk: false, breathing: false, breathingAfterAirway: false }),
    )
    expect(result.category).toBe('BLACK')
    expect(result.missingInputs).toEqual([])
    expect(result.reasonPath.at(-1)).toContain('BLACK')
  })

  it('tags RED when the airway manoeuvre restores breathing', () => {
    const result = triageStart(
      inputs({ canWalk: false, breathing: false, breathingAfterAirway: true }),
    )
    expect(result.category).toBe('RED')
    expect(result.missingInputs).toEqual([])
    expect(result.reasonPath.at(-1)).toContain('RED')
  })
})

describe('START step 3 — respiratory rate', () => {
  it('asks for the respiratory rate when unknown', () => {
    const result = triageStart(inputs({ canWalk: false, breathing: true }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['respRate'])
  })

  it('tags RED above 30 breaths per minute', () => {
    const result = triageStart(inputs({ ...yellowAdult, respRate: 31 }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('RR 31 > 30 → RED')
  })

  it('does not tag RED at exactly 30', () => {
    const result = triageStart(inputs({ ...yellowAdult, respRate: 30 }))
    expect(result.category).toBe('YELLOW')
    expect(result.reasonPath).toContain('RR 30 ≤ 30')
  })
})

describe('START step 4 — perfusion', () => {
  it('asks for the radial pulse when unknown', () => {
    const result = triageStart(inputs({ ...yellowAdult, radialPulse: null }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['radialPulse'])
  })

  it('tags RED with no radial pulse', () => {
    const result = triageStart(inputs({ ...yellowAdult, radialPulse: false }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('No radial pulse → RED')
  })

  it('asks for capillary refill when unknown', () => {
    const result = triageStart(inputs({ ...yellowAdult, capRefillSec: null }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['capRefillSec'])
  })

  it('tags RED when capillary refill exceeds 2 seconds', () => {
    const result = triageStart(inputs({ ...yellowAdult, capRefillSec: 3 }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('Cap refill 3s > 2s → RED')
  })

  it('does not tag RED at exactly 2 seconds', () => {
    const result = triageStart(inputs({ ...yellowAdult, capRefillSec: 2 }))
    expect(result.category).toBe('YELLOW')
  })
})

describe('START step 5 — mental status', () => {
  it('asks whether the patient follows commands when unknown', () => {
    const result = triageStart(inputs({ ...yellowAdult, followsCommands: null }))
    expect(result.category).toBeNull()
    expect(result.missingInputs).toEqual(['followsCommands'])
  })

  it('tags RED when the patient does not follow commands', () => {
    const result = triageStart(inputs({ ...yellowAdult, followsCommands: false }))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toBe('Does not follow commands → RED')
  })
})

describe('START step 6 — default', () => {
  it('tags YELLOW when every RED criterion is absent', () => {
    const result = triageStart(inputs(yellowAdult))
    expect(result.category).toBe('YELLOW')
    expect(result.missingInputs).toEqual([])
    expect(result.reasonPath.at(-1)).toBe('All RED criteria absent → YELLOW')
  })

  it('builds a full audit trail in protocol order', () => {
    const result = triageStart(inputs(yellowAdult))
    expect(result.reasonPath).toEqual([
      'Not walking',
      'Breathing',
      'RR 20 ≤ 30',
      'Radial pulse present',
      'Cap refill 1s ≤ 2s',
      'Follows commands',
      'All RED criteria absent → YELLOW',
    ])
  })
})
