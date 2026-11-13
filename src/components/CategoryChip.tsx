import type { Category } from '../triage/types.ts'
import { CATEGORY_LABEL } from '../triage/types.ts'

/** Color is never the only signal: every chip carries a label and an icon. */
const STYLES: Record<Category, { icon: string; className: string }> = {
  RED: { icon: '▲', className: 'bg-red-600 text-white' },
  YELLOW: { icon: '◆', className: 'bg-yellow-400 text-slate-950' },
  GREEN: { icon: '●', className: 'bg-green-600 text-white' },
  BLACK: { icon: '✕', className: 'bg-slate-800 text-slate-200 ring-1 ring-slate-600' },
}

export default function CategoryChip({ category }: { category: Category }) {
  const { icon, className } = STYLES[category]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${className}`}
    >
      <span aria-hidden="true">{icon}</span>
      {category}
      <span className="font-medium normal-case opacity-80">{CATEGORY_LABEL[category]}</span>
    </span>
  )
}
