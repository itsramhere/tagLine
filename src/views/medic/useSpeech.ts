import { useCallback, useEffect, useRef, useState } from 'react'
import { finalTranscript, newWords } from '../../voice/transcript.ts'

/**
 * Web Speech API wrapper. Typing always works; voice is a shortcut that may be
 * unavailable (Firefox, or Chrome with no network and no on-device recogniser).
 */

interface SpeechAlternative {
  transcript: string
}

interface SpeechResult {
  readonly length: number
  readonly isFinal: boolean
  [index: number]: SpeechAlternative
}

interface SpeechResultList {
  readonly length: number
  [index: number]: SpeechResult
}

interface SpeechResultEvent {
  readonly resultIndex: number
  readonly results: SpeechResultList
}

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike

export function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

export interface SpeechState {
  supported: boolean
  listening: boolean
  error: string | null
  start: () => void
  stop: () => void
}

/** Stops a recogniser so none of its late events reach the page. */
function detach(recognition: SpeechRecognitionLike | null): void {
  if (!recognition) return
  recognition.onresult = null
  recognition.onerror = null
  recognition.onend = null
  try {
    recognition.abort()
  } catch {
    // Already stopped.
  }
}

export function useSpeechRecognition(onTranscript: (text: string) => void): SpeechState {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const supported = getCtor() !== null

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
  }, [])

  const start = useCallback(() => {
    const Ctor = getCtor()
    if (!Ctor) {
      setError('Voice input is not available in this browser. Type instead.')
      return
    }

    // A second tap must not leave the first recogniser writing too.
    detach(recognitionRef.current)

    const recognition = new Ctor()
    recognition.lang = 'en-US'
    recognition.continuous = false
    recognition.interimResults = false
    // What this session already added to the note. Each event carries the
    // whole result list, so only the new words are passed on.
    let sent = ''
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return
      const text = finalTranscript(event.results)
      const added = newWords(sent, text)
      if (!added) return
      sent = text
      onTranscript(added)
    }
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return
      // Stopping on purpose is not a failure.
      if (event.error !== 'aborted') setError('Could not hear that. Type instead.')
      setListening(false)
    }
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return
      recognitionRef.current = null
      setListening(false)
    }

    recognitionRef.current = recognition
    setError(null)
    setListening(true)
    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setListening(false)
      setError('Could not hear that. Type instead.')
    }
  }, [onTranscript])

  useEffect(() => {
    return () => {
      detach(recognitionRef.current)
      recognitionRef.current = null
    }
  }, [])

  return { supported, listening, error, start, stop }
}
