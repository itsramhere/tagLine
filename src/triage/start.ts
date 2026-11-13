import type { TriageInputs, TriageResult } from './types.ts'

/**
 * START triage for adults.
 *
 * Phase 2 implements:
 *  1. Can walk → GREEN
 *  2. Not breathing → reposition airway; still not breathing → BLACK, else RED
 *  3. Respiratory rate > 30 → RED
 *  4. No radial pulse OR capillary refill > 2 s → RED
 *  5. Doesn't follow simple commands → RED
 *  6. Otherwise → YELLOW
 */
export function triageStart(_inputs: TriageInputs): TriageResult {
  throw new Error('triageStart is not implemented yet (Phase 2)')
}
