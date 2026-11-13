import type { TriageInputs, TriageResult } from './types.ts'

/**
 * JumpSTART triage for children (age < 8).
 *
 * Phase 2 implements the published JumpSTART flowchart:
 *  - Respiratory rate outside 15–45 → RED
 *  - Apneic with a pulse → 5 rescue breaths; breathing restarts → RED, else BLACK
 *  - Mental status by AVPU ("P" inappropriate or "U") → RED
 */
export function triageJumpStart(_inputs: TriageInputs): TriageResult {
  throw new Error('triageJumpStart is not implemented yet (Phase 2)')
}
