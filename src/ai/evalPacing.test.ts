import { describe, expect, it, vi } from 'vitest'
import {
  formatDuration,
  groupFailures,
  isRateLimitError,
  withRateLimitRetry,
} from './evalPacing.ts'

const limited = () => new Error('AI: [429 Too Many Requests] RESOURCE_EXHAUSTED')
const noWait = () => Promise.resolve()

describe('isRateLimitError', () => {
  it('recognises 429, RESOURCE_EXHAUSTED, quota and the SDK status field', () => {
    expect(isRateLimitError(new Error('[429 ] slow down'))).toBe(true)
    expect(isRateLimitError(new Error('RESOURCE_EXHAUSTED'))).toBe(true)
    expect(isRateLimitError(new Error('You exceeded your current Quota'))).toBe(true)
    expect(isRateLimitError({ customErrorData: { status: 429 } })).toBe(true)
  })

  it('also retries temporary overload (500/503, "high demand")', () => {
    expect(
      isRateLimitError(
        new Error(
          'AI: Error fetching from https://example/models/x:generateContent: [500 ] This model is currently experiencing high demand. (AI/fetch-error)',
        ),
      ),
    ).toBe(true)
    expect(isRateLimitError(new Error('[503 Service Unavailable]'))).toBe(true)
    expect(isRateLimitError({ customErrorData: { status: 503 } })).toBe(true)
  })

  it('leaves other errors alone', () => {
    expect(isRateLimitError(new Error('On-device model did not return JSON.'))).toBe(false)
    expect(isRateLimitError(new Error('took 4290 ms'))).toBe(false)
    expect(isRateLimitError(null)).toBe(false)
  })
})

describe('withRateLimitRetry', () => {
  it('waits 5, 10, then 20 s and returns the late success', async () => {
    const waits: number[] = []
    const attempt = vi
      .fn()
      .mockRejectedValueOnce(limited())
      .mockRejectedValueOnce(limited())
      .mockRejectedValueOnce(limited())
      .mockResolvedValue('ok')
    const sleep = (ms: number) => {
      waits.push(ms)
      return Promise.resolve()
    }
    await expect(withRateLimitRetry(attempt, { sleep })).resolves.toBe('ok')
    expect(waits).toEqual([5000, 10000, 20000])
    expect(attempt).toHaveBeenCalledTimes(4)
  })

  it('gives up after three retries', async () => {
    const attempt = vi.fn().mockRejectedValue(limited())
    await expect(withRateLimitRetry(attempt, { sleep: noWait })).rejects.toThrow('429')
    expect(attempt).toHaveBeenCalledTimes(4)
  })

  it('does not retry other errors', async () => {
    const attempt = vi.fn().mockRejectedValue(new Error('offline'))
    await expect(withRateLimitRetry(attempt, { sleep: noWait })).rejects.toThrow('offline')
    expect(attempt).toHaveBeenCalledTimes(1)
  })

  it('stops retrying when asked to', async () => {
    let stop = false
    const attempt = vi.fn().mockRejectedValue(limited())
    const sleep = () => {
      stop = true
      return Promise.resolve()
    }
    await expect(
      withRateLimitRetry(attempt, { sleep, shouldStop: () => stop }),
    ).rejects.toThrow('429')
    expect(attempt).toHaveBeenCalledTimes(1)
  })
})

describe('groupFailures', () => {
  it('counts by message, most common first, ignoring retry durations', () => {
    expect(
      groupFailures([
        { id: 'a', ok: false, error: 'offline' },
        { id: 'b', ok: false, error: '429: retry in 23.4s' },
        { id: 'c', ok: false, error: '429: retry in 7s' },
      ]),
    ).toEqual([
      { message: '429: retry in Ns', count: 2 },
      { message: 'offline', count: 1 },
    ])
  })

  it('is empty when nothing failed', () => {
    expect(groupFailures([])).toEqual([])
  })
})

describe('formatDuration', () => {
  it('formats seconds and minutes', () => {
    expect(formatDuration(44_200)).toBe('45 s')
    expect(formatDuration(125_000)).toBe('2 min 5 s')
    expect(formatDuration(-5)).toBe('0 s')
  })
})
