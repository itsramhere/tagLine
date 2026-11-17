import { usePatients } from '../../data/usePatients.ts'
import type { InferenceRoute } from '../../triage/types.ts'
import { routeStats } from './boardStats.ts'

const LABELS: Record<InferenceRoute, { icon: string; text: string; bar: string }> = {
  ON_DEVICE: { icon: '⚡', text: 'On-device', bar: 'bg-emerald-400' },
  CLOUD: { icon: '☁', text: 'Cloud', bar: 'bg-sky-400' },
  RULES_ONLY: { icon: '⚙', text: 'Rules only', bar: 'bg-slate-400' },
}

/**
 * Phase 6: aggregated route stats, e.g. "62% on-device · 30% cloud · 8%
 * rules-only". Derived from the patients themselves, so it survives a reload
 * and is identical in every tab.
 */
export default function RoutingStats() {
  const patients = usePatients()
  const stats = routeStats(patients)

  return (
    <section
      aria-label="Inference routing statistics"
      className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-200">Where the AI ran</h2>
        <span className="text-xs text-slate-500">
          {stats.total} tag{stats.total === 1 ? '' : 's'}
        </span>
      </div>

      {stats.total === 0 ? (
        <p className="mt-2 text-xs text-slate-500">No tags yet.</p>
      ) : (
        <>
          <div
            className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-800"
            role="img"
            aria-label={Object.entries(stats.percentages)
              .map(([route, pct]) => `${pct}% ${LABELS[route as InferenceRoute].text}`)
              .join(', ')}
          >
            {(Object.keys(LABELS) as InferenceRoute[]).map((route) =>
              stats.percentages[route] > 0 ? (
                <div
                  key={route}
                  className={LABELS[route].bar}
                  style={{ width: `${stats.percentages[route]}%` }}
                />
              ) : null,
            )}
          </div>

          <ul className="mt-3 space-y-1.5">
            {(Object.keys(LABELS) as InferenceRoute[]).map((route) => (
              <li key={route} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span aria-hidden="true">{LABELS[route].icon}</span>
                  {LABELS[route].text}
                </span>
                <span className="tabular-nums text-slate-400">
                  {stats.percentages[route]}% · {stats.counts[route]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
