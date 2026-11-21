import { useState } from 'react'
import CategoryMark from '../../components/CategoryMark.tsx'
import { getMedic } from '../../data/localStore.ts'
import { acceptReview, overrideCategory } from '../../data/patients.ts'
import { usePatients } from '../../data/usePatients.ts'
import { CATEGORY_ORDER, type Category } from '../../triage/types.ts'
import { reviewPatients } from './boardStats.ts'

/** Phase 6: patients flagged `needsReview`, with accept/override controls. */
export default function ReviewQueue() {
  const patients = usePatients()
  const medic = getMedic()
  const queue = reviewPatients(patients)
  const [overriding, setOverriding] = useState<string | null>(null)

  function override(id: string, category: Category) {
    overrideCategory(id, category, medic.uid)
    setOverriding(null)
  }

  return (
    <section
      aria-label="Review queue"
      className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-200">Review queue</h2>
        <span className="text-xs text-slate-500">{queue.length}</span>
      </div>

      {queue.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          Empty. Patients land here when the AI's reading disagrees with the rules engine.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {queue.map((patient) => (
            <li key={patient.id} className="rounded-lg bg-slate-950/60 p-3 ring-1 ring-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm text-slate-300">{patient.tagNumber}</span>
                <CategoryMark category={patient.category} size="sm" />
              </div>

              <p className="mt-2 text-xs text-amber-300">
                {patient.aiCategory
                  ? `AI read ${patient.aiCategory}, rules decided ${patient.category}`
                  : 'Flagged for review'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {patient.rulesReasonPath.at(-1) ?? 'No reason recorded'}
              </p>

              {overriding === patient.id ? (
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {CATEGORY_ORDER.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => override(patient.id, category)}
                      className="rounded bg-slate-700 py-2 text-xs font-bold text-white active:scale-95"
                      aria-label={`Override to ${category}`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => acceptReview(patient.id)}
                    className="flex-1 rounded bg-emerald-600 py-2 text-xs font-bold text-white active:scale-95"
                  >
                    Accept rules
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverriding(patient.id)}
                    className="flex-1 rounded bg-slate-700 py-2 text-xs font-bold text-white active:scale-95"
                  >
                    Override
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
