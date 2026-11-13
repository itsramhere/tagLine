/**
 * Phase 4: detect on-device availability via
 * `LanguageModel.availability()` (Chrome built-in Prompt API).
 *
 * Until Phase 4 lands this reports `unavailable`, which makes the router
 * degrade to cloud (online) or rules-only (offline). That is the honest
 * answer for a build with no on-device model wired up.
 */
export type OnDeviceAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable'

export async function getOnDeviceAvailability(): Promise<OnDeviceAvailability> {
  return 'unavailable'
}

/**
 * Must be called from a user gesture (the "Prepare offline AI" button) because
 * the model download needs one. Phase 4 triggers `LanguageModel.create()` here.
 */
export async function prepareOnDeviceModel(): Promise<OnDeviceAvailability> {
  return getOnDeviceAvailability()
}
