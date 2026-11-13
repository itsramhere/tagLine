import type { InferenceRoute } from '../triage/types.ts'

const LABELS: Record<InferenceRoute, { icon: string; text: string; className: string }> = {
  ON_DEVICE: {
    icon: '⚡',
    text: 'On-device · Gemini Nano',
    className: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  },
  CLOUD: {
    icon: '☁',
    text: 'Cloud · Gemini',
    className: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  },
  RULES_ONLY: {
    icon: '⚙',
    text: 'Rules only (offline)',
    className: 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
  },
}

export default function RouteBadge({ route }: { route: InferenceRoute }) {
  const { icon, text, className } = LABELS[route]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${className}`}
    >
      <span aria-hidden="true">{icon}</span>
      {text}
    </span>
  )
}
