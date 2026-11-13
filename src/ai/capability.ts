/**
 * Phase 4: detect on-device availability via
 * `LanguageModel.availability()` (Chrome built-in Prompt API).
 */
export type OnDeviceAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable'

export async function getOnDeviceAvailability(): Promise<OnDeviceAvailability> {
  return 'unavailable'
}
