import { useEffect, useState } from 'react'

/**
 * Phase 8: one source of truth for connectivity.
 *
 * `navigator.onLine` is only a hint (it is true on a captive portal), but it is
 * the only signal a browser gives us, and it is exactly what the demo toggles.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return online
}
