import type { InferenceRoute } from '../triage/types.ts'

/**
 * Phase 4: every AI call goes through here and records where it ran.
 *
 *  1. offline + no on-device  → RULES_ONLY
 *  2. on-device available     → ON_DEVICE (PREFER_ON_DEVICE)
 *  3. online                  → CLOUD (hybrid falls back)
 *  4. any error               → RULES_ONLY (never block tagging on AI)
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
