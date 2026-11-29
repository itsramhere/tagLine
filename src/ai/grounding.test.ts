import { describe, expect, it, vi } from 'vitest'
import { FIXTURE_NOTES } from './fixtures.ts'
import { groundExtraction } from './grounding.ts'
import type { ExtractionResult } from './extractInputs.ts'
import { EMPTY_INPUTS, type TriageInputs } from '../triage/types.ts'

// This suite uses only the development labels; never load held-out data here.
vi.mock('./__fixtures__/notes-heldout.json', () => ({ default: [] }))

function extraction(inputs: Partial<TriageInputs> = {}): ExtractionResult {
  return {
    inputs: { ...EMPTY_INPUTS, ...inputs },
    injuries: [],
    ageGroup: 'unknown',
    aiCategory: null,
  }
}

describe('groundExtraction', () => {
  describe('development-set guard', () => {
    for (const fixture of FIXTURE_NOTES) {
      it(`keeps every label and fills only labelled values: ${fixture.id}`, () => {
        const labelled = groundExtraction(fixture.note, extraction(fixture.inputs))
        expect(labelled.report.dropped).toEqual([])
        expect(labelled.result.inputs).toEqual(fixture.inputs)

        const blank = groundExtraction(fixture.note, extraction())
        for (const field of blank.report.filled) {
          expect(blank.result.inputs[field], field).toBe(fixture.inputs[field])
        }
      })
    }
  })

  it.each([
    ['Patient has a leg injury.', { respRate: 30 }, 'respRate'],
    ['Breathing normally, central pulse present.', { radialPulse: true }, 'radialPulse'],
    ['Cap refill 2.', { capRefillSec: 3 }, 'capRefillSec'],
  ] as const)('drops unsupported observations: %s', (note, inputs, field) => {
    const grounded = groundExtraction(note, extraction(inputs))
    expect(grounded.result.inputs[field]).toBeNull()
    expect(grounded.report.dropped).toEqual([field])
    // Dropping a wrong value must not replace it with a different value from the note.
    expect(grounded.report.filled).toEqual([])
  })

  it('requires a trigger for every boolean and AVPU field', () => {
    const inputs: TriageInputs = {
      ...EMPTY_INPUTS,
      canWalk: false,
      breathing: true,
      breathingAfterAirway: false,
      radialPulse: true,
      followsCommands: false,
      pulse: true,
      avpu: 'A',
      breathingAfterRescueBreaths: true,
    }
    const grounded = groundExtraction('Laceration on the leg.', extraction(inputs))
    expect(grounded.result.inputs).toEqual(EMPTY_INPUTS)
    expect(grounded.report.dropped).toHaveLength(8)
  })

  it('uses word boundaries and ignores case', () => {
    expect(
      groundExtraction(
        'Sidewalk; painkiller; impulsive.',
        extraction({ canWalk: true, avpu: 'P', pulse: true }),
      ).report.dropped,
    ).toEqual(['canWalk', 'pulse', 'avpu'])
    expect(
      groundExtraction(
        'WALKING, RR 30, RADIAL PRESENT, ALERT.',
        extraction({ canWalk: true, breathing: true, radialPulse: true, avpu: 'A' }),
      ).report.dropped,
    ).toEqual([])
  })

  it.each([
    ['zero', 0],
    ['twelve', 12],
    ['thirty-four', 34],
    ['thirty four', 34],
    ['ninety-nine', 99],
    ['one hundred', 100],
    ['one hundred and twelve', 112],
    ['one hundred ninety-nine', 199],
    ['34', 34],
    ['2.5', 2.5],
    ['34/min', 34],
  ] as const)('reads a complete written number: %s', (text, value) => {
    expect(groundExtraction(text, extraction({ respRate: value })).report.dropped).toEqual([])
  })

  it.each(['thirty-four', '2.5', 'two hundred', 'one thousand'])(
    'does not read a smaller number out of %s',
    (text) => {
      expect(
        groundExtraction(text, extraction({ respRate: 2, ageYears: 4 })).result.inputs,
      ).toEqual(EMPTY_INPUTS)
    },
  )

  it('keeps and fills thirty in breathing about thirty a minute', () => {
    const note = 'breathing about thirty a minute'
    expect(groundExtraction(note, extraction({ respRate: 30 })).report.dropped).toEqual([])
    const grounded = groundExtraction(note, extraction())
    expect(grounded.result.inputs.respRate).toBe(30)
    expect(grounded.report.filled).toEqual(['respRate'])
  })

  const ratePatterns = [
    'RR #',
    'resp rate #',
    'respirations #',
    'respiratory rate of #',
    'breathing # a minute',
    'breathing at # per min',
    'breathing about # a min',
    'breathing around # per minute',
    '# breaths',
    '#/min',
  ]
  it.each(
    ratePatterns.flatMap((pattern) =>
      ['34', 'thirty-four', 'thirty four'].map((number) => pattern.replace('#', number)),
    ),
  )('fills a stated respiratory rate: %s', (note) => {
    const grounded = groundExtraction(note, extraction())
    expect(grounded.result.inputs.respRate).toBe(34)
    expect(grounded.report.filled).toEqual(['respRate'])
  })

  const refillPatterns = [
    'cap refill #',
    'capillary refill of # s',
    'cap refill is # sec',
    'cap refill at # seconds',
    'CRT #',
  ]
  it.each(
    refillPatterns.flatMap((pattern) =>
      ['3', 'three', '2.5'].map(
        (number) => [pattern.replace('#', number), number === '2.5' ? 2.5 : 3] as const,
      ),
    ),
  )('fills stated capillary refill: %s', (note, value) => {
    const grounded = groundExtraction(note, extraction())
    expect(grounded.result.inputs.capRefillSec).toBe(value)
    expect(grounded.report.filled).toEqual(['capRefillSec'])
  })

  const agePatterns = [
    '# y/o',
    '#yo',
    '# years old',
    '#-year-old',
    'aged #',
    'age #',
    ...[
      'man',
      'woman',
      'male',
      'female',
      'boy',
      'girl',
      'guy',
      'lady',
      'kid',
      'child',
      'toddler',
      'baby',
    ].flatMap((person) => [
      `${person} #`,
      `${person}, about #`,
      `${person} around #`,
      `${person} approx #`,
      `${person}, approx. #`,
    ]),
  ]
  it.each(
    agePatterns.flatMap((pattern) => ['5', 'five'].map((number) => pattern.replace('#', number))),
  )('fills a stated age: %s', (note) => {
    const grounded = groundExtraction(note, extraction())
    expect(grounded.result.inputs.ageYears).toBe(5)
    expect(grounded.result.ageGroup).toBe('child')
    expect(grounded.report.filled).toEqual(['ageYears'])
  })

  it.each([
    ['no radial', false],
    ['no radial pulse', false],
    ['radial absent', false],
    ['radial pulse absent', false],
    ['radial not palpable', false],
    ['radial pulse not palpable', false],
    ...['present', 'palpable', 'strong', 'good'].flatMap((word) => [
      [`radial ${word}`, true],
      [`radial pulse ${word}`, true],
    ]),
  ] as [string, boolean][])('fills only explicit radial findings: %s', (note, expected) => {
    const grounded = groundExtraction(note, extraction())
    expect(grounded.result.inputs.radialPulse).toBe(expected)
    expect(grounded.report.filled).toEqual(['radialPulse'])
  })

  it.each([
    'seat 14, 2 kids with her, arrived 10:30',
    'refill 3',
    'radial pulse there',
    'strong radial pulse',
    'not radial pulse present',
    'no palpable radial pulse',
    'RR 20; RR 30',
    'RR twenty; respirations thirty',
    'RR 34; RR 34',
    'cap refill 2 then CRT 3',
    'age 5, aged 6',
    'radial absent, radial present',
    'RR 20-30',
    'RR twenty to thirty',
    'RR 10:30',
    'cap refill under 2',
    'under thirty breaths',
    'girl 5 months old',
    'gave 5 breaths',
  ])('leaves ambiguous or unrelated blanks unfilled: %s', (note) => {
    const grounded = groundExtraction(note, extraction())
    expect(grounded.result.inputs).toEqual(EMPTY_INPUTS)
    expect(grounded.report.filled).toEqual([])
  })

  it.each(['under', 'less than', '<', 'within'])('keeps refill 1 for cap refill %s 2', (bound) => {
    expect(
      groundExtraction(`cap refill ${bound} 2`, extraction({ capRefillSec: 1 })).report.dropped,
    ).toEqual([])
    expect(
      groundExtraction(`CRT ${bound} two`, extraction({ capRefillSec: 3 })).report.dropped,
    ).toEqual(['capRefillSec'])
  })

  it('does not use a bound from another observation for refill', () => {
    expect(
      groundExtraction('cap refill checked; age under 8', extraction({ capRefillSec: 1 })).report
        .dropped,
    ).toEqual(['capRefillSec'])
  })

  it('recomputes age group only when age changes', () => {
    expect(
      groundExtraction('A patient.', { ...extraction({ ageYears: 5 }), ageGroup: 'child' }).result
        .ageGroup,
    ).toBe('unknown')
    expect(groundExtraction('age 8', extraction()).result.ageGroup).toBe('adult')
    expect(
      groundExtraction('Adult patient.', { ...extraction(), ageGroup: 'adult' }).result.ageGroup,
    ).toBe('adult')
  })

  it('preserves supported non-null values, injuries, and AI category without mutating its argument', () => {
    const original: ExtractionResult = {
      ...extraction({ respRate: 30, radialPulse: false }),
      injuries: ['fracture'],
      aiCategory: 'RED',
    }
    const snapshot = structuredClone(original)
    const grounded = groundExtraction('RR 30; radial present; age 5', original)
    expect(original).toEqual(snapshot)
    expect(grounded.result.inputs.respRate).toBe(30)
    expect(grounded.result.inputs.radialPulse).toBe(false)
    expect(grounded.result.injuries).toEqual(['fracture'])
    expect(grounded.result.aiCategory).toBe('RED')
    expect(grounded.report.filled).toEqual(['ageYears'])
  })
})
