import type { EvalOutcome } from './evalMetrics.ts'

/**
 * Keeps `/debug/eval` inside the free-tier rate limit. Pure apart from the
 * `sleep` it is handed, so it is unit-tested without waiting.
 */

/** Quiet time between one cloud call finishing and the next starting. */
export const CLOUD_GAP_MS = 4000

/** Waits before each retry of a rate-limited call. */
export const RETRY_DELAYS_MS: readonly number[] = [5000, 10000, 20000]

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function isRateLimitError(error: unknown): boolean {
  const status = (error as { customErrorData?: { status?: unknown } } | null)?.customErrorData
    ?.status
  // 429: rate limit. 500/503: the model is temporarily overloaded ("high demand").
  if (status === 429 || status === 500 || status === 503) return true
  return /\b(429|500|503)\b|resource_exhausted|quota|high demand|overloaded|unavailable/i.test(
    errorMessage(error),
  )
}

export interface RetryOptions {
  sleep: (ms: number) => Promise<void>
  shouldStop?: () => boolean
  onWait?: (ms: number, retry: number) => void
}

/**
 * Run `attempt`, retrying only rate-limit errors. The waits happen out here, so
 * an attempt that times itself never counts them.
 */
export async function withRateLimitRetry<T>(
  attempt: () => Promise<T>,
  { sleep, shouldStop, onWait }: RetryOptions,
): Promise<T> {
  for (let retry = 0; ; retry += 1) {
    try {
      return await attempt()
    } catch (error) {
      if (retry >= RETRY_DELAYS_MS.length || !isRateLimitError(error) || shouldStop?.()) {
        throw error
      }
      const wait = RETRY_DELAYS_MS[retry]
      onWait?.(wait, retry + 1)
      await sleep(wait)
      if (shouldStop?.()) throw error
    }
  }
}

export interface FailureGroup {
  message: string
  count: number
}

/**
 * Failed calls by error message, most common first. Durations such as "retry in
 * 23.4s" differ on every call, so they are masked to keep one group per cause.
 */
export function groupFailures(outcomes: readonly EvalOutcome[]): FailureGroup[] {
  const counts = new Map<string, number>()
  for (const outcome of outcomes) {
    if (outcome.ok) continue
    const message = outcome.error.replace(/\b\d+(\.\d+)?(?=\s?m?s\b)/g, 'N')
    counts.set(message, (counts.get(message) ?? 0) + 1)
  }
  return [...counts]
    .map(([message, count]) => ({ message, count }))
    .sort((a, b) => b.count - a.count || a.message.localeCompare(b.message))
}

/** "45 s", "2 min 5 s". */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  if (seconds < 60) return `${seconds} s`
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}
