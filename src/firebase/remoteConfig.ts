import type { Protocol } from '../triage/types.ts'

/**
 * Phase 3: Remote Config defaults, `fetchAndActivate`, typed getters, and a
 * 60 s re-fetch in dev.
 */
export interface RemoteConfigValues {
  triage_protocol: Protocol
  ondevice_enabled: boolean
  cloud_model: string
  flag_on_disagreement: boolean
}

export const REMOTE_CONFIG_DEFAULTS: RemoteConfigValues = {
  triage_protocol: 'JUMPSTART_AUTO',
  ondevice_enabled: true,
  cloud_model: 'gemini-2.5-flash',
  flag_on_disagreement: true,
}
