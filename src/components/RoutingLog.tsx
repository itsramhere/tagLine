import { getRoutingLog } from '../ai/router.ts'

/**
 * Phase 4/6: collapsible panel showing where each AI call ran. Very visible in
 * the demo video.
 */
export default function RoutingLog() {
  const entries = getRoutingLog()
  return (
    <details className="rounded-lg bg-slate-900/70 p-3 ring-1 ring-slate-700">
      <summary className="cursor-pointer text-sm font-semibold text-slate-200">
        Routing log ({entries.length})
      </summary>
      <ul className="mt-2 space-y-1 text-xs text-slate-400">
        {entries.length === 0 && <li>No AI calls yet.</li>}
        {entries.map((entry, index) => (
          <li key={`${entry.at}-${index}`}>
            {entry.task} → {entry.route} · {entry.latencyMs} ms
          </li>
        ))}
      </ul>
    </details>
  )
}
