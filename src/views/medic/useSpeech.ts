import { useCallback, useEffect, useRef, useState } from 'react'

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

    const recognition = new Ctor()
    recognition.lang = 'en-US'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onresult = (event) => {
      let text = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        text += event.results[index][0].transcript
      }
      const trimmed = text.trim()
      if (trimmed) onTranscript(trimmed)
    }
    recognition.onerror = () => {
      setError('Could not hear that. Type instead.')
      setListening(false)
    }
    recognition.onend = () => setListening(false)

    recognitionRef.current = recognition
    setError(null)
    setListening(true)
    recognition.start()
  }, [onTranscript])

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
    }
  }, [])

  return { supported, listening, error, start, stop }
}
