import RouteBadge from '../../components/RouteBadge.tsx'
import { CATEGORY_LABEL, type Category, type InferenceRoute } from '../../triage/types.ts'

const STYLES: Record<Category, { bg: string; text: string; icon: string }> = {
  RED: { bg: 'bg-red-600', text: 'text-white', icon: '▲' },
  YELLOW: { bg: 'bg-yellow-400', text: 'text-slate-950', icon: '◆' },
  GREEN: { bg: 'bg-green-600', text: 'text-white', icon: '●' },
  BLACK: { bg: 'bg-slate-800', text: 'text-slate-100', icon: '✕' },
}

interface Props {
  category: Category
  reasonPath: string[]
  route: InferenceRoute
  confirmLabel: string
  onConfirm: () => void
  onStartOver: () => void
  /** Set when the AI's own reading disagreed with the rules engine. */
  warning?: string | null
}

/** The huge colored result card — the thing the medic reads at arm's length. */
export default function ResultCard({
  category,
  reasonPath,
  route,
  confirmLabel,
  onConfirm,
  onStartOver,
  warning = null,
}: Props) {
  const style = STYLES[category]

  return (
    <div className="flex flex-col gap-4">
      <div
        role="status"
        aria-live="assertive"
        aria-label={`Triage result: ${category}, ${CATEGORY_LABEL[category]}`}
        className={`rounded-3xl p-6 ${style.bg} ${style.text}`}
      >
        <div className="flex items-center gap-4">
          <span className="text-5xl leading-none" aria-hidden="true">
            {style.icon}
          </span>
          <div>
            <div className="text-5xl font-black leading-none tracking-tight">{category}</div>
            <div className="mt-1 text-sm font-semibold opacity-80">{CATEGORY_LABEL[category]}</div>
          </div>
        </div>

        <ol className="mt-5 space-y-1 text-sm font-medium">
          {reasonPath.map((line, index) => (
            <li key={`${index}-${line}`} className="opacity-90">
              · {line}
            </li>
          ))}
        </ol>
      </div>

      {warning && (
        <p
          role="status"
          className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-300 ring-1 ring-amber-500/30"
        >
          {warning} — flagged for command review.
        </p>
      )}

      <div className="flex items-center justify-between">
        <RouteBadge route={route} />
        <span className="text-xs text-slate-500">Rules engine decided</span>
      </div>

      <button
        type="button"
        onClick={onConfirm}
        className="rounded-2xl bg-sky-600 py-6 text-2xl font-black text-white active:scale-95"
      >
        {confirmLabel}
      </button>

      <button
        type="button"
        onClick={onStartOver}
        className="rounded-xl py-3 text-sm font-semibold text-slate-400 hover:text-slate-200"
      >
        Start over
      </button>
    </div>
  )
}
