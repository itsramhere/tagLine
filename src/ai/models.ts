import type { InferenceRoute } from '../triage/types.ts'

/**
 * Phase 4: `getGenerativeModel` instances.
 *  - hybrid: `inferenceMode: PREFER_ON_DEVICE` (medic extraction)
 *  - cloud:  `inferenceMode: ONLY_IN_CLOUD` (command-post planning)
 */
export const HYBRID_MODEL_ID = 'gemini-2.5-flash'
export const CLOUD_MODEL_ID = 'gemini-2.5-flash'

export interface AiCallResult<T> {
  result: T
  route: InferenceRoute
  latencyMs: number
}
