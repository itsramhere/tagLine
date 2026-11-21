import { useEffect, useState } from 'react'
import { getMedic } from '../../data/localStore.ts'
import { acceptReview, overrideCategory } from '../../data/patients.ts'
import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import { CATEGORY_ORDER, type Category } from '../../triage/types.ts'
import { medicSummaries, reviewPatients } from './boardStats.ts'

function relative(timestamp: number): string {
  if (!timestamp) return 'never'
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000))
  if (seconds < 60) return STRINGS.command.syncedJustNow
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return STRINGS.command.syncedMinAgo(minutes)
  return `${Math.round(minutes / 60)}h ago`
}

export default function AttentionRail() {
  const patients = usePatients()
  const currentMedic = getMedic()
  const reviewQueue = reviewPatients(patients)
  const medics = medicSummaries(patients)
  const [overridingId, setOverridingId] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10000)
    return () => window.clearInterval(timer)
  }, [])

  const quietMedics = medics.filter((m) => now - m.lastAt > 5 * 60 * 1000)

  function handleOverride(id: string, category: Category) {
    overrideCategory(id, category, currentMedic.uid)
    setOverridingId(null)
  }

  const hasItems = reviewQueue.length > 0 || quietMedics.length > 0

  return (
    <aside
      aria-label={STRINGS.command.needsAttention}
      className="flex min-h-0 flex-col border-t border-line lg:border-t-0 lg:border-l"
    >
      <h3 className="border-b border-line px-4 py-3.5 text-[14px] font-semibold text-muted">
        {STRINGS.command.needsAttention}
      </h3>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {!hasItems ? (
          <p className="px-4 py-4 text-[15px] text-muted">{STRINGS.command.allClear}</p>
        ) : (
          <>
            {reviewQueue.map((patient) => {
              const aiCat = patient.aiCategory
                ? STRINGS.categories[patient.aiCategory]
                : 'Unknown'
              const protoCat = STRINGS.categories[patient.category]

              return (
                <div key={patient.id} className="border-b border-line px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono text-[14px] font-semibold">{patient.tagNumber}</span>
                    <span className="text-[13px] font-semibold text-warn">
                      {STRINGS.command.aiDisagrees}
                    </span>
                  </div>
                  <p className="mt-1 text-[15px] text-muted">
                    {STRINGS.command.aiDisagreement(aiCat, protoCat)}
                  </p>

                  {overridingId === patient.id ? (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      {CATEGORY_ORDER.map((category) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => handleOverride(patient.id, category)}
                          className="h-9 cursor-pointer border border-line2 text-[14px] font-bold hover:bg-raise"
                          aria-label={`Override to ${STRINGS.categories[category]}`}
                        >
                          {STRINGS.categories[category]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => acceptReview(patient.id)}
                        className="h-9 cursor-pointer border border-text bg-text px-3 text-[14px] font-bold text-bg hover:opacity-90"
                      >
                        {STRINGS.command.acceptRules}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOverridingId(patient.id)}
                        className="h-9 cursor-pointer border border-line2 px-3 text-[14px] font-bold hover:bg-raise"
                      >
                        {STRINGS.command.overrideEllipsis}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}

            {quietMedics.map((m) => {
              const minutesQuiet = Math.floor((now - m.lastAt) / 60000)
              const idShort = m.medicId.slice(-6)
              return (
                <div key={m.medicId} className="border-b border-line px-4 py-3.5">
                  <b className="block text-[15px] font-semibold">
                    {STRINGS.command.medicQuiet(idShort, minutesQuiet)}
                  </b>
                  <span className="mt-0.5 block text-[14px] text-muted">
                    {STRINGS.command.lastTagAt(relative(m.lastAt))}
                  </span>
                </div>
              )
            })}
          </>
        )}
      </div>

      <details className="border-t border-line px-4 py-3">
        <summary className="cursor-pointer text-[14px] font-semibold text-muted select-none hover:text-text">
          {STRINGS.command.allMedics(medics.length)}
        </summary>
        <ul className="mt-2 flex flex-col gap-1.5 text-[14px] text-muted">
          {medics.map((m) => (
            <li key={m.medicId} className="mono flex items-center justify-between">
              <span>{m.medicId.slice(-6)}</span>
              <span>
                {m.count} tag{m.count === 1 ? '' : 's'} · {relative(m.lastAt)}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </aside>
  )
}
