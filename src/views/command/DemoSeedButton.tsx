import { useState } from 'react'
import { clearPatients } from '../../data/localStore.ts'
import { DEMO_PATIENT_COUNT, seedDemoIncident } from '../../data/demoSeed.ts'
import { usePatients } from '../../data/usePatients.ts'

/**
 * Phase 9: load the "Route 9 bus collision" demo incident into the local store.
 *
 * Safe to press twice — the seed refuses to double up unless it is reset first.
 */
export default function DemoSeedButton() {
  const patients = usePatients()
  const [message, setMessage] = useState<string | null>(null)

  function seed() {
    const result = seedDemoIncident()
    setMessage(
      result.skipped
        ? 'Board already has patients — reset first to re-seed.'
        : `Loaded ${result.seeded} demo casualties.`,
    )
  }

  function reset() {
    clearPatients()
    setMessage('Local store cleared.')
  }

  return (
    <section aria-label="Demo data" className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-200">Demo data</h2>
        <span className="text-xs text-slate-500">{patients.length} patients</span>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={seed}
          className="flex-1 rounded-lg bg-sky-600 py-2 text-xs font-bold text-white active:scale-95"
        >
          Load Route 9 demo
        </button>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-slate-700 px-3 py-2 text-xs font-bold text-white active:scale-95"
        >
          Reset
        </button>
      </div>

      <p className="mt-2 text-xs text-slate-500" role="status" aria-live="polite">
        {message ?? `${DEMO_PATIENT_COUNT} fictional casualties around the incident centre.`}
      </p>
    </section>
  )
}
