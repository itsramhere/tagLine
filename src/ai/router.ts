import { getOnDeviceAvailability } from './capability.ts'
import { extractInputs, type ExtractionResult } from './extractInputs.ts'
import { fallbackHandoff, writeHandoff } from './handoff.ts'
import type { AiCallResult } from './models.ts'
import { getConfig, getRetriageConfig } from '../firebase/remoteConfig.ts'
import { DEFAULT_RETRIAGE_CONFIG } from '../triage/retriage.ts'
import { EMPTY_INPUTS, type Handoff, type InferenceRoute, type Patient } from '../triage/types.ts'

/**
 * Every AI call goes through here and records where it ran.
 *
 *  1. on-device available and enabled → ON_DEVICE (PREFER_ON_DEVICE)
 *  2. otherwise online                → CLOUD (hybrid falls back)
 *  3. otherwise                       → RULES_ONLY
 *  4. any error                       → RULES_ONLY, never a crash
 *
 * Tagging must never block on AI, so a failure is a downgrade, not an error.
 */

export type AiTask = 'extractInputs' | 'handoff' | 'distributionPlan' | 'sitrep'

export interface RoutingLogEntry {
  task: AiTask
  route: InferenceRoute
  latencyMs: number
  at: number
}

const routingLog: RoutingLogEntry[] = []

export function recordRoute(entry: RoutingLogEntry): void {
  routingLog.push(entry)
}

export function getRoutingLog(): readonly RoutingLogEntry[] {
  return routingLog
}

export interface RouteDecisionInput {
  online: boolean
  onDeviceAvailable: boolean
  onDeviceEnabled: boolean
}

/** Pure decision function — unit-tested without a browser or a model. */
export function decideRoute({
  online,
  onDeviceAvailable,
  onDeviceEnabled,
}: RouteDecisionInput): InferenceRoute {
  if (onDeviceAvailable && onDeviceEnabled) return 'ON_DEVICE'
  if (online) return 'CLOUD'
  return 'RULES_ONLY'
}

export const EMPTY_EXTRACTION: ExtractionResult = {
  inputs: EMPTY_INPUTS,
  injuries: [],
  ageGroup: 'unknown',
  aiCategory: null,
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

export async function routeExtraction(note: string): Promise<AiCallResult<ExtractionResult>> {
  const started = now()
  const online = typeof navigator === 'undefined' ? true : navigator.onLine
  const onDeviceAvailable = (await getOnDeviceAvailability()) === 'available'

  const route = decideRoute({
    online,
    onDeviceAvailable,
    onDeviceEnabled: getConfig().ondevice_enabled,
  })

  if (route === 'RULES_ONLY') {
    recordRoute({ task: 'extractInputs', route, latencyMs: 0, at: Date.now() })
    return { result: EMPTY_EXTRACTION, route, latencyMs: 0 }
  }

  try {
    // The SDK reports where inference actually ran (`inferenceSource`), which
    // beats our prediction: e.g. PREFER_ON_DEVICE silently uses the cloud while
    // the Nano download is still in progress.
    const call = await extractInputs(note, { cloudOnly: !getConfig().ondevice_enabled })
    const latencyMs = Math.round(now() - started)
    recordRoute({ task: 'extractInputs', route: call.route, latencyMs, at: Date.now() })
    return { result: call.result, route: call.route, latencyMs }
  } catch (error) {
    console.warn('[tagline] extraction failed, falling back to rules', error)
    const latencyMs = Math.round(now() - started)
    recordRoute({ task: 'extractInputs', route: 'RULES_ONLY', latencyMs, at: Date.now() })
    return { result: EMPTY_EXTRACTION, route: 'RULES_ONLY', latencyMs }
  }
}

export async function routeHandoff(patient: Patient): Promise<Handoff> {
  const started = now()
  let retriage = DEFAULT_RETRIAGE_CONFIG

  try {
    retriage = getRetriageConfig()
    const online = typeof navigator === 'undefined' ? true : navigator.onLine
    const onDeviceAvailable = (await getOnDeviceAvailability()) === 'available'
    const onDeviceEnabled = getConfig().ondevice_enabled

    const route = decideRoute({
      online,
      onDeviceAvailable,
      onDeviceEnabled,
    })

    if (route === 'RULES_ONLY') {
      const at = Date.now()
      recordRoute({ task: 'handoff', route, latencyMs: 0, at })
      return { ...fallbackHandoff(patient, at, retriage), route, latencyMs: 0, at }
    }

    const call = await writeHandoff(patient, { cloudOnly: !onDeviceEnabled, retriage })
    const latencyMs = Math.round(now() - started)
    const at = Date.now()
    recordRoute({ task: 'handoff', route: call.route, latencyMs, at })
    return { ...call.handoff, route: call.route, latencyMs, at }
  } catch (error) {
    console.warn('[tagline] handoff failed, falling back to template', error)
    const latencyMs = Math.round(now() - started)
    const at = Date.now()
    recordRoute({ task: 'handoff', route: 'RULES_ONLY', latencyMs, at })
    return { ...fallbackHandoff(patient, at, retriage), route: 'RULES_ONLY', latencyMs, at }
  }
}
