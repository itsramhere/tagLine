import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { buildDemoPatients } from '../data/demoSeed.ts'
import type { Patient } from '../triage/types.ts'
import { categoryMatchesRules } from './importTag.ts'
import { qrMatrix } from './qrMatrix.ts'
import { decodeTag, encodeTag, TAG_CODE_PREFIX } from './tagCode.ts'

const NOW = 1_700_000_000_000
const INCIDENT_ID = 'demo-route-9'

function round5(n: number): number {
  return Math.round(n * 100_000) / 100_000
}

function buildWorstCasePatient(): Patient {
  return {
    id: '12345678-1234-1234-1234-123456789012',
    tagNumber: 'M4-999',
    category: 'RED',
    rulesReasonPath: [
      'Not walking',
      'Breathing',
      'RR 34 > 30',
      'Radial pulse present',
      'Cap refill 3s > 2s',
      'Does not follow commands',
      'Age 7 years -> JumpSTART',
      'AVPU P -> RED',
    ],
    inputs: {
      canWalk: false,
      breathing: true,
      breathingAfterAirway: true,
      respRate: 34,
      radialPulse: false,
      capRefillSec: 3,
      followsCommands: false,
      ageYears: 7,
      pulse: true,
      avpu: 'P',
      breathingAfterRescueBreaths: true,
    },
    notAssessed: ['respRate', 'capRefillSec', 'avpu'],
    aiCategory: 'YELLOW',
    needsReview: true,
    note: 'A'.repeat(250),
    injuries: [
      '1'.repeat(50),
      '2'.repeat(50),
      '3'.repeat(50),
      '4'.repeat(50),
      '5'.repeat(50),
    ],
    ageGroup: 'child',
    route: 'ON_DEVICE',
    location: { lat: 37.77491234, lng: -122.41945678 },
    medicId: 'medic-uid-12345678901234567890',
    status: 'ON_SCENE',
    hospitalId: 'SFGH',
    createdAtClient: NOW,
    createdAt: NOW + 1000,
    demoSeededAt: NOW,
    history: [
      { at: NOW - 40_000, category: 'YELLOW', by: 'medic-uid-12345678901234567890', kind: 'TRIAGE' },
      { at: NOW - 30_000, category: 'YELLOW', by: 'medic-uid-12345678901234567890', kind: 'TRIAGE' },
      { at: NOW - 20_000, category: 'RED', by: 'medic-uid-12345678901234567890', kind: 'TRIAGE' },
      { at: NOW - 10_000, category: 'YELLOW', by: 'cmd', kind: 'OVERRIDE' },
      { at: NOW - 5_000, category: 'RED', by: 'medic-uid-12345678901234567890', kind: 'TRIAGE' },
      { at: NOW, category: 'RED', by: 'medic-uid-12345678901234567890', kind: 'TRIAGE' },
    ],
    handoff: {
      situation: 's',
      findings: 'f',
      triage: 't',
      concerns: 'c',
      route: 'ON_DEVICE',
      latencyMs: 120,
      at: NOW,
    },
  }
}

function mutateEncoded(encoded: string, mutate: (obj: Record<string, unknown>) => void): string {
  const obj = JSON.parse(encoded.slice(TAG_CODE_PREFIX.length)) as Record<string, unknown>
  mutate(obj)
  return TAG_CODE_PREFIX + JSON.stringify(obj)
}

describe('tagCode', () => {
  it('roundtrips a seeded demo patient', () => {
    const demo = buildDemoPatients(NOW)[0]
    const demoPatient: Patient = { ...demo, id: 'demo-patient-1' }
    const encoded = encodeTag(demoPatient, INCIDENT_ID)
    expect(encoded.startsWith(TAG_CODE_PREFIX)).toBe(true)

    const decoded = decodeTag(encoded)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return

    expect(decoded.incidentId).toBe(INCIDENT_ID)
    expect(decoded.patient).toEqual({
      id: demoPatient.id,
      tagNumber: demoPatient.tagNumber,
      category: demoPatient.category,
      rulesReasonPath: demoPatient.rulesReasonPath,
      inputs: demoPatient.inputs,
      ...(demoPatient.notAssessed ? { notAssessed: demoPatient.notAssessed } : {}),
      needsReview: demoPatient.needsReview,
      note: demoPatient.note,
      injuries: demoPatient.injuries,
      ageGroup: demoPatient.ageGroup,
      route: demoPatient.route,
      location: {
        lat: round5(demoPatient.location.lat),
        lng: round5(demoPatient.location.lng),
      },
      medicId: demoPatient.medicId,
      status: demoPatient.status,
      createdAtClient: demoPatient.createdAtClient,
      history: demoPatient.history.map(({ at, category, by, kind }) => ({
        at,
        category,
        by,
        ...(kind ? { kind } : {}),
      })),
    })
    expect(decoded.patient.createdAt).toBeUndefined()
    expect(decoded.patient.handoff).toBeUndefined()
    expect(decoded.patient.demoSeededAt).toBeUndefined()
    expect(decoded.patient.hospitalId).toBeUndefined()
  })

  it('roundtrips a hand-built worst-case patient with documented truncations', () => {
    const worst = buildWorstCasePatient()
    expect(categoryMatchesRules(worst)).toBe(true)
    const encoded = encodeTag(worst, INCIDENT_ID)
    const decoded = decodeTag(encoded)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return

    expect(decoded.incidentId).toBe(INCIDENT_ID)
    expect(decoded.patient.id).toBe(worst.id)
    expect(decoded.patient.tagNumber).toBe(worst.tagNumber)
    expect(decoded.patient.category).toBe(worst.category)
    expect(decoded.patient.rulesReasonPath).toEqual(worst.rulesReasonPath)
    expect(decoded.patient.inputs).toEqual(worst.inputs)
    expect(decoded.patient.notAssessed).toEqual(worst.notAssessed)
    expect(decoded.patient.aiCategory).toBe(worst.aiCategory)
    expect(decoded.patient.needsReview).toBe(true)
    expect(decoded.patient.note).toBe(`${'A'.repeat(199)}…`)
    expect(decoded.patient.note).toHaveLength(200)
    expect(decoded.patient.injuries).toEqual([
      '1'.repeat(40),
      '2'.repeat(40),
      '3'.repeat(40),
      '4'.repeat(40),
    ])
    expect(decoded.patient.location).toEqual({ lat: 37.77491, lng: -122.41946 })
    expect(decoded.patient.history).toHaveLength(5)
    expect(decoded.patient.history[0].at).toBe(NOW - 30_000)
    expect(decoded.patient.hospitalId).toBeUndefined()
    expect(decoded.patient.handoff).toBeUndefined()
    expect(decoded.patient.createdAt).toBeUndefined()
    expect(decoded.patient.demoSeededAt).toBeUndefined()
  })

  it('keeps the worst-case payload at most 1100 characters', () => {
    const encoded = encodeTag(buildWorstCasePatient(), INCIDENT_ID)
    expect(encoded.length).toBeLessThanOrEqual(1100)
  })

  it('keeps every seeded demo patient within the 1100-character budget', () => {
    const demos = buildDemoPatients(NOW)
    for (const [index, demo] of demos.entries()) {
      const encoded = encodeTag({ ...demo, id: `demo-${index}` }, INCIDENT_ID)
      expect(encoded.length).toBeLessThanOrEqual(1100)
      const decoded = decodeTag(encoded)
      expect(decoded.ok).toBe(true)
      if (decoded.ok) expect(categoryMatchesRules(decoded.patient)).toBe(true)
    }
  })

  it('rejects non-tag strings with not-a-tag', () => {
    expect(decodeTag('')).toEqual({ ok: false, reason: 'not-a-tag' })
    expect(decodeTag('https://example.com')).toEqual({ ok: false, reason: 'not-a-tag' })
    expect(decodeTag('TAGLINE2.{}')).toEqual({ ok: false, reason: 'not-a-tag' })
  })

  it('rejects malformed or invalid tag payloads', () => {
    const base = encodeTag({ ...buildDemoPatients(NOW)[0], id: 'p-1' }, INCIDENT_ID)

    // Bad JSON
    expect(decodeTag(`${TAG_CODE_PREFIX}{bad json`)).toEqual({ ok: false, reason: 'invalid' })

    // Wrong category
    expect(decodeTag(mutateEncoded(base, (o) => { o.c = 'PURPLE' }))).toEqual({
      ok: false,
      reason: 'invalid',
    })

    // NaN / Infinity / out-of-range numbers
    expect(decodeTag(`${TAG_CODE_PREFIX}{"c":"R","l":[NaN,0]}`)).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(decodeTag(mutateEncoded(base, (o) => { o.l = [91, 0] }))).toEqual({
      ok: false,
      reason: 'invalid',
    })
    expect(decodeTag(mutateEncoded(base, (o) => { o.l = [0, -181] }))).toEqual({
      ok: false,
      reason: 'invalid',
    })

    // Unknown input key
    expect(
      decodeTag(
        mutateEncoded(base, (o) => {
          ;(o.x as Record<string, unknown>).unknownField = true
        }),
      ),
    ).toEqual({ ok: false, reason: 'invalid' })

    // Over-long note
    expect(decodeTag(mutateEncoded(base, (o) => { o.o = 'x'.repeat(201) }))).toEqual({
      ok: false,
      reason: 'invalid',
    })

    // Empty history
    expect(decodeTag(mutateEncoded(base, (o) => { o.h = [] }))).toEqual({
      ok: false,
      reason: 'invalid',
    })

    // Prototype pollution attempt via __proto__
    const rawWithProto = `${TAG_CODE_PREFIX}{"__proto__":{"polluted":true},${base.slice(TAG_CODE_PREFIX.length + 1)}`
    expect(decodeTag(rawWithProto)).toEqual({ ok: false, reason: 'invalid' })
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('survives a real QR encode + jsQR decode roundtrip for the worst case', () => {
    const encoded = encodeTag(buildWorstCasePatient(), INCIDENT_ID)
    const matrix = qrMatrix(encoded)
    const quiet = 4
    const scale = 4
    const totalModules = matrix.size + quiet * 2
    const width = totalModules * scale
    const height = width
    const data = new Uint8ClampedArray(width * height * 4)

    // Fill white background
    data.fill(255)

    for (let row = 0; row < matrix.size; row += 1) {
      for (let col = 0; col < matrix.size; col += 1) {
        if (!matrix.isDark(row, col)) continue
        const x0 = (col + quiet) * scale
        const y0 = (row + quiet) * scale
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const idx = ((y0 + dy) * width + (x0 + dx)) * 4
            data[idx] = 0
            data[idx + 1] = 0
            data[idx + 2] = 0
            data[idx + 3] = 255
          }
        }
      }
    }

    const result = jsQR(data, width, height)
    expect(result).not.toBeNull()
    expect(result?.data).toBe(encoded)
  })
})
