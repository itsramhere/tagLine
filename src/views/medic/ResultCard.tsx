import BigButton from '../../components/BigButton.tsx'
import { CategoryShape } from '../../components/icons.tsx'
import { STRINGS } from '../../strings.ts'
import type { Category } from '../../triage/types.ts'

export interface ResultCardProps {
  tagNumber: string
  /** HH:MM, shown next to the tag number. */
  time: string
  category: Category
  reasonPath: string[]
  onConfirm: () => void
  onChangeAnswers: () => void
  busy?: boolean
  confirmed?: boolean
}

const BORDER: Record<Category, string> = {
  RED: 'border-t-red',
  YELLOW: 'border-t-yellow',
  GREEN: 'border-t-green',
  BLACK: 'border-t-black',
}

const COLOR: Record<Category, string> = {
  RED: 'text-t-red',
  YELLOW: 'text-t-yellow',
  GREEN: 'text-t-green',
  BLACK: 'text-t-black',
}

export default function ResultCard({
  tagNumber,
  time,
  category,
  reasonPath,
  onConfirm,
  onChangeAnswers,
  busy = false,
  confirmed = false,
}: ResultCardProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`mb-[22px] border-l-[10px] py-1.5 pl-6 ${BORDER[category]}`}>
        <div className="mono text-[15px] text-muted">
          {tagNumber} · {time}
        </div>
        <div
          role="status"
          aria-label={STRINGS.tagFlow.resultStatus(STRINGS.categories[category])}
          className={`my-1.5 flex items-center gap-4 text-[72px] font-extrabold leading-none tracking-[-0.03em] ${COLOR[category]}`}
        >
          <CategoryShape category={category} className="h-[72px] w-[72px]" />
          {STRINGS.categories[category]}
        </div>
        <div className="text-[18px]">{STRINGS.categorySub[category]}</div>
      </div>

      <div className="text-[17px] leading-[1.7]">
        {reasonPath.length > 0 ? (
          <ol className="list-decimal pl-[22px] marker:text-muted">
            {reasonPath.map((step, index) => (
              <li
                key={`${index}-${step}`}
                className={index === reasonPath.length - 1 ? 'font-bold' : undefined}
              >
                {step}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">{STRINGS.tagFlow.noPath}</p>
        )}
      </div>

      <div className="mt-auto flex items-center gap-3 pt-6">
        <BigButton
          variant="primary"
          kbd="Enter"
          onClick={onConfirm}
          disabled={busy || confirmed}
        >
          {busy ? STRINGS.common.loading : STRINGS.tagFlow.confirmTag}
        </BigButton>
        <BigButton variant="ghost" onClick={onChangeAnswers} disabled={busy || confirmed}>
          {STRINGS.tagFlow.changeAnswers}
        </BigButton>
      </div>
    </div>
  )
}
