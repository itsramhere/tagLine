/**
 * Phase 4: on-device Gemini Nano through Chrome's built-in Prompt API.
 *
 * This is the *temporary* direct path. The hackathon requires inference to run
 * through Firebase AI Logic, so in Phase 3 the same prompt and schema move into
 * the Firebase hybrid SDK (`inferenceMode: PREFER_ON_DEVICE`). Everything below
 * is deliberately behind this one module so that swap touches nothing else.
 *
 * API shape (Chrome 138+, `LanguageModel` global):
 *
 *   await LanguageModel.availability()   // 'available' | 'downloadable' | 'downloading' | 'unavailable'
 *   await LanguageModel.create({ monitor, initialPrompts, expectedInputs, expectedOutputs })
 *   await session.prompt(text, { responseConstraint: jsonSchema })
 *
 * Older Chrome builds exposed the same surface as `self.ai.languageModel`; both
 * are probed so a demo laptop on either build works.
 */

export type OnDeviceAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable'

/** The subset of `LanguageModelSession` this app uses. */
export interface OnDeviceSession {
  prompt(
    input: string,
    options?: { responseConstraint?: unknown; omitResponseConstraintInput?: boolean },
  ): Promise<string>
  destroy(): void
}

interface DownloadProgressEvent {
  loaded: number
  total: number
}

interface DownloadMonitor {
  addEventListener(type: 'downloadprogress', listener: (event: DownloadProgressEvent) => void): void
}

export interface OnDeviceCreateOptions {
  monitor?: (monitor: DownloadMonitor) => void
  initialPrompts?: { role: 'system' | 'user' | 'assistant'; content: string }[]
  expectedInputs?: { type: 'text'; languages?: string[] }[]
  expectedOutputs?: { type: 'text'; languages?: string[] }[]
  temperature?: number
  topK?: number
}

interface LanguageModelApi {
  availability(): Promise<OnDeviceAvailability>
  create(options?: OnDeviceCreateOptions): Promise<OnDeviceSession>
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
 * Must be called from a user gesture (the "Prepare offline AI" button) because
 * the model download needs one.
 *
 * `LanguageModel.create()` is what actually starts the download, so we create a
 * throwaway session with a `downloadprogress` monitor, then destroy it and
 * re-read availability. Returns the availability *after* the attempt.
 */
export async function prepareOnDeviceModel(onProgress?: DownloadProgress): Promise<OnDeviceAvailability> {
  const api = getLanguageModelApi()
  if (!api) {
    cachedAvailability = 'unavailable'
    return 'unavailable'
  }

  const before = await getOnDeviceAvailability()
  if (before === 'available' || before === 'unavailable') return before

  try {
    const session = await api.create({
      monitor: (monitor) => {
        monitor.addEventListener('downloadprogress', (event) => {
          if (!onProgress) return
          onProgress(event.total > 0 ? Math.min(1, event.loaded / event.total) : null)
        })
      },
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    })
    session.destroy()
    onProgress?.(1)
  } catch {
    // A failed download leaves the model downloadable, not broken. Fall through
    // to the re-check so the UI reports the truth.
  }

  return getOnDeviceAvailability()
}

/**
 * One cached session, keyed by its system prompt. The Prompt API is single-turn
 * and stateless for our purposes, so a session is reused until the prompt
 * changes or the caller resets it.
 */
let sessionPromise: Promise<OnDeviceSession> | null = null
let sessionPrompt: string | null = null

async function createSession(systemPrompt: string): Promise<OnDeviceSession> {
  const api = getLanguageModelApi()
  if (!api) throw new Error('Chrome built-in Prompt API is not available in this browser.')

  const availability = await api.availability()
  if (availability !== 'available') {
    throw new Error(`On-device model is ${availability}; run "Prepare offline AI" first.`)
  }

  return api.create({
    initialPrompts: [{ role: 'system', content: systemPrompt }],
    expectedInputs: [{ type: 'text', languages: ['en'] }],
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
    temperature: 0.1,
    topK: 1,
  })
}

/** Get (or lazily create) the shared on-device session for a given system prompt. */
export async function getOnDeviceSession(systemPrompt: string): Promise<OnDeviceSession> {
  if (sessionPromise && sessionPrompt === systemPrompt) return sessionPromise

  if (sessionPromise) {
    const stale = sessionPromise
    sessionPromise = null
    sessionPrompt = null
    void stale.then((session) => session.destroy()).catch(() => undefined)
  }

  sessionPrompt = systemPrompt
  sessionPromise = createSession(systemPrompt).catch((error: unknown) => {
    sessionPromise = null
    sessionPrompt = null
    throw error
  })
  return sessionPromise
}

/** Drop the cached session (used by the debug page and by tests). */
export function resetOnDeviceSession(): void {
  const pending = sessionPromise
  sessionPromise = null
  sessionPrompt = null
  void pending?.then((session) => session.destroy()).catch(() => undefined)
}
