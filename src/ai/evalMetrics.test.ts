import { describe, expect, it } from 'vitest'
import {
  median,
  summarise,
  toMarkdown,
  type EvalOutcome,
  type FixtureNote,
} from './evalMetrics.ts'
import { FIXTURE_NOTES, FIXTURE_SETS, HELDOUT_NOTES } from './fixtures.ts'
import { triage } from '../triage/triage.ts'
import { EMPTY_INPUTS, type TriageInputs } from '../triage/types.ts'

describe('fixtures', () => {
  it('has about thirty notes with unique ids', () => {
    expect(FIXTURE_NOTES.length).toBeGreaterThanOrEqual(30)
    expect(new Set(FIXTURE_NOTES.map((f) => f.id)).size).toBe(FIXTURE_NOTES.length)
  })

  it('covers every category, adults and children, airway, missing info and messy dictation', () => {
    const categories = new Set(FIXTURE_NOTES.map((f) => f.expectedCategory))
    expect(categories).toEqual(new Set(['RED', 'YELLOW', 'GREEN', 'BLACK', null]))
    const tags = new Set(FIXTURE_NOTES.flatMap((f) => f.tags))
    for (const tag of ['adult', 'child', 'airway', 'missing', 'messy']) {
      expect(tags.has(tag)).toBe(true)
    }
  })

  describe.each(Object.entries(FIXTURE_SETS))('%s', (_setId, notes) => {
    it.each(notes.map((f) => [f.id, f] as const))(
      '%s: labelled inputs give the expected category',
      (_id, fixture) => {
        expect(triage(fixture.inputs, 'JUMPSTART_AUTO').category).toBe(fixture.expectedCategory)
      },
    )

    it('labels every input field explicitly', () => {
      for (const fixture of notes) {
        expect(Object.keys(fixture.inputs).sort()).toEqual(Object.keys(EMPTY_INPUTS).sort())
        expect(Object.values(fixture.inputs)).not.toContain(undefined)
      }
    })
  })

  it('has exactly twenty held-out notes, all tagged heldout', () => {
    expect(HELDOUT_NOTES).toHaveLength(20)
    for (const fixture of HELDOUT_NOTES) {
      expect(fixture.tags).toContain('heldout')
      expect(fixture.id).toMatch(/^ho-/)
    }
  })

  it('has unique ids across both sets', () => {
    const allNotes = [...FIXTURE_NOTES, ...HELDOUT_NOTES]
    expect(new Set(allNotes.map((f) => f.id)).size).toBe(allNotes.length)
  })

  it('covers every category and both adults and children in the held-out set', () => {
    expect(new Set(HELDOUT_NOTES.map((f) => f.expectedCategory))).toEqual(
      new Set(['RED', 'YELLOW', 'GREEN', 'BLACK', null]),
    )
    const tags = new Set(HELDOUT_NOTES.flatMap((f) => f.tags))
    expect(tags.has('adult')).toBe(true)
    expect(tags.has('child')).toBe(true)
    expect(HELDOUT_NOTES.filter((f) => f.inputs.ageYears !== null && f.inputs.ageYears < 8).length)
      .toBeGreaterThanOrEqual(5)
    expect(HELDOUT_NOTES.some((f) => f.inputs.ageYears !== null && f.inputs.ageYears >= 8)).toBe(true)
  })
})

const fixture = (id: string, inputs: Partial<TriageInputs>, expectedCategory: FixtureNote['expectedCategory']): FixtureNote => ({
  id,
  tags: [],
  note: '',
  inputs: { ...EMPTY_INPUTS, ...inputs },
  expectedCategory,
})

const ok = (
  id: string,
  inputs: Partial<TriageInputs>,
  extra: Partial<Extract<EvalOutcome, { ok: true }>> = {},
): EvalOutcome => ({
  id,
  ok: true,
  inputs: { ...EMPTY_INPUTS, ...inputs },
  aiCategory: null,
  route: 'ON_DEVICE',
  latencyMs: 100,
  ...extra,
})

describe('median', () => {
  it('handles odd, even and empty', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBeNull()
  })
})

describe('summarise', () => {
  const walking = fixture('a', { canWalk: true, ageYears: 30 }, 'GREEN')
  const red = fixture('b', { canWalk: false, breathing: true, respRate: 36, ageYears: 30 }, 'RED')

  it('scores a perfect run', () => {
    const summary = summarise(
      [walking, red],
      [ok('a', walking.inputs), ok('b', red.inputs)],
    )
    expect(summary.fieldsCorrect).toBe(summary.fieldsTotal)
    expect(summary.fieldsTotal).toBe(22)
    expect(summary.fabricated + summary.missed + summary.wrong).toBe(0)
    expect(summary.categoryAgree).toBe(2)
    expect(summary.reviewFlagged).toBe(0)
    expect(summary.reviewEligible).toBe(2)
  })

  it('splits errors into fabricated, missed and wrong', () => {
    const summary = summarise(
      [red],
      [
        ok('b', {
          canWalk: false,
          breathing: true,
          respRate: 20, // wrong
          ageYears: null, // missed
          pulse: true, // fabricated
        }),
      ],
    )
    expect(summary.wrong).toBe(1)
    expect(summary.missed).toBe(1)
    expect(summary.fabricated).toBe(1)
    expect(summary.fieldsCorrect).toBe(11 - 3)
  })

  it('counts a missing-info note as agreeing when both sides need more answers', () => {
    const missing = fixture('m', { canWalk: false, breathing: true }, null)
    const summary = summarise([missing], [ok('m', missing.inputs)])
    expect(summary.categoryAgree).toBe(1)
    expect(summary.reviewEligible).toBe(0)
  })

  it('counts a category disagreement', () => {
    const summary = summarise([red], [ok('b', { ...red.inputs, respRate: 20, radialPulse: true, capRefillSec: 1, followsCommands: true })])
    expect(summary.categoryAgree).toBe(0)
  })

  it('flags review when the AI reading differs from the rules', () => {
    const summary = summarise([walking], [ok('a', walking.inputs, { aiCategory: 'RED' })])
    expect(summary.reviewFlagged).toBe(1)
    expect(summary.reviewEligible).toBe(1)
  })

  it('does not flag when the AI abstains', () => {
    const summary = summarise([walking], [ok('a', walking.inputs, { aiCategory: null })])
    expect(summary.reviewFlagged).toBe(0)
  })

  it('leaves failed and missing outcomes out of the figures', () => {
    const summary = summarise(
      [walking, red],
      [{ id: 'a', ok: false, error: 'boom' }],
    )
    expect(summary.failed).toBe(2)
    expect(summary.fieldsTotal).toBe(0)
    expect(summary.categoryTotal).toBe(0)
  })

  it('takes the median latency per route', () => {
    const summary = summarise(
      [walking, red],
      [
        ok('a', walking.inputs, { route: 'CLOUD', latencyMs: 900 }),
        ok('b', red.inputs, { route: 'CLOUD', latencyMs: 700 }),
      ],
    )
    expect(summary.medianLatencyMs).toEqual({ CLOUD: 800 })
    expect(summary.routeCounts).toEqual({ CLOUD: 2 })
  })
})

describe('toMarkdown', () => {
  it('keeps the fixture set and note count in the run label', () => {
    const label = 'Prefer on-device (Gemini Nano), held-out 20'
    const summary = summarise(HELDOUT_NOTES, [])
    const row = toMarkdown([{ label, summary }]).split('\n')[2]
    expect(row).toContain(`| ${label} | 20 |`)
  })

  it('renders one row per run with dashes where there is no data', () => {
    const summary = summarise([], [])
    const markdown = toMarkdown([{ label: 'Cloud only', summary }])
    const lines = markdown.split('\n')
    expect(lines).toHaveLength(3)
    expect(lines[0]).toContain('Field accuracy')
    expect(lines[2]).toContain('Cloud only')
    expect(lines[2]).toContain('—')
  })

  it('formats percentages and latency', () => {
    const f = fixture('a', { canWalk: true, ageYears: 30 }, 'GREEN')
    const summary = summarise([f], [ok('a', f.inputs, { latencyMs: 250 })])
    const row = toMarkdown([{ label: 'On-device', summary }]).split('\n')[2]
    expect(row).toContain('100.0% (11/11)')
    expect(row).toContain('250 ms (n=1)')
  })
})

describe('under- and over-triage', () => {
  // Adult, not walking, breathing 34/min: RED by START.
  const red = fixture('red', { canWalk: false, breathing: true, respRate: 34, ageYears: 40 }, 'RED')
  // Adult walking: GREEN.
  const green = fixture('green', { canWalk: true, ageYears: 40 }, 'GREEN')

  it('counts a should-be-RED patient tagged lower as under-triage', () => {
    // The model missed the rate and said the patient walks: GREEN.
    const summary = summarise([red], [ok('red', { canWalk: true, ageYears: 40 })])
    expect(summary).toMatchObject({ triageDecided: 1, underTriage: 1, overTriage: 0 })
  })

  it('counts a should-be-GREEN patient tagged higher as over-triage', () => {
    const summary = summarise([green], [ok('green', red.inputs)])
    expect(summary).toMatchObject({ triageDecided: 1, underTriage: 0, overTriage: 1 })
  })

  it('counts RED tagged BLACK as under-triage', () => {
    const black = { canWalk: false, breathing: false, breathingAfterAirway: false, ageYears: 40 }
    const summary = summarise([red], [ok('red', black)])
    expect(summary.underTriage).toBe(1)
  })

  it('leaves out notes the rules cannot decide yet', () => {
    const summary = summarise([red], [ok('red', { canWalk: false, ageYears: 40 })])
    expect(summary).toMatchObject({ triageDecided: 0, underTriage: 0, overTriage: 0 })
  })

  it('shows both counts in the Markdown table', () => {
    const summary = summarise([red, green], [ok('red', red.inputs), ok('green', red.inputs)])
    const [header, , row] = toMarkdown([{ label: 'Cloud', summary }]).split('\n')
    expect(header).toContain('| Under-triage | Over-triage |')
    expect(row).toContain('| 0/2 | 1/2 |')
  })
})
