import { CATEGORY_ORDER } from '../../triage/types.ts'

/** Phase 6: large RED / YELLOW / GREEN / BLACK counts, total, transported. */
export default function CountsBar() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {CATEGORY_ORDER.map((category) => (
        <div key={category} className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {category}
          </div>
          <div className="text-3xl font-black text-white">0</div>
        </div>
      ))}
      <div className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</div>
        <div className="text-3xl font-black text-white">0</div>
      </div>
    </div>
  )
}
