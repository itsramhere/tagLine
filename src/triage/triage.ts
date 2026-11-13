import type { Protocol, TriageInputs, TriageResult } from './types.ts'

/** Age below which JumpSTART applies when the protocol is `JUMPSTART_AUTO`. */
export const CHILD_AGE_CUTOFF_YEARS = 8

/**
 * Picks the protocol and returns the deterministic category plus its audit
 * trail. This is the only place a triage category is ever decided.
 */
export function triage(_inputs: TriageInputs, _protocol: Protocol): TriageResult {
  throw new Error('triage is not implemented yet (Phase 2)')
}
