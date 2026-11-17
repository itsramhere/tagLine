import type { Category } from '../triage/types.ts'

/**
 * Phase 4: AI-vs-rules disagreement logic.
 *
 * The rules engine always owns `Patient.category`. The AI's own reading
 * (`aiCategory`) exists only to catch the case where the note says something
 * the extraction missed — a patient the AI would have tagged RED but the rules
 * called GREEN is worth a human look before it leaves the scene.
 *
 * Pure code, no model call, no I/O: this is the safety story, so it is
 * exhaustively unit-tested.
 */

export interface CrossCheckInput {
  /** Always from the deterministic START/JumpSTART engine. */
  rulesCategory: Category
  /** The AI's own reading, or `null` when it declined to guess. */
  aiCategory: Category | null
  /** Remote Config `flag_on_disagreement` — the kill switch for the queue. */
  flagOnDisagreement: boolean
}

export interface CrossCheckResult {
  /** Whether the AI and the rules engine actually disagreed. */
  disagreement: boolean
  /** Whether the patient should land in the command post's review queue. */
  needsReview: boolean
  /** One-line explanation for the review queue, or `null` when they agreed. */
  reason: string | null
}

/** Most urgent first — used to say which side was more cautious. */
const SEVERITY: Record<Category, number> = { RED: 0, YELLOW: 1, GREEN: 2, BLACK: 3 }

/**
 * Compare the AI's reading with the rules engine's decision.
 *
 * - AI abstained (`null`) → no review. An abstention is not a disagreement.
 * - Same category → no review.
 * - Different category → `disagreement` is always true; `needsReview` follows
 *   the Remote Config kill switch, so the queue can be silenced without losing
 *   the fact that the two disagreed.
 */
export function crossCheck({
  rulesCategory,
  aiCategory,
  flagOnDisagreement,
}: CrossCheckInput): CrossCheckResult {
  if (aiCategory === null || aiCategory === rulesCategory) {
    return { disagreement: false, needsReview: false, reason: null }
  }

  return {
    disagreement: true,
    needsReview: flagOnDisagreement,
    reason: describeDisagreement(rulesCategory, aiCategory),
  }
}

/** e.g. "AI read RED, rules decided GREEN — AI was more cautious". */
export function describeDisagreement(rulesCategory: Category, aiCategory: Category): string {
  const direction =
    SEVERITY[aiCategory] < SEVERITY[rulesCategory]
      ? 'AI was more cautious'
      : SEVERITY[aiCategory] > SEVERITY[rulesCategory]
        ? 'AI was less cautious'
        : 'AI and rules disagree'
  return `AI read ${aiCategory}, rules decided ${rulesCategory} — ${direction}`
}
