import { describe, expect, it } from 'vitest'
import {
  EXTRACTION_SCHEMA,
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionPrompt,
  parseExtraction,
} from './extractInputs.ts'

const full = {
  canWalk: false,
  breathing: false,
  breathingAfterAirway: true,
  respRate: 34,
  radialPulse: null,
  capRefillSec: null,
  followsCommands: null,
  ageYears: null,
  pulse: null,
  avpu: null,
  breathingAfterRescueBreaths: null,
  injuries: [],
  ageGroup: 'adult',
  aiCategory: 'RED',
}

describe('buildExtractionPrompt', () => {
  it('wraps the note in a single user turn', () => {
    expect(buildExtractionPrompt('  adult, RR 34  ')).toBe('Medic note:\n"adult, RR 34"')
  })

  it('keeps an empty note empty rather than inventing text', () => {
    expect(buildExtractionPrompt('   ')).toBe('Medic note:\n""')
  })
})

describe('EXTRACTION_SCHEMA', () => {
  it('requires every field so the model must commit to null', () => {
    expect(EXTRACTION_SCHEMA.required).toHaveLength(14)
    expect(Object.keys(EXTRACTION_SCHEMA.properties).sort()).toEqual(
      [...EXTRACTION_SCHEMA.required].sort(),
    )
  })

  it('forbids extra properties', () => {
    expect(EXTRACTION_SCHEMA.additionalProperties).toBe(false)
  })

  it('constrains the category and AVPU enums', () => {
    expect(EXTRACTION_SCHEMA.properties.aiCategory.anyOf[0].enum).toEqual([
      'RED',
      'YELLOW',
      'GREEN',
      'BLACK',
    ])
    expect(EXTRACTION_SCHEMA.properties.avpu.anyOf[0].enum).toEqual(['A', 'V', 'P', 'U'])
  })
})

describe('EXTRACTION_SYSTEM_PROMPT', () => {
  it('tells the model to abstain rather than guess', () => {
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('Use null for anything the note does not state')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('Never guess')
  })

  it('states that the AI category is only a cross-check', () => {
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('never the patient')
  })

  it('carries few-shot examples', () => {
    expect(EXTRACTION_SYSTEM_PROMPT.match(/^Note: /gm)).toHaveLength(2)
  })
})

describe('parseExtraction', () => {
  it('parses a complete, schema-valid object', () => {
    const result = parseExtraction(JSON.stringify(full))
    expect(result.inputs.canWalk).toBe(false)
    expect(result.inputs.breathingAfterAirway).toBe(true)
    expect(result.inputs.respRate).toBe(34)
    expect(result.inputs.radialPulse).toBeNull()
    expect(result.ageGroup).toBe('adult')
    expect(result.aiCategory).toBe('RED')
    expect(result.injuries).toEqual([])
  })

  it('throws on non-JSON so the router can downgrade to rules', () => {
    expect(() => parseExtraction('Sure! Here is the JSON:')).toThrow(/did not return JSON/)
  })

  it('throws on a JSON array', () => {
    expect(() => parseExtraction('[]')).toThrow(/non-object/)
  })

  it('throws on JSON null', () => {
    expect(() => parseExtraction('null')).toThrow(/non-object/)
  })

  it('turns wrong-typed values into null instead of trusting them', () => {
    const result = parseExtraction(
      JSON.stringify({
        ...full,
        canWalk: 'yes',
        respRate: '34',
        capRefillSec: Number.NaN,
        avpu: 'Z',
        aiCategory: 'PURPLE',
      }),
    )
    expect(result.inputs.canWalk).toBeNull()
    expect(result.inputs.respRate).toBeNull()
    expect(result.inputs.capRefillSec).toBeNull()
    expect(result.inputs.avpu).toBeNull()
    expect(result.aiCategory).toBeNull()
  })

  it('accepts a valid AVPU value', () => {
    expect(parseExtraction(JSON.stringify({ ...full, avpu: 'P' })).inputs.avpu).toBe('P')
  })

  it('derives the age group from a stated age, overriding the model', () => {
    expect(parseExtraction(JSON.stringify({ ...full, ageYears: 5, ageGroup: 'adult' })).ageGroup).toBe(
      'child',
    )
    expect(parseExtraction(JSON.stringify({ ...full, ageYears: 8, ageGroup: 'child' })).ageGroup).toBe(
      'adult',
    )
  })

  it('falls back to the claimed age group when no age is given', () => {
    expect(parseExtraction(JSON.stringify({ ...full, ageGroup: 'child' })).ageGroup).toBe('child')
    expect(parseExtraction(JSON.stringify({ ...full, ageGroup: 'nonsense' })).ageGroup).toBe(
      'unknown',
    )
  })

  it('cleans, dedupes and caps the injury list', () => {
    const result = parseExtraction(
      JSON.stringify({
        ...full,
        injuries: ['  open femur fracture ', 'open femur fracture', '', 42, 'burn', 'a', 'b', 'c', 'd', 'e', 'f'],
      }),
    )
    expect(result.injuries).toEqual(['open femur fracture', 'burn', 'a', 'b', 'c', 'd', 'e', 'f'])
  })

  it('treats a missing injuries field as none', () => {
    const { injuries: _injuries, ...withoutInjuries } = full
    expect(parseExtraction(JSON.stringify(withoutInjuries)).injuries).toEqual([])
  })

  it('fills every input field even when the object is nearly empty', () => {
    const result = parseExtraction('{}')
    expect(Object.values(result.inputs).every((value) => value === null)).toBe(true)
    expect(result.ageGroup).toBe('unknown')
    expect(result.aiCategory).toBeNull()
  })
})
