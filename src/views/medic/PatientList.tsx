import { Link } from 'react-router-dom'
import CategoryChip from '../../components/CategoryChip.tsx'
import SyncStatus from '../../components/SyncStatus.tsx'
import { getMedic } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'

export default function PatientList() {
  const medic = getMedic()
  const patients = usePatients()
  const mine = patients.filter((patient) => patient.medicId === medic.uid)

  return (
    <main id="main" className="mx-auto flex min-h-full max-w-md flex-col gap-5 px-5 py-6">
      <header className="flex items-center justify-between">
        <Link to="/medic" className="text-sm text-slate-400 hover:text-slate-200">
          ← Medic
        </Link>
        <SyncStatus />
      </header>

      <h1 className="text-2xl font-bold text-white">My patients ({mine.length})</h1>

      {mine.length === 0 ? (
        <p className="rounded-xl bg-slate-900 p-4 text-sm text-slate-500 ring-1 ring-slate-700">
          No patients tagged yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {[...mine].reverse().map((patient) => (
            <li key={patient.id} className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm text-slate-300">{patient.tagNumber}</span>
                <CategoryChip category={patient.category} />
              </div>

              <p className="mt-2 text-xs text-slate-500">
                {patient.rulesReasonPath.at(-1) ?? 'No reason recorded'}
              </p>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  {patient.history.length} record{patient.history.length === 1 ? '' : 's'}
                </span>
                <Link
                  to={`/medic/tag?retriage=${patient.id}`}
                  className="text-sm font-semibold text-sky-400 hover:underline"
                >
                  Re-triage →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
