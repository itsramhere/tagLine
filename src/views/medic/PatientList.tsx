import { Link } from 'react-router-dom'

/** Phase 5: the medic's own tagged patients, with re-triage. */
export default function PatientList() {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-6 px-5 py-8">
      <Link to="/medic" className="text-sm text-slate-400 hover:text-slate-200">
        ← Medic
      </Link>
      <h1 className="text-2xl font-bold text-white">My patients</h1>
      <p className="text-sm text-slate-400">Scaffold only — implemented in Phase 5.</p>
    </main>
  )
}
