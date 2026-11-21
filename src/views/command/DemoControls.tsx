import { useEffect, useState } from 'react'
import { DEMO_PATIENT_COUNT, seedDemoIncident } from '../../data/demoSeed.ts'
import { clearPatients } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { useOnline } from '../../hooks/useOnline.ts'
import { STRINGS } from '../../strings.ts'

const DEMO_KEY = 'tagline.demo.v1'

function readDemoMode(): boolean {
  try {
    return localStorage.getItem(DEMO_KEY) === 'on'
  } catch {
    return false
  }
}

export default function DemoControls() {
  const patients = usePatients()
  const online = useOnline()
  const [message, setMessage] = useState<string | null>(null)
  const [demoMode, setDemoMode] = useState(readDemoMode)

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_KEY, demoMode ? 'on' : 'off')
    } catch {
      // Ignore localStorage error
    }
  }, [demoMode])

  function handleSeed() {
    const result = seedDemoIncident()
    setMessage(
      result.skipped
        ? 'Board already has patients — reset first to re-seed.'
        : `Loaded ${result.seeded} demo casualties.`,
    )
  }

  function handleReset() {
    clearPatients()
    setMessage('Local store cleared.')
  }

  return (
    <details className="relative">
      <summary className="cursor-pointer text-[15px] text-muted select-none hover:text-text focus-visible:outline-2 focus-visible:outline-focus">
        {STRINGS.command.demoControls}
      </summary>

      <div className="absolute right-0 top-full z-50 mt-2 flex w-72 flex-col gap-3 border border-line bg-raise p-4 text-[13px] text-text">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <span className="font-semibold">Demo data</span>
          <span className="text-muted">{patients.length} patients</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSeed}
            className="h-9 flex-1 cursor-pointer border border-line2 px-2.5 font-semibold hover:bg-bg"
          >
            Load Route 9 demo
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="h-9 cursor-pointer border border-line2 px-2.5 font-semibold text-muted hover:bg-bg hover:text-text"
          >
            Reset
          </button>
        </div>

        {message && (
          <p className="leading-tight text-muted" role="status">
            {message}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-line pt-2">
          <span className="text-muted">Network indicator</span>
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            onClick={() => setDemoMode((m) => !m)}
            className={`relative h-5 w-9 cursor-pointer border border-line2 transition-colors ${
              demoMode ? 'bg-text' : 'bg-transparent'
            }`}
          >
            <span className="sr-only">Toggle demo network indicator</span>
            <span
              aria-hidden="true"
              className={`absolute top-0.5 h-3.5 w-3.5 transition-transform ${
                demoMode ? 'translate-x-[18px] bg-bg' : 'translate-x-0.5 bg-muted'
              }`}
            />
          </button>
        </div>

        {demoMode && (
          <div className="mono border border-line bg-bg p-2 text-center text-muted">
            {online ? 'NETWORK: ONLINE' : 'NETWORK: OFFLINE'}
          </div>
        )}

        <p className="text-[12px] text-muted">
          {DEMO_PATIENT_COUNT} fictional casualties around the incident center.
        </p>
      </div>
    </details>
  )
}
