/**
 * Turns a Web Speech result list into one transcript without repeats.
 *
 * Chrome on Android often reports one utterance as several results that each
 * contain everything said so far ("pulse", "pulse weak", "pulse weak RR 34"),
 * and can re-send a result it already sent. Joining them naively writes the
 * same words three or four times.
 */

export interface TranscriptResult {
  readonly length: number
  readonly isFinal?: boolean
  [index: number]: { transcript: string }
}

export interface TranscriptResultList {
  readonly length: number
  [index: number]: TranscriptResult
}

function normalise(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

/** All final results in the list, with cumulative and repeated ones collapsed. */
export function finalTranscript(results: TranscriptResultList): string {
  let text = ''
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index]
    // Interim results are guesses that a later final result replaces.
    if (!result || result.isFinal === false || result.length === 0) continue
    const part = normalise(result[0].transcript)
    if (!part) continue
    const lowerText = text.toLowerCase()
    const lowerPart = part.toLowerCase()
    if (!text || lowerPart.startsWith(lowerText)) {
      // First result, or one that repeats everything so far and adds to it.
      text = part
    } else if (lowerText.endsWith(lowerPart)) {
      // Already have it.
      continue
    } else {
      text = `${text} ${part}`
    }
  }
  return text
}

/**
 * The part of `next` not yet passed on, given what was already passed on
 * (`sent`). Returns '' when `next` adds nothing, including when the recogniser
 * revised earlier words: dropping a revision is safer than writing it twice.
 */
export function newWords(sent: string, next: string): string {
  if (!sent) return next
  if (!next.toLowerCase().startsWith(sent.toLowerCase())) return ''
  return next.slice(sent.length).trim()
}
