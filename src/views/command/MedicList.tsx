import { usePatients } from '../../data/usePatients.ts'
import { medicSummaries } from './boardStats.ts'

function relative(timestamp: number): string {
  if (!timestamp) return 'never'
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.round(minutes / 60)}h ago`
}

/** Phase 6: one row per medic, most recently active first. */
export default function MedicList() {
  const patients = usePatients()
  const medics = medicSummaries(patients)

  return (
    <section aria-label="Medics" className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-200">Medics</h2>
        <span className="text-xs text-slate-500">{medics.length}</span>
      </div>

      {medics.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">No medics have tagged anyone yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {medics.map((medic) => (
            <li key={medic.medicId} className="flex items-center justify-between text-xs">
              <span className="font-mono text-slate-300">{medic.medicId.slice(-6)}</span>
              <span className="text-slate-400">
                {medic.count} tag{medic.count === 1 ? '' : 's'} · {medic.onScene} on scene ·{' '}
                {relative(medic.lastAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
