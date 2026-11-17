import { useState } from 'react'
import { Link } from 'react-router-dom'
import { prepareOnDeviceModel } from '../../ai/capability.ts'
import CategoryChip from '../../components/CategoryChip.tsx'
import SyncStatus from '../../components/SyncStatus.tsx'
import { getIncident } from '../../data/incidents.ts'
import { getMedic } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'

export default function MedicHome() {
  const incident = getIncident()
  const medic = getMedic()
  const patients = usePatients()
  const mine = patients.filter((patient) => patient.medicId === medic.uid)

  const [aiStatus, setAiStatus] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)

  async function handlePrepare() {
    setPreparing(true)
    setProgress(null)
    try {
      const availability = await prepareOnDeviceModel(setProgress)
      setAiStatus(
        availability === 'available'
          ? 'On-device AI ready — tagging works with no network.'
          : availability === 'downloadable' || availability === 'downloading'
            ? 'On-device model is still downloading. Keep this tab open and try again.'
            : 'On-device AI unavailable — cloud or rules will be used.',
      )
    } finally {
      setPreparing(false)
      setProgress(null)
    }
  }

  return (
    <main id="main" className="mx-auto flex min-h-full max-w-md flex-col gap-6 px-5 py-6">
      <header className="flex items-center justify-between">
        <Link to="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Tagline
        </Link>
        <SyncStatus />
      </header>

      <div>
        <h1 className="text-2xl font-bold text-white">{incident.name}</h1>
        <p className="mt-1 text-sm text-slate-400">
          Incident {incident.code} · {medic.shortId}
        </p>
      </div>

      <Link
        to="/medic/tag"
        className="rounded-2xl bg-red-600 py-8 text-center text-2xl font-black text-white active:scale-95"
      >
        + Tag patient
      </Link>

      <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-700">
        <button
          type="button"
          onClick={handlePrepare}
          disabled={preparing}
          className="w-full rounded-xl bg-slate-800 py-3 text-sm font-bold text-white ring-1 ring-slate-600 active:scale-95 disabled:opacity-50"
        >
          {preparing ? 'Checking…' : 'Prepare offline AI'}
        </button>
        {preparing && progress !== null && (
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-700"
            role="progressbar"
            aria-label="On-device model download"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div
              className="h-full rounded-full bg-sky-500 transition-[width] duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500" role="status">
          {aiStatus ?? 'Downloads the on-device model so tagging works with no network.'}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-300">My patients ({mine.length})</h2>
          <Link to="/medic/patients" className="text-sm font-semibold text-sky-400 hover:underline">
            View all
          </Link>
        </div>

        {mine.length === 0 ? (
          <p className="rounded-xl bg-slate-900 p-4 text-sm text-slate-500 ring-1 ring-slate-700">
            No patients tagged yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {mine
              .slice(-3)
              .reverse()
              .map((patient) => (
                <li
                  key={patient.id}
                  className="flex items-center justify-between rounded-xl bg-slate-900 p-3 ring-1 ring-slate-700"
                >
                  <span className="font-mono text-sm text-slate-300">{patient.tagNumber}</span>
                  <CategoryChip category={patient.category} />
                </li>
              ))}
          </ul>
        )}
      </section>
    </main>
  )
}
