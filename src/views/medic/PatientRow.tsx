import { Link } from 'react-router-dom'
import { STRINGS } from '../../strings.ts'
import type { Category, Patient } from '../../triage/types.ts'
import { clockTime } from './tagHelpers.ts'

const CATEGORY_TEXT: Record<Category, string> = {
  RED: 'text-t-red',
  YELLOW: 'text-t-yellow',
  GREEN: 'text-t-green',
  BLACK: 'text-t-black',
}

/** One patient line: category word, tag and note, arrow. */
export default function PatientRow({
  patient,
  overdueByMin,
}: {
  patient: Patient
  overdueByMin?: number
}) {
  return (
    <Link
      to={`/medic/tag?retriage=${patient.id}`}
      className="grid grid-cols-[92px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-[18px] hover:bg-raise focus-visible:outline-2 focus-visible:outline-focus sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:gap-5"
    >
      <span className={`text-[17px] font-bold sm:text-[20px] ${CATEGORY_TEXT[patient.category]}`}>
        {STRINGS.categories[patient.category]}
      </span>
      <span className="min-w-0">
        <span className="mono block text-[15px] text-muted">
          {patient.tagNumber} · {clockTime(patient.createdAtClient)}
        </span>
        {overdueByMin !== undefined && (
          <span className="mono block text-[13px] text-warn">
            {STRINGS.command.recheckOverdue(overdueByMin)}
          </span>
        )}
        <span className="block truncate text-[15px] text-muted">{patient.note || '—'}</span>
      </span>
      <span aria-hidden="true" className="text-[18px] text-muted">
        →
      </span>
    </Link>
  )
}
