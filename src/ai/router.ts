import { getOnDeviceAvailability } from './capability.ts'
import { extractInputs, type ExtractionResult } from './extractInputs.ts'
import type { AiCallResult } from './models.ts'
import { REMOTE_CONFIG_DEFAULTS } from '../firebase/remoteConfig.ts'
import { EMPTY_INPUTS, type InferenceRoute } from '../triage/types.ts'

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

export type AiTask = 'extractInputs' | 'distributionPlan' | 'sitrep'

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
    onDeviceEnabled: REMOTE_CONFIG_DEFAULTS.ondevice_enabled,
  })

  if (route === 'RULES_ONLY') {
    recordRoute({ task: 'extractInputs', route, latencyMs: 0, at: Date.now() })
    return { result: EMPTY_EXTRACTION, route, latencyMs: 0 }
  }

  if (route === 'CLOUD') {
    // Phase 3 moves this call into the Firebase hybrid SDK
    // (`inferenceMode: PREFER_ON_DEVICE`). Until then the only wired backend is
    // the on-device Prompt API, so a browser without Nano degrades to rules
    // rather than pretending a cloud call happened.
    recordRoute({ task: 'extractInputs', route: 'RULES_ONLY', latencyMs: 0, at: Date.now() })
    return { result: EMPTY_EXTRACTION, route: 'RULES_ONLY', latencyMs: 0 }
  }

  try {
    const result = await extractInputs(note)
    const latencyMs = Math.round(now() - started)
    recordRoute({ task: 'extractInputs', route, latencyMs, at: Date.now() })
    return { result, route, latencyMs }
  } catch {
    const latencyMs = Math.round(now() - started)
    recordRoute({ task: 'extractInputs', route: 'RULES_ONLY', latencyMs, at: Date.now() })
    return { result: EMPTY_EXTRACTION, route: 'RULES_ONLY', latencyMs }
  }
}
