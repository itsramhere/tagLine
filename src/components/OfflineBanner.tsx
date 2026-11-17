import { useEffect, useState } from 'react'

type BannerState = 'online' | 'offline' | 'reconnected'

function initialState(): BannerState {
  return typeof navigator === 'undefined' || navigator.onLine ? 'online' : 'offline'
}

/**
 * Phase 8: the offline banner.
 *
 * Deliberately loud: at an incident, "am I still recording?" is the question
 * that matters. Announced politely so a screen reader hears the transition
 * without being interrupted mid-sentence.
 *
 * State is driven by the browser's own `online`/`offline` events rather than by
 * an effect watching a boolean, so there is no cascading render.
 */
export default function OfflineBanner() {
  const [state, setState] = useState<BannerState>(initialState)

  useEffect(() => {
    let timer: number | undefined

    const goOffline = () => {
      window.clearTimeout(timer)
      setState('offline')
    }

    const goOnline = () => {
      window.clearTimeout(timer)
      setState('reconnected')
      timer = window.setTimeout(() => setState('online'), 4000)
    }

    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (state === 'online') return null

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-0 z-[1000] px-4 py-2 text-center text-sm font-semibold ${
        state === 'reconnected' ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-slate-950'
      }`}
    >
      {state === 'reconnected' ? (
        <>Back online — tags saved on this device are syncing.</>
      ) : (
        <>
          <span aria-hidden="true">⚠ </span>
          Offline — tags are saved on this device and sync when the network returns.
        </>
      )}
    </div>
  )
}
