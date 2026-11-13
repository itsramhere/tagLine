import type { Category } from '../triage/types.ts'

/**
 * Phase 4: pure code. The rules engine decides; AI only proposes. A
 * disagreement flags the patient `needsReview` — it never changes the category.
 */
export interface CrossCheckResult {
  agrees: boolean
  needsReview: boolean
}

export function crossCheck(
  rulesCategory: Category,
  aiCategory: Category | null,
  flagOnDisagreement: boolean,
): CrossCheckResult {
  if (aiCategory === null) return { agrees: true, needsReview: false }
  const agrees = rulesCategory === aiCategory
  return { agrees, needsReview: !agrees && flagOnDisagreement }
}
