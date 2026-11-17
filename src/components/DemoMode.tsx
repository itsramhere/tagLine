import { useEffect, useState } from 'react'
import { useOnline } from '../hooks/useOnline.ts'

const DEMO_KEY = 'tagline.demo.v1'

function readDemoMode(): boolean {
  try {
    return localStorage.getItem(DEMO_KEY) === 'on'
  } catch {
    return false
  }
}

/**
 * Phase 8: demo-mode indicator for the command board.
 *
 * The video needs the network state to be unmissable on screen. This is a
 * presentation aid only — it reads the same `navigator.onLine` the router uses,
 * so it can never claim a connection the app does not have.
 */
export default function DemoMode() {
  const online = useOnline()
  const [enabled, setEnabled] = useState(readDemoMode)

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_KEY, enabled ? 'on' : 'off')
    } catch {
      // Private mode — the toggle still works for this session.
    }
  }, [enabled])

  return (
    <section aria-label="Demo mode" className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-200">Demo mode</h2>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => setEnabled((current) => !current)}
          className={`relative h-6 w-11 rounded-full transition ${
            enabled ? 'bg-sky-500' : 'bg-slate-700'
          }`}
        >
          <span className="sr-only">Show the network indicator</span>
          <span
            aria-hidden="true"
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${
              enabled ? 'left-[1.375rem]' : 'left-0.5'
            }`}
          />
        </button>
      </div>

      {enabled ? (
        <div
          className={`mt-3 rounded-lg px-3 py-4 text-center ${
            online ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40' : 'bg-amber-500/15 ring-1 ring-amber-500/40'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
            Network
          </div>
          <div
            className={`text-2xl font-black tracking-tight ${
              online ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {online ? 'ONLINE' : 'OFFLINE'}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            This tab. Medics keep tagging offline; the board fills in when they reconnect.
          </p>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          Shows a large NETWORK: ONLINE/OFFLINE indicator for the demo video.
        </p>
      )}
    </section>
  )
}
