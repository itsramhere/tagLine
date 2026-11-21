import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import { CATEGORY_LABEL, CATEGORY_ORDER } from '../../triage/types.ts'
import { countPatients } from './boardStats.ts'

/** Four cells, one per category: label, count, how many still need transport. */
export default function CountsBar() {
  const patients = usePatients()
  const counts = countPatients(patients)

  return (
    <section aria-label="Casualty scoreboard" className="grid grid-cols-2 border border-line sm:grid-cols-4">
      {CATEGORY_ORDER.map((category) => {
        const waiting = patients.filter(
          (patient) => patient.category === category && patient.status === 'ON_SCENE',
        ).length

        return (
          <div
            key={category}
            aria-label={`${counts.byCategory[category]} ${CATEGORY_LABEL[category]}`}
            className="border-b border-line px-4 py-3.5 odd:border-r sm:border-b-0 sm:border-r sm:px-5 sm:py-4 sm:last:border-r-0"
          >
            <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
              {STRINGS.categories[category]}
            </div>
            <div className="mt-1.5 text-[36px] font-bold leading-none tabular-nums sm:text-[44px]">
              {counts.byCategory[category]}
            </div>
            <div className="mt-1.5 text-[14px] text-muted">
              {waiting > 0 ? STRINGS.command.waitingForTransport(waiting) : '—'}
            </div>
          </div>
        )
      })}
    </section>
  )
}
