import { CATEGORY_LABEL, CATEGORY_ORDER, type Category } from '../../triage/types.ts'
import { usePatients } from '../../data/usePatients.ts'
import { countPatients } from './boardStats.ts'

/** Color is never the only signal: every tile carries a label and an icon. */
const STYLES: Record<Category, { icon: string; className: string }> = {
  RED: { icon: '▲', className: 'bg-red-600 text-white' },
  YELLOW: { icon: '◆', className: 'bg-yellow-400 text-slate-950' },
  GREEN: { icon: '●', className: 'bg-green-600 text-white' },
  BLACK: { icon: '✕', className: 'bg-slate-800 text-slate-100 ring-1 ring-slate-600' },
}

/** Phase 6: large RED / YELLOW / GREEN / BLACK counts, total, transported. */
export default function CountsBar() {
  const patients = usePatients()
  const counts = countPatients(patients)

  return (
    <section aria-label="Casualty counts" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {CATEGORY_ORDER.map((category) => {
        const style = STYLES[category]
        return (
          <div
            key={category}
            className={`rounded-xl p-4 ${style.className}`}
            aria-label={`${counts.byCategory[category]} ${CATEGORY_LABEL[category]}`}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide opacity-80">
              <span aria-hidden="true">{style.icon}</span>
              {category}
            </div>
            <div className="mt-1 text-4xl font-black leading-none tabular-nums">
              {counts.byCategory[category]}
            </div>
            <div className="mt-1 truncate text-[11px] font-medium opacity-75">
              {CATEGORY_LABEL[category]}
            </div>
          </div>
        )
      })}

      <div
        className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700"
        aria-label={`${counts.total} patient${counts.total === 1 ? '' : 's'} total`}
      >
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</div>
        <div className="mt-1 text-4xl font-black leading-none text-white tabular-nums">
          {counts.total}
        </div>
        <div className="mt-1 text-[11px] font-medium text-slate-500">
          {counts.onScene} on scene
        </div>
      </div>

      <div
        className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700"
        aria-label={`${counts.transported} transported`}
      >
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Transported
        </div>
        <div className="mt-1 text-4xl font-black leading-none text-sky-300 tabular-nums">
          {counts.transported}
        </div>
        <div className="mt-1 text-[11px] font-medium text-slate-500">
          {counts.needsReview} to review
        </div>
      </div>
    </section>
  )
}
