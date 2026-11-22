import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { STRINGS } from '../strings.ts'

/** A board can stay open for a whole incident, so poll for a new deploy. */
const UPDATE_CHECK_MS = 30 * 60 * 1000

interface UpdateState {
  needRefresh: boolean
  reload: () => void
}

const UpdateContext = createContext<UpdateState>({
  needRefresh: false,
  reload: () => undefined,
})

/**
 * Item 2: a new deploy waits for the medic.
 *
 * `registerType: 'prompt'` leaves the new service worker in the waiting state.
 * Nothing reloads on its own — a medic may be halfway through a tag — so the
 * only way to take the update is the Reload button in `UpdateBar`.
 */
export function UpdateProvider({ children }: { children: ReactNode }) {
  const pollRef = useRef<number | null>(null)
  const visibilityRef = useRef<(() => void) | null>(null)

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return

      // Route changes are not page loads, so a long-open board would never see
      // a new deploy. Ask the browser for a new worker on a timer and whenever
      // the tab comes back into view. The bar is still the only way to apply it.
      if (pollRef.current !== null) window.clearInterval(pollRef.current)
      pollRef.current = window.setInterval(() => {
        // Offline is normal here; a failed check just means "try again later".
        void registration.update().catch(() => undefined)
      }, UPDATE_CHECK_MS)

      if (visibilityRef.current) {
        document.removeEventListener('visibilitychange', visibilityRef.current)
      }
      const onVisible = () => {
        if (document.visibilityState === 'visible') {
          void registration.update().catch(() => undefined)
        }
      }
      visibilityRef.current = onVisible
      document.addEventListener('visibilitychange', onVisible)
    },
    onRegisterError(error) {
      console.warn('[tagline] service worker registration failed', error)
    },
  })

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) window.clearInterval(pollRef.current)
      if (visibilityRef.current) {
        document.removeEventListener('visibilitychange', visibilityRef.current)
      }
    }
  }, [])

  return (
    <UpdateContext.Provider
      value={{ needRefresh, reload: () => void updateServiceWorker(true) }}
    >
      {children}
    </UpdateContext.Provider>
  )
}

/**
 * A thin bar under the top bar. It sits in normal flow, so it never covers the
 * yes/no buttons or the result screen's Confirm button.
 */
export function UpdateBar() {
  const { needRefresh, reload } = useContext(UpdateContext)
  if (!needRefresh) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 items-center justify-between gap-4 border-b border-line bg-raise px-4 py-1.5 text-[14px] sm:px-9"
    >
      <span>{STRINGS.update.available}</span>
      <button
        type="button"
        onClick={reload}
        className="cursor-pointer border border-line2 px-3 py-0.5 font-bold text-text hover:border-focus"
      >
        {STRINGS.update.reload}
      </button>
    </div>
  )
}
