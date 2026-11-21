import { getHybridJsonModel } from './models.ts'
import { EXTRACTION_SCHEMA, EXTRACTION_SYSTEM_PROMPT } from './extractInputs.ts'

/**
 * On-device capability detection for the UI and router.
 *
 * Inference itself goes through Firebase AI Logic (`models.ts`). This module
 * only *reads* Chrome's Prompt API availability (to show "Offline AI ready"
 * and to decide RULES_ONLY when offline), and triggers the model download via
 * the Firebase SDK's `initializeDeviceModel()`.
 */

export type OnDeviceAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable'

interface LanguageModelApi {
  availability(): Promise<OnDeviceAvailability>
}

/** Progress callback for the "Prepare offline AI" button: 0…1, or null when unknown. */
export type DownloadProgress = (fraction: number | null) => void

function getLanguageModelApi(): LanguageModelApi | null {
  const scope = globalThis as unknown as {
    LanguageModel?: LanguageModelApi
    ai?: { languageModel?: LanguageModelApi }
  }
  return scope.LanguageModel ?? scope.ai?.languageModel ?? null
}

/** True when the browser exposes the Prompt API at all (independent of download state). */
export function isPromptApiPresent(): boolean {
  return getLanguageModelApi() !== null
}

let cachedAvailability: OnDeviceAvailability | null = null

/**
 * Real `LanguageModel.availability()`. Never throws: a browser without the API,
 * or one that rejects the call, is honestly reported as `unavailable` so the
 * router degrades to cloud or rules-only.
 */
export async function getOnDeviceAvailability(): Promise<OnDeviceAvailability> {
  const api = getLanguageModelApi()
  if (!api) {
    cachedAvailability = 'unavailable'
    return 'unavailable'
  }

  try {
    const availability = await api.availability()
    cachedAvailability = availability
    return availability
  } catch {
    cachedAvailability = 'unavailable'
    return 'unavailable'
  }
}

/** Last observed availability without awaiting the browser. */
export function getCachedAvailability(): OnDeviceAvailability | null {
  return cachedAvailability
}

/**
 * Must be called from a user gesture (the "Prepare offline AI" button): the
 * model download needs one. Uses Firebase AI Logic's
 * `GenerativeModel.initializeDeviceModel()` on the same hybrid model the
 * extraction uses, then re-reads availability.
 */
export async function prepareOnDeviceModel(onProgress?: DownloadProgress): Promise<OnDeviceAvailability> {
  if (!getLanguageModelApi()) {
    cachedAvailability = 'unavailable'
    return 'unavailable'
  }

  const before = await getOnDeviceAvailability()
  if (before === 'available' || before === 'unavailable') return before

  try {
    const model = await getHybridJsonModel({
      key: 'extractInputs',
      systemPrompt: EXTRACTION_SYSTEM_PROMPT,
      jsonSchema: EXTRACTION_SCHEMA,
    })
    await model.initializeDeviceModel((value) => onProgress?.(Math.min(1, Math.max(0, value))))
    onProgress?.(1)
  } catch {
    // A failed download leaves the model downloadable, not broken.
  }

  return getOnDeviceAvailability()
}
