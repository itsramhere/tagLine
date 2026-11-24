import { describe, expect, it } from 'vitest'
import { fromNotAssessed, NO_SKIPS, toNotAssessed } from './notAssessed.ts'
import { triageJumpStart } from './jumpstart.ts'
import { triageStart } from './start.ts'
import { triage } from './triage.ts'
import { EMPTY_INPUTS, type TriageInputs } from './types.ts'

const inputs = (overrides: Partial<TriageInputs> = {}): TriageInputs => ({
  ...EMPTY_INPUTS,
  ...overrides,
})
const skip = (...keys: (keyof TriageInputs)[]) => new Set(keys)

const breathingAdult = { canWalk: false, breathing: true }

describe('START with inputs the medic could not assess', () => {
  it('tags up to RED when breaths were not counted', () => {
    const result = triageStart(inputs(breathingAdult), skip('respRate'))
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toMatch(/Rate not counted → RED/)
  })

  it('continues on radial pulse when cap refill was not checked', () => {
    const result = triageStart(
      inputs({ ...breathingAdult, respRate: 20, radialPulse: true, followsCommands: true }),
      skip('capRefillSec'),
    )
    expect(result.category).toBe('YELLOW')
    expect(result.reasonPath).toContain('Cap refill not checked')
  })

  it('still tags RED on a missing radial pulse even if cap refill was skipped', () => {
    const result = triageStart(
      inputs({ ...breathingAdult, respRate: 20, radialPulse: false }),
      skip('capRefillSec'),
    )
    expect(result.category).toBe('RED')
  })

  it('continues on cap refill when radial pulse was not checked', () => {
    const result = triageStart(
      inputs({ ...breathingAdult, respRate: 20, capRefillSec: 3 }),
      skip('radialPulse'),
    )
    expect(result.category).toBe('RED')
    expect(result.reasonPath).toContain('Radial pulse not checked')
  })

  it('tags up when both perfusion checks were skipped', () => {
    const result = triageStart(
      inputs({ ...breathingAdult, respRate: 20 }),
      skip('radialPulse', 'capRefillSec'),
    )
    expect(result.category).toBe('RED')
    expect(result.reasonPath.at(-1)).toMatch(/Perfusion not assessed/)
  })

  it('tags up when following commands could not be assessed', () => {
    const result = triageStart(
      inputs({ ...breathingAdult, respRate: 20, radialPulse: true, capRefillSec: 1 }),
      skip('followsCommands'),
    )
    expect(result.category).toBe('RED')
  })

  it('never lets a skip override a walking patient', () => {
    expect(triageStart(inputs({ canWalk: true }), skip('respRate')).category).toBe('GREEN')
  })
})

describe('JumpSTART with inputs the medic could not assess', () => {
  const breathingChild = { canWalk: false, breathing: true, ageYears: 5 }

  it('tags up to RED when breaths were not counted', () => {
    expect(triageJumpStart(inputs(breathingChild), skip('respRate')).category).toBe('RED')
  })

  it('continues on pulse when cap refill was not checked', () => {
    const result = triageJumpStart(
      inputs({ ...breathingChild, respRate: 30, pulse: true, avpu: 'A' }),
      skip('capRefillSec'),
    )
    expect(result.category).toBe('YELLOW')
  })

  it('tags up when both circulation checks were skipped', () => {
    const result = triageJumpStart(
      inputs({ ...breathingChild, respRate: 30 }),
      skip('pulse', 'capRefillSec'),
    )
    expect(result.category).toBe('RED')
  })

  it('tags up when mental status could not be assessed', () => {
    const result = triageJumpStart(
      inputs({ ...breathingChild, respRate: 30, pulse: true, capRefillSec: 1 }),
      skip('avpu'),
    )
    expect(result.category).toBe('RED')
  })
})

describe('not-assessed serialization', () => {
  it('round-trips a skip set through the persisted array form', () => {
    const skipped = toNotAssessed(['respRate', 'radialPulse'] as const)
    expect(fromNotAssessed(skipped)).toEqual(['respRate', 'radialPulse'])
  })

  it('treats a missing field as no skips', () => {
    expect(toNotAssessed(undefined)).toEqual(NO_SKIPS)
  })
})

describe('protocol choice when age is not known', () => {
  it('falls back to adult START and says so', () => {
    const result = triage(inputs({ canWalk: true }), 'JUMPSTART_AUTO', skip('ageYears'))
    expect(result.category).toBe('GREEN')
    expect(result.reasonPath[0]).toBe('Age not known → adult START')
  })

  it('still asks for age when it was not skipped', () => {
    expect(triage(inputs(), 'JUMPSTART_AUTO').missingInputs).toEqual(['ageYears'])
  })
})
