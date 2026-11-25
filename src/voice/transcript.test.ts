import { describe, expect, it } from 'vitest'
import { finalTranscript, newWords, type TranscriptResult } from './transcript.ts'

function result(transcript: string, isFinal = true): TranscriptResult {
  return Object.assign([{ transcript }], { isFinal })
}

describe('finalTranscript', () => {
  it('returns a single result as is', () => {
    expect(finalTranscript([result('breathing fast')])).toBe('breathing fast')
  })

  it('collapses cumulative results from Android Chrome', () => {
    const list = [result('adult male'), result('adult male not walking'), result('adult male not walking RR 34')]
    expect(finalTranscript(list)).toBe('adult male not walking RR 34')
  })

  it('drops an exact repeat of the last result, ignoring case and spacing', () => {
    expect(finalTranscript([result('no pulse'), result('no pulse'), result(' No  pulse ')])).toBe(
      'No pulse',
    )
  })

  it('joins separate phrases once each', () => {
    expect(finalTranscript([result('child about five'), result('not breathing')])).toBe(
      'child about five not breathing',
    )
  })

  it('ignores interim results', () => {
    expect(finalTranscript([result('yes'), result('yes ye', false)])).toBe('yes')
  })

  it('treats results without isFinal as final', () => {
    const bare = Object.assign([{ transcript: 'yes' }], {}) as unknown as TranscriptResult
    expect(finalTranscript([bare])).toBe('yes')
  })

  it('returns an empty string for no usable results', () => {
    expect(finalTranscript([])).toBe('')
    expect(finalTranscript([result('   ')])).toBe('')
  })
})

describe('newWords', () => {
  it('passes everything on the first event', () => {
    expect(newWords('', 'not walking')).toBe('not walking')
  })

  it('passes only the added words', () => {
    expect(newWords('not walking', 'not walking RR 34')).toBe('RR 34')
  })

  it('passes nothing for a repeat', () => {
    expect(newWords('not walking', 'not walking')).toBe('')
  })

  it('passes nothing when earlier words were revised', () => {
    expect(newWords('not walking', 'now walking')).toBe('')
  })
})
