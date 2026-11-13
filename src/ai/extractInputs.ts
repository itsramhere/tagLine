import type { AgeGroup, Category, TriageInputs } from '../triage/types.ts'

/**
 * Phase 4: medic note (+ optional wound photo) → structured extraction.
 * Short, single-turn, structured output — the on-device constraints.
 */
export interface ExtractionResult {
  inputs: TriageInputs
  injuries: string[]
  ageGroup: AgeGroup
  /** What the AI alone would have said. Cross-checked, never authoritative. */
  aiCategory: Category | null
}

export async function extractInputs(_note: string): Promise<ExtractionResult> {
  throw new Error('extractInputs is not implemented yet (Phase 4)')
}
