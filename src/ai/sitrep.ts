import type { Incident, Patient } from '../triage/types.ts'
import { CATEGORY_LABEL, CATEGORY_ORDER } from '../triage/types.ts'
import { getConfig } from '../firebase/remoteConfig.ts'
import { getCloudModel } from './models.ts'

/**
 * Phase 7: ONLY_IN_CLOUD situation report.
 *
 * Same shape as the transport plan: prompt + contract here, the call is
 * `InferenceMode.ONLY_IN_CLOUD` through Firebase AI Logic.
 */

export const SITREP_SYSTEM_PROMPT = `You are the incident commander's scribe at a mass-casualty incident. Write a situation report.

Rules:
- At most 150 words. Plain prose, no markdown headings.
- Cover, in this order: casualty totals by triage category, what is changing, the biggest bottleneck, and one concrete recommendation.
- Use the numbers you are given. Never invent a casualty, a hospital or a time.
- Say "unknown" rather than guessing when a figure is missing.
- Do not restate the safety disclaimer; the UI already carries it.`

export interface SitrepFacts {
  incidentName: string
  incidentCode: string
  total: number
  byCategory: Record<string, number>
  transported: number
  onScene: number
  needsReview: number
  /** Route counts, so the report can mention how much ran offline. */
  onDevice: number
  cloud: number
  rulesOnly: number
  /** Minutes since the first tag, or null when there are no tags. */
  elapsedMinutes: number | null
}

/** Everything the SITREP is allowed to know, derived from the patient list. */
export function sitrepFacts(
  patients: readonly Patient[],
  incident: Incident,
  now: number = Date.now(),
): SitrepFacts {
  const byCategory: Record<string, number> = {}
  for (const category of CATEGORY_ORDER) byCategory[category] = 0

  let transported = 0
  let needsReview = 0
  let onDevice = 0
  let cloud = 0
  let rulesOnly = 0
  let earliest = Number.POSITIVE_INFINITY

  for (const patient of patients) {
    byCategory[patient.category] += 1
    if (patient.status === 'TRANSPORTED') transported += 1
    if (patient.needsReview) needsReview += 1
    if (patient.route === 'ON_DEVICE') onDevice += 1
    else if (patient.route === 'CLOUD') cloud += 1
    else rulesOnly += 1
    earliest = Math.min(earliest, patient.createdAtClient)
  }

  return {
    incidentName: incident.name,
    incidentCode: incident.code,
    total: patients.length,
    byCategory,
    transported,
    onScene: patients.length - transported,
    needsReview,
    onDevice,
    cloud,
    rulesOnly,
    elapsedMinutes:
      patients.length === 0 ? null : Math.max(0, Math.round((now - earliest) / 60_000)),
  }
}

/** The user turn for the SITREP. Pure and unit-tested. */
export function buildSitrepPrompt(facts: SitrepFacts): string {
  const categories = CATEGORY_ORDER.map(
    (category) => `${category} (${CATEGORY_LABEL[category]}): ${facts.byCategory[category] ?? 0}`,
  ).join('\n')

  return [
    `Incident: ${facts.incidentName} (${facts.incidentCode})`,
    `Elapsed: ${facts.elapsedMinutes === null ? 'unknown' : `${facts.elapsedMinutes} minutes`}`,
    '',
    `Casualties: ${facts.total} total, ${facts.onScene} on scene, ${facts.transported} transported`,
    categories,
    '',
    `Flagged for review: ${facts.needsReview}`,
    `Extraction routes: ${facts.onDevice} on-device, ${facts.cloud} cloud, ${facts.rulesOnly} rules-only`,
  ].join('\n')
}

/** Trim the model's prose. Kept separate so the panel can show it verbatim. */
export function parseSitrep(raw: string): string {
  const text = raw.trim()
  if (!text) throw new Error('SITREP was empty.')
  return text
}

/** The cloud call: Firebase AI Logic, `InferenceMode.ONLY_IN_CLOUD`, prose output. */
export async function generateSitrep(facts: SitrepFacts): Promise<string> {
  const model = await getCloudModel({
    model: getConfig().cloud_model,
    systemPrompt: SITREP_SYSTEM_PROMPT,
  })
  const { response } = await model.generateContent(buildSitrepPrompt(facts))
  return parseSitrep(response.text())
}
