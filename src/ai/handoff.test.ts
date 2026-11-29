import { describe, expect, it } from 'vitest'
import { STRINGS } from '../strings.ts'
import type { RetriageConfig } from '../triage/retriage.ts'
import { EMPTY_INPUTS, type Patient } from '../triage/types.ts'
import {
  HANDOFF_SCHEMA,
  HANDOFF_SYSTEM_PROMPT,
  buildHandoffFacts,
  fallbackHandoff,
  parseHandoff,
  triageLine,
} from './handoff.ts'

const NOW = new Date(2026, 10, 27, 14, 44, 0).getTime()
const TAGGED_AT = new Date(2026, 10, 27, 14, 32, 0).getTime()

function makePatient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'p-1',
    tagNumber: 'M2-007',
    category: 'RED',
    rulesReasonPath: ['Not walking', 'RR 34 > 30 → RED'],
    inputs: {
      ...EMPTY_INPUTS,
      canWalk: false,
      respRate: 34,
      radialPulse: false,
      avpu: 'P',
    },
    notAssessed: [],
    aiCategory: 'YELLOW',
    needsReview: false,
    note: 'Adult pinned near bus door, pale and diaphoretic.',
    injuries: ['open femur fracture'],
    ageGroup: 'adult',
    route: 'ON_DEVICE',
    location: { lat: 37.77, lng: -122.41 },
    medicId: 'medic-2',
    status: 'ON_SCENE',
    createdAtClient: TAGGED_AT,
    history: [{ at: TAGGED_AT, category: 'RED', by: 'medic-2', kind: 'TRIAGE' }],
    ...overrides,
  }
}

describe('HANDOFF_SCHEMA & HANDOFF_SYSTEM_PROMPT', () => {
  it('requires situation, findings, and concerns without triage', () => {
    expect(HANDOFF_SCHEMA.required).toEqual(['situation', 'findings', 'concerns'])
    expect(HANDOFF_SCHEMA.additionalProperties).toBe(false)
    expect('triage' in HANDOFF_SCHEMA.properties).toBe(false)
  })

  it('forbids inventing facts or stating a triage category', () => {
    expect(HANDOFF_SYSTEM_PROMPT).toContain('Invent nothing')
    expect(HANDOFF_SYSTEM_PROMPT).toContain('Never name, repeat, or suggest any triage category')
    expect(HANDOFF_SYSTEM_PROMPT).toContain(
      '- concerns: items not assessed, overdue re-checks, review flags, or key watches. Say "None recorded." if none.',
    )
  })
})

describe('buildHandoffFacts', () => {
  it('never contains the category, display word, aiCategory, or reason path', () => {
    const patient = makePatient({
      category: 'RED',
      aiCategory: 'YELLOW',
      rulesReasonPath: ['Not walking', 'RR 34 > 30 → RED'],
      note: 'Pinned under debris, bleeding from right thigh.',
    })

    const facts = buildHandoffFacts(patient, NOW)

    expect(facts).not.toMatch(/\bRED\b/i)
    expect(facts).not.toMatch(new RegExp(`\\b${STRINGS.categories.RED}\\b`, 'i'))
    expect(facts).not.toMatch(/\bYELLOW\b/i)
    expect(facts).not.toMatch(new RegExp(`\\b${STRINGS.categories.YELLOW}\\b`, 'i'))
    expect(facts).not.toContain('RR 34 > 30')
    expect(facts).not.toContain('Not walking')
  })

  it('includes plain-word inputs, injuries, not-assessed labels, re-checks, and truncated note', () => {
    const longNote = 'x'.repeat(500)
    const patient = makePatient({
      notAssessed: ['capRefillSec'],
      history: [
        { at: TAGGED_AT, category: 'YELLOW', by: 'medic-2', kind: 'TRIAGE' },
        { at: TAGGED_AT + 300_000, category: 'RED', by: 'medic-2', kind: 'TRIAGE' },
        { at: TAGGED_AT + 400_000, category: 'RED', by: 'cmd-1', kind: 'OVERRIDE' },
      ],
      note: longNote,
    })

    const facts = buildHandoffFacts(patient, NOW)
    expect(facts).toContain('M2-007')
    expect(facts).toContain('adult')
    expect(facts).toContain('12 min ago')
    expect(facts).toContain('respiratory rate 34/min')
    expect(facts).toContain('radial pulse absent')
    expect(facts).toContain('AVPU: P')
    expect(facts).toContain('open femur fracture')
    expect(facts).toContain('Capillary refill')
    expect(facts).toContain('Re-checks: 1')
    expect(facts).toContain(`Note: ${'x'.repeat(400)}`)
    expect(facts).not.toContain('x'.repeat(401))
  })
})

describe('handoff re-check clock', () => {
  function assessedPatient(minutesAgo: number, overrides: Partial<Patient> = {}): Patient {
    const at = NOW - minutesAgo * 60_000
    return makePatient({
      createdAtClient: NOW - 40 * 60_000,
      history: [
        { at, category: 'RED', by: 'medic-2', kind: 'TRIAGE' },
        { at: NOW - 60_000, category: 'RED', by: 'command', kind: 'OVERRIDE' },
      ],
      ...overrides,
    })
  }

  it('reports overdue reassessment after transport and before the review flag', () => {
    const patient = assessedPatient(22, { status: 'TRANSPORTED', needsReview: true })

    expect(buildHandoffFacts(patient, NOW)).toContain(
      'Re-checks: 0\nRe-check: overdue by 7 min (last assessed 22 min ago)',
    )
    expect(fallbackHandoff(patient, NOW).concerns).toBe(
      'Re-check overdue by 7 min: last assessed 22 min ago. Flagged for review: AI reading differed from the protocol.',
    )
  })

  it.each([
    { category: 'GREEN', minutesAgo: 22 },
    { category: 'RED', minutesAgo: 5 },
  ] as const)(
    'does not report an overdue re-check for $category assessed $minutesAgo min ago',
    ({ category, minutesAgo }) => {
      const patient = assessedPatient(minutesAgo, { category })

      expect(buildHandoffFacts(patient, NOW)).toContain('Re-check: not overdue')
      expect(fallbackHandoff(patient, NOW).concerns).toBe('None recorded.')
    },
  )

  it('uses custom thresholds in facts, fallback concerns, and parsed fallback fields', () => {
    const patient = assessedPatient(22, { status: 'TRANSPORTED' })
    const shorter: RetriageConfig = { redMin: 10, yellowMin: 20 }
    const longer: RetriageConfig = { redMin: 30, yellowMin: 60 }

    expect(buildHandoffFacts(patient, NOW, shorter)).toContain(
      'Re-check: overdue by 12 min (last assessed 22 min ago)',
    )
    expect(fallbackHandoff(patient, NOW, shorter).concerns).toBe(
      'Re-check overdue by 12 min: last assessed 22 min ago.',
    )
    expect(parseHandoff('{}', patient, NOW, shorter).concerns).toBe(
      fallbackHandoff(patient, NOW, shorter).concerns,
    )
    expect(buildHandoffFacts(patient, NOW, longer)).toContain('Re-check: not overdue')
    expect(fallbackHandoff(patient, NOW, longer).concerns).toBe('None recorded.')
    expect(parseHandoff('{}', patient, NOW, longer).concerns).toBe('None recorded.')
  })
})

describe('triageLine', () => {
  it('uses the display word and rulesReasonPath', () => {
    const patient = makePatient({
      category: 'RED',
      rulesReasonPath: ['Not walking', 'RR 34 > 30 → RED'],
    })

    expect(triageLine(patient)).toBe(
      'Immediate (RED) by protocol: Not walking → RR 34 > 30 → RED',
    )
  })

  it('marks a command override when the latest history entry is OVERRIDE', () => {
    const patient = makePatient({
      category: 'YELLOW',
      rulesReasonPath: ['Not walking', 'RR 22', 'Follows commands → YELLOW'],
      history: [
        { at: TAGGED_AT, category: 'RED', by: 'medic-2', kind: 'TRIAGE' },
        { at: TAGGED_AT + 60_000, category: 'YELLOW', by: 'cmd-1', kind: 'OVERRIDE' },
      ],
    })

    expect(triageLine(patient)).toBe(
      'Delayed (YELLOW) by protocol: Not walking → RR 22 → Follows commands → YELLOW · category set by command',
    )
  })
})

describe('fallbackHandoff', () => {
  it('uses "No findings recorded." and "None recorded." when nothing is present', () => {
    const patient = makePatient({
      inputs: EMPTY_INPUTS,
      injuries: [],
      notAssessed: [],
      needsReview: false,
    })

    const result = fallbackHandoff(patient, NOW)
    expect(result.situation).toContain('Adult, tag M2-007, tagged 14:32 (12 min ago).')
    expect(result.findings).toBe('No findings recorded.')
    expect(result.concerns).toBe('None recorded.')
    expect(result.triage).toBe(triageLine(patient))
  })

  it('includes not-assessed items and review flag in concerns', () => {
    const patient = makePatient({
      notAssessed: ['radialPulse', 'capRefillSec'],
      needsReview: true,
    })

    const result = fallbackHandoff(patient, NOW)
    expect(result.concerns).toContain('Radial pulse present?')
    expect(result.concerns).toContain('Capillary refill')
    expect(result.concerns).toContain('Flagged for review: AI reading differed from the protocol.')
  })
})

describe('parseHandoff', () => {
  it('parses valid JSON and appends deterministic triageLine', () => {
    const patient = makePatient()
    const raw = JSON.stringify({
      situation: 'Adult tagged M2-007 12 minutes ago.',
      findings: 'Unable to walk, respiratory rate 34/min, open femur fracture.',
      concerns: 'Monitor airway and perfusion.',
      triage: 'AI should never supply this',
    })

    const parsed = parseHandoff(raw, patient, NOW)
    expect(parsed).toEqual({
      situation: 'Adult tagged M2-007 12 minutes ago.',
      findings: 'Unable to walk, respiratory rate 34/min, open femur fracture.',
      triage: triageLine(patient),
      concerns: 'Monitor airway and perfusion.',
    })
  })

  it('replaces a field mentioning another category code or display word with fallback', () => {
    const patient = makePatient({ category: 'RED' })
    const fallback = fallbackHandoff(patient, NOW)
    const raw = JSON.stringify({
      situation: 'Adult, tag M2-007.',
      findings: 'Looks stable, should be YELLOW.',
      concerns: 'Delayed transport may be fine.',
    })

    const parsed = parseHandoff(raw, patient, NOW)
    expect(parsed.situation).toBe('Adult, tag M2-007.')
    expect(parsed.findings).toBe(fallback.findings)
    expect(parsed.concerns).toBe(fallback.concerns)
  })

  it('keeps a field that mentions the patient own category', () => {
    const patient = makePatient({ category: 'RED' })
    const raw = JSON.stringify({
      situation: 'Adult RED patient M2-007.',
      findings: 'Immediate bleeding control applied.',
      concerns: 'No additional concerns.',
    })

    const parsed = parseHandoff(raw, patient, NOW)
    expect(parsed.situation).toBe('Adult RED patient M2-007.')
    expect(parsed.findings).toBe('Immediate bleeding control applied.')
  })

  it('falls back on empty or missing fields', () => {
    const patient = makePatient()
    const fallback = fallbackHandoff(patient, NOW)
    const raw = JSON.stringify({
      situation: '   ',
      concerns: 'Watch breathing.',
    })

    const parsed = parseHandoff(raw, patient, NOW)
    expect(parsed.situation).toBe(fallback.situation)
    expect(parsed.findings).toBe(fallback.findings)
    expect(parsed.concerns).toBe('Watch breathing.')
  })

  it('caps over-long fields at 300 characters', () => {
    const patient = makePatient()
    const raw = JSON.stringify({
      situation: 's'.repeat(400),
      findings: 'f'.repeat(350),
      concerns: 'c'.repeat(310),
    })

    const parsed = parseHandoff(raw, patient, NOW)
    expect(parsed.situation).toHaveLength(300)
    expect(parsed.findings).toHaveLength(300)
    expect(parsed.concerns).toHaveLength(300)
  })

  it('throws on invalid JSON or non-object JSON', () => {
    const patient = makePatient()
    expect(() => parseHandoff('not json', patient, NOW)).toThrow(/did not return JSON/)
    expect(() => parseHandoff('[]', patient, NOW)).toThrow(/non-object/)
    expect(() => parseHandoff('null', patient, NOW)).toThrow(/non-object/)
  })
})
