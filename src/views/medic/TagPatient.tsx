import { Link } from 'react-router-dom'

/** Phase 5: note/voice → extraction → rules → huge colored result card → confirm. */
export default function TagPatient() {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col gap-6 px-5 py-8">
      <Link to="/medic" className="text-sm text-slate-400 hover:text-slate-200">
        ← Medic
      </Link>
      <h1 className="text-2xl font-bold text-white">Tag patient</h1>
      <p className="text-sm text-slate-400">Scaffold only — implemented in Phase 5.</p>
    </main>
  )
}
