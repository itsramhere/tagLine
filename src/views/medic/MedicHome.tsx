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

  async function handlePrepare() {
    setPreparing(true)
    try {
      const availability = await prepareOnDeviceModel()
      setAiStatus(
        availability === 'available'
          ? 'On-device AI ready.'
          : availability === 'downloadable' || availability === 'downloading'
            ? 'On-device model is downloading…'
            : 'On-device AI unavailable — cloud or rules will be used.',
      )
    } finally {
      setPreparing(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-6 px-5 py-6">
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
        <p className="mt-2 text-xs text-slate-500">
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
