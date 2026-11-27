import { triage } from '../triage/triage.ts'
import type { Category, InferenceRoute, TriageInputs } from '../triage/types.ts'
import { crossCheck } from './crossCheck.ts'

/**
 * The accuracy check behind `/debug/eval`: pure scoring of extraction results
 * against hand-labelled fixtures. No model calls, so it is unit-tested.
 */

export interface FixtureNote {
  id: string
  tags: string[]
  note: string
  /** What a careful reader would extract from the note; null = "not stated". */
  inputs: TriageInputs
  /** What the rules engine must say for `inputs`; null = needs more answers. */
  expectedCategory: Category | null
}

export type EvalRoute = Exclude<InferenceRoute, 'RULES_ONLY'>

export type EvalOutcome =
  | {
      id: string
      ok: true
      inputs: TriageInputs
      aiCategory: Category | null
      route: EvalRoute
      latencyMs: number
    }
  | { id: string; ok: false; error: string }

export const INPUT_KEYS: readonly (keyof TriageInputs)[] = [
  'canWalk',
  'breathing',
  'breathingAfterAirway',
  'respRate',
  'radialPulse',
  'capRefillSec',
  'followsCommands',
  'ageYears',
  'pulse',
  'avpu',
  'breathingAfterRescueBreaths',
]

export interface EvalSummary {
  notes: number
  /** Calls that threw; left out of every other figure. */
  failed: number
  fieldsCorrect: number
  fieldsTotal: number
  /** Labelled "not stated" but the model supplied a value. */
  fabricated: number
  /** Labelled with a value but the model said null. */
  missed: number
  /** Both have a value and they differ. */
  wrong: number
  categoryAgree: number
  categoryTotal: number
  /**
   * Notes where a tag was expected and the rules decided one from the
   * extracted inputs: the base for under- and over-triage.
   */
  triageDecided: number
  /** Tagged with lower treatment priority than expected (e.g. should be RED, got YELLOW). */
  underTriage: number
  /** Tagged with higher treatment priority than expected. */
  overTriage: number
  /** Notes whose extracted inputs decide a category and whose AI reading disagrees. */
  reviewFlagged: number
  reviewEligible: number
  routeCounts: Partial<Record<EvalRoute, number>>
  medianLatencyMs: Partial<Record<EvalRoute, number>>
}

/**
 * Treatment priority, highest first. BLACK is lowest: a patient who should be
 * RED but is tagged BLACK gets no treatment, so that counts as under-triage.
 */
const PRIORITY: Record<Category, number> = { RED: 3, YELLOW: 2, GREEN: 1, BLACK: 0 }

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function summarise(
  fixtures: readonly FixtureNote[],
  outcomes: readonly EvalOutcome[],
): EvalSummary {
  const byId = new Map(outcomes.map((outcome) => [outcome.id, outcome]))
  const summary: EvalSummary = {
    notes: fixtures.length,
    failed: 0,
    fieldsCorrect: 0,
    fieldsTotal: 0,
    fabricated: 0,
    missed: 0,
    wrong: 0,
    categoryAgree: 0,
    categoryTotal: 0,
    triageDecided: 0,
    underTriage: 0,
    overTriage: 0,
    reviewFlagged: 0,
    reviewEligible: 0,
    routeCounts: {},
    medianLatencyMs: {},
  }
  const latencies: Partial<Record<EvalRoute, number[]>> = {}

  for (const fixture of fixtures) {
    const outcome = byId.get(fixture.id)
    if (!outcome || !outcome.ok) {
      summary.failed += 1
      continue
    }

    for (const key of INPUT_KEYS) {
      const expected = fixture.inputs[key]
      const got = outcome.inputs[key]
      summary.fieldsTotal += 1
      if (expected === got) summary.fieldsCorrect += 1
      else if (expected === null) summary.fabricated += 1
      else if (got === null) summary.missed += 1
      else summary.wrong += 1
    }

    // The tag the app would show: rules engine over the extracted inputs.
    const rules = triage(outcome.inputs, 'JUMPSTART_AUTO')
    summary.categoryTotal += 1
    if (rules.category === fixture.expectedCategory) summary.categoryAgree += 1
    // A note the rules can't decide yet makes the app ask the medic, so it is
    // not a tag and counts as neither under- nor over-triage.
    if (rules.category !== null && fixture.expectedCategory !== null) {
      summary.triageDecided += 1
      const diff = PRIORITY[rules.category] - PRIORITY[fixture.expectedCategory]
      if (diff < 0) summary.underTriage += 1
      else if (diff > 0) summary.overTriage += 1
    }

    if (rules.category !== null) {
      summary.reviewEligible += 1
      const check = crossCheck({
        rulesCategory: rules.category,
        aiCategory: outcome.aiCategory,
        flagOnDisagreement: true,
      })
      if (check.needsReview) summary.reviewFlagged += 1
    }

    summary.routeCounts[outcome.route] = (summary.routeCounts[outcome.route] ?? 0) + 1
    ;(latencies[outcome.route] ??= []).push(outcome.latencyMs)
  }

  for (const route of ['ON_DEVICE', 'CLOUD'] as const) {
    const values = latencies[route]
    if (values) summary.medianLatencyMs[route] = median(values) ?? undefined
  }
  return summary
}

export interface EvalRun {
  label: string
  summary: EvalSummary
}

function percent(part: number, whole: number): string {
  return whole === 0 ? '—' : `${((part / whole) * 100).toFixed(1)}% (${part}/${whole})`
}

function latency(summary: EvalSummary, route: EvalRoute): string {
  const value = summary.medianLatencyMs[route]
  return value === undefined ? '—' : `${Math.round(value)} ms (n=${summary.routeCounts[route]})`
}

/** The results table, ready to paste into the README. */
export function toMarkdown(runs: readonly EvalRun[]): string {
  const header =
    '| Run | Notes | Failed | Field accuracy | Fabricated | Missed | Wrong | Category agreement | Under-triage | Over-triage | Review flagged | Median latency, on-device | Median latency, cloud |'
  const divider = '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'
  const rows = runs.map(({ label, summary: s }) =>
    [
      label,
      s.notes,
      s.failed,
      percent(s.fieldsCorrect, s.fieldsTotal),
      s.fabricated,
      s.missed,
      s.wrong,
      percent(s.categoryAgree, s.categoryTotal),
      `${s.underTriage}/${s.triageDecided}`,
      `${s.overTriage}/${s.triageDecided}`,
      percent(s.reviewFlagged, s.reviewEligible),
      latency(s, 'ON_DEVICE'),
      latency(s, 'CLOUD'),
    ].join(' | '),
  )
  return [header, divider, ...rows.map((row) => `| ${row} |`)].join('\n')
}
