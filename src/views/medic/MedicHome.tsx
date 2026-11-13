import { Link } from 'react-router-dom'
import SyncStatus from '../../components/SyncStatus.tsx'

/** Phase 5: incident name, big "+ Tag patient", "Prepare offline AI", sync status. */
export default function MedicHome() {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-6 px-5 py-8">
      <header className="flex items-center justify-between">
        <Link to="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Tagline
        </Link>
        <SyncStatus />
      </header>

      <h1 className="text-2xl font-bold text-white">Medic view</h1>
      <p className="text-sm text-slate-400">
        Scaffold only — the tagging flow lands in Phase 5.
      </p>

      <Link
        to="/medic/tag"
        className="rounded-2xl bg-red-600 px-6 py-8 text-center text-2xl font-black text-white"
      >
        + Tag patient
      </Link>
    </main>
  )
}
