import { describe, expect, it, vi } from 'vitest'
import { DEMO_INCIDENT } from '../data/incidents.ts'
import { EMPTY_INPUTS, type Patient } from '../triage/types.ts'
import {
  SITREP_SYSTEM_PROMPT,
  buildSitrepPrompt,
  generateSitrep,
  parseSitrep,
  sitrepFacts,
} from './sitrep.ts'

const mockReply = vi.hoisted(() => ({ text: '' }))
vi.mock('./models.ts', () => ({
  getCloudModel: vi.fn(async () => ({
    generateContent: async () => ({ response: { text: () => mockReply.text } }),
  })),
}))


const NOW = 1_700_000_000_000

function patient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'p1',
    tagNumber: 'M1-001',
    category: 'RED',
    rulesReasonPath: ['Not walking'],
    inputs: EMPTY_INPUTS,
    needsReview: false,
    note: '',
    injuries: [],
    ageGroup: 'adult',
    route: 'ON_DEVICE',
    location: DEMO_INCIDENT.center,
    medicId: 'medic-1',
    status: 'ON_SCENE',
    createdAtClient: NOW - 10 * 60_000,
    history: [],
    ...overrides,
  }
}

describe('sitrepFacts', () => {
  it('reports zeroes for an empty incident', () => {
    const facts = sitrepFacts([], DEMO_INCIDENT, NOW)
    expect(facts.total).toBe(0)
    expect(facts.byCategory).toEqual({ RED: 0, YELLOW: 0, GREEN: 0, BLACK: 0 })
    expect(facts.elapsedMinutes).toBeNull()
  })

  it('counts categories, transport and review flags', () => {
    const facts = sitrepFacts(
      [
        patient({ id: 'a', category: 'RED' }),
        patient({ id: 'b', category: 'RED', status: 'TRANSPORTED' }),
        patient({ id: 'c', category: 'GREEN', needsReview: true }),
      ],
      DEMO_INCIDENT,
      NOW,
    )
    expect(facts.total).toBe(3)
    expect(facts.byCategory.RED).toBe(2)
    expect(facts.byCategory.GREEN).toBe(1)
    expect(facts.transported).toBe(1)
    expect(facts.onScene).toBe(2)
    expect(facts.needsReview).toBe(1)
  })

  it('counts each inference route', () => {
    const facts = sitrepFacts(
      [
        patient({ id: 'a', route: 'ON_DEVICE' }),
        patient({ id: 'b', route: 'ON_DEVICE' }),
        patient({ id: 'c', route: 'CLOUD' }),
        patient({ id: 'd', route: 'RULES_ONLY' }),
      ],
      DEMO_INCIDENT,
      NOW,
    )
    expect([facts.onDevice, facts.cloud, facts.rulesOnly]).toEqual([2, 1, 1])
  })

  it('measures elapsed time from the earliest tag', () => {
    const facts = sitrepFacts(
      [
        patient({ id: 'a', createdAtClient: NOW - 30 * 60_000 }),
        patient({ id: 'b', createdAtClient: NOW - 5 * 60_000 }),
      ],
      DEMO_INCIDENT,
      NOW,
    )
    expect(facts.elapsedMinutes).toBe(30)
  })

  it('never reports negative elapsed time', () => {
    const facts = sitrepFacts([patient({ createdAtClient: NOW + 60_000 })], DEMO_INCIDENT, NOW)
    expect(facts.elapsedMinutes).toBe(0)
  })
})

describe('buildSitrepPrompt', () => {
  it('states the incident, the totals and every category', () => {
    const prompt = buildSitrepPrompt(sitrepFacts([patient()], DEMO_INCIDENT, NOW))
    expect(prompt).toContain('Incident: Route 9 bus collision (R9BUS1)')
    expect(prompt).toContain('Elapsed: 10 minutes')
    expect(prompt).toContain('Casualties: 1 total, 1 on scene, 0 transported')
    expect(prompt).toContain('RED (Immediate): 1')
    expect(prompt).toContain('BLACK (Deceased / expectant): 0')
  })

  it('says "unknown" rather than inventing an elapsed time', () => {
    const prompt = buildSitrepPrompt(sitrepFacts([], DEMO_INCIDENT, NOW))
    expect(prompt).toContain('Elapsed: unknown')
  })

  it('includes the routing breakdown', () => {
    const prompt = buildSitrepPrompt(
      sitrepFacts([patient({ route: 'RULES_ONLY' })], DEMO_INCIDENT, NOW),
    )
    expect(prompt).toContain('Extraction routes: 0 on-device, 0 cloud, 1 rules-only')
  })
})

describe('SITREP_SYSTEM_PROMPT', () => {
  it('caps the length and forbids invention', () => {
    expect(SITREP_SYSTEM_PROMPT).toContain('At most 150 words')
    expect(SITREP_SYSTEM_PROMPT).toContain('Never invent a casualty')
  })

  it('asks for the four sections in order', () => {
    expect(SITREP_SYSTEM_PROMPT).toContain('casualty totals by triage category')
    expect(SITREP_SYSTEM_PROMPT).toContain('biggest bottleneck')
    expect(SITREP_SYSTEM_PROMPT).toContain('one concrete recommendation')
  })
})

describe('parseSitrep', () => {
  it('trims the prose', () => {
    expect(parseSitrep('  Twenty-five casualties.  ')).toBe('Twenty-five casualties.')
  })

  it('throws on an empty report', () => {
    expect(() => parseSitrep('   ')).toThrow(/empty/)
  })
})

describe('generateSitrep', () => {
  it('calls the cloud model and returns its prose', async () => {
    mockReply.text = '  SITREP: all good  '
    await expect(generateSitrep(sitrepFacts([], DEMO_INCIDENT, NOW))).resolves.toBe('SITREP: all good')
  })
})
