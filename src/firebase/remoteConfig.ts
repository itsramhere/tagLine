import type { Protocol } from '../triage/types.ts'

/**
 * Remote Config: defaults, `fetchAndActivate`, typed getters.
 *
 * `getConfig()` is synchronous and always returns a full set of values: the
 * last activated Remote Config values when available, otherwise these
 * defaults. Offline, the SDK serves its cached values, so nothing throws.
 */
export interface RemoteConfigValues {
  triage_protocol: Protocol
  ondevice_enabled: boolean
  cloud_model: string
  flag_on_disagreement: boolean
}

/** Cloud model for planning / SITREP (Gemini Developer API, no billing required). */
export const DEFAULT_CLOUD_MODEL = 'gemini-3.5-flash-lite'

export const REMOTE_CONFIG_DEFAULTS: RemoteConfigValues = {
  triage_protocol: 'JUMPSTART_AUTO',
  ondevice_enabled: true,
  cloud_model: DEFAULT_CLOUD_MODEL,
  flag_on_disagreement: true,
}

let current: RemoteConfigValues = { ...REMOTE_CONFIG_DEFAULTS }
const listeners = new Set<(values: RemoteConfigValues) => void>()

export function getConfig(): RemoteConfigValues {
  return current
}

export function subscribeConfig(listener: (values: RemoteConfigValues) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

let started = false

/**
 * Fetch + activate, then re-fetch every 60 s so a console change (e.g. flipping
 * `triage_protocol` live in the demo) lands within a minute. Lazy-imported so
 * unit tests never load the SDK.
 */
export async function startRemoteConfig(): Promise<void> {
  if (started || typeof window === 'undefined') return
  started = true

  const { firebaseApp } = await import('./app.ts')
  if (!firebaseApp) return
  const rc = await import('firebase/remote-config')
  const remoteConfig = rc.getRemoteConfig(firebaseApp)
  remoteConfig.settings.minimumFetchIntervalMillis = 30_000
  remoteConfig.defaultConfig = {
    triage_protocol: REMOTE_CONFIG_DEFAULTS.triage_protocol,
    ondevice_enabled: REMOTE_CONFIG_DEFAULTS.ondevice_enabled,
    cloud_model: REMOTE_CONFIG_DEFAULTS.cloud_model,
    flag_on_disagreement: REMOTE_CONFIG_DEFAULTS.flag_on_disagreement,
  }

  const read = () => {
    const protocol = rc.getString(remoteConfig, 'triage_protocol')
    current = {
      triage_protocol: protocol === 'START' ? 'START' : 'JUMPSTART_AUTO',
      ondevice_enabled: rc.getBoolean(remoteConfig, 'ondevice_enabled'),
      cloud_model: rc.getString(remoteConfig, 'cloud_model') || DEFAULT_CLOUD_MODEL,
      flag_on_disagreement: rc.getBoolean(remoteConfig, 'flag_on_disagreement'),
    }
    for (const listener of listeners) listener(current)
  }

  const refresh = async () => {
    try {
      await rc.fetchAndActivate(remoteConfig)
    } catch {
      // Offline or throttled: keep the cached/activated values.
    }
    read()
  }

  try {
    await rc.ensureInitialized(remoteConfig)
  } catch {
    // ignore — defaults apply
  }
  read()
  await refresh()
  window.setInterval(() => void refresh(), 60_000)
}
