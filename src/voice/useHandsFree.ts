import { useCallback, useEffect, useRef, useState } from 'react'
import { getCtor, type SpeechRecognitionLike } from '../views/medic/useSpeech.ts'
import { parseAnswer, type ParsedAnswer, type ParseTarget } from './parseAnswer.ts'
import { finalTranscript } from './transcript.ts'

/**
 * Hands-free answering for one question at a time: read it aloud, listen once,
 * show what was heard, and apply it after a short window to cancel.
 *
 * The hook never touches the protocol. It hands a parsed answer to `onApply`,
 * which goes through the same `answer()` / `cantAssess()` as the buttons, so
 * their type guards still apply.
 */

export const HEARD_WINDOW_MS = 2000
const MAX_UNCLEAR = 2

export type HandsFreeStatus =
  | 'off'
  | 'speaking'
  | 'listening'
  | 'heard'
  | 'unclear'
  /** Gave up after a few tries; "Listen again" starts over. */
  | 'idle'
  /** No recogniser, or no network. Questions are still read aloud. */
  | 'unavailable'

export interface HandsFreeState {
  status: HandsFreeStatus
  /** Set while status is "heard". */
  heard: ParsedAnswer | null
  cancel: () => void
  listenAgain: () => void
}

interface Options {
  /** On, and the questions step is showing. */
  active: boolean
  /** Changes with each question, so the flow restarts. */
  questionKey: string | null
  /** What to say; null when there is no question. */
  spoken: string | null
  target: ParseTarget | null
  onApply: (answer: ParsedAnswer) => void
}

function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function useHandsFree({
  active,
  questionKey,
  spoken,
  target,
  onApply,
}: Options): HandsFreeState {
  const [status, setStatus] = useState<HandsFreeStatus>('off')
  const [heard, setHeard] = useState<ParsedAnswer | null>(null)
  const [restart, setRestart] = useState(0)

  // Latest values, read from callbacks that outlive a render.
  const onApplyRef = useRef(onApply)
  const targetRef = useRef(target)
  const spokenRef = useRef(spoken)
  useEffect(() => {
    onApplyRef.current = onApply
    targetRef.current = target
    spokenRef.current = spoken
  })

  const generationRef = useRef(0)
  const speakingRef = useRef(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const timerRef = useRef<number | null>(null)
  const unclearRef = useRef(0)
  // Chrome drops `onend` for an utterance nothing references.
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const stopListening = () => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        recognition.abort()
      } catch {
        // Already stopped.
      }
    }
  }

  useEffect(() => {
    if (!active || !questionKey || !target) return

    const generation = ++generationRef.current
    const stale = () => generationRef.current !== generation
    unclearRef.current = 0

    const listen = () => {
      if (stale()) return
      const Ctor = getCtor()
      if (!Ctor || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        setStatus('unavailable')
        return
      }

      stopListening()
      const recognition = new Ctor()
      recognition.lang = 'en-US'
      recognition.continuous = false
      recognition.interimResults = false

      const unclear = () => {
        if (stale()) return
        stopListening()
        unclearRef.current += 1
        if (unclearRef.current > MAX_UNCLEAR) {
          setStatus('idle')
          return
        }
        setStatus('unclear')
        // Ask again, so the medic hears the question rather than silence.
        speak(true)
      }

      recognition.onresult = (event) => {
        // A result that lands while the app is talking is its own voice, or
        // an echo of it. Drop it.
        if (stale() || speakingRef.current) return
        const text = finalTranscript(event.results)
        // Only interim results so far: wait for the final one.
        if (!text) return
        const current = targetRef.current
        const parsed = current ? parseAnswer(text, current) : null
        if (!parsed) {
          unclear()
          return
        }
        stopListening()
        setHeard(parsed)
        setStatus('heard')
        clearTimer()
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null
          if (stale()) return
          // If the guard refuses the answer the question stays, and the
          // medic can start listening again.
          setStatus('idle')
          setHeard(null)
          onApplyRef.current(parsed)
        }, HEARD_WINDOW_MS)
      }

      recognition.onerror = (event) => {
        if (stale()) return
        const error = event.error
        if (error === 'no-speech' || error === 'aborted') {
          if (error === 'no-speech') unclear()
          return
        }
        // network, not-allowed, service-not-allowed, audio-capture, ...
        stopListening()
        setStatus('unavailable')
      }

      recognition.onend = () => {
        // Ended with neither a result nor an error: nothing was heard.
        if (stale() || recognitionRef.current !== recognition) return
        unclear()
      }

      recognitionRef.current = recognition
      setHeard(null)
      setStatus('listening')
      try {
        recognition.start()
      } catch {
        setStatus('unavailable')
      }
    }

    const speak = (again: boolean) => {
      if (stale()) return
      const text = spokenRef.current
      if (!canSpeak() || !text) {
        listen()
        return
      }
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'en-US'
      const done = () => {
        speakingRef.current = false
        // After a retry the status line already says what happened.
        if (!stale()) listen()
      }
      utterance.onend = done
      utterance.onerror = done
      utteranceRef.current = utterance
      speakingRef.current = true
      if (!again) setStatus('speaking')
      window.speechSynthesis.speak(utterance)
    }

    speak(false)

    return () => {
      generationRef.current += 1
      clearTimer()
      stopListening()
      speakingRef.current = false
      if (canSpeak()) window.speechSynthesis.cancel()
    }
    // `target` is read through a ref; the question key is what restarts the flow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, questionKey, restart])

  const cancel = useCallback(() => {
    clearTimer()
    setHeard(null)
    unclearRef.current = 0
    // Start over: the question is read again, then the mic opens.
    setRestart((n) => n + 1)
  }, [])

  const listenAgain = useCallback(() => {
    setRestart((n) => n + 1)
  }, [])

  const running = active && questionKey !== null && target !== null
  return {
    status: running ? status : 'off',
    heard: running ? heard : null,
    cancel,
    listenAgain,
  }
}
