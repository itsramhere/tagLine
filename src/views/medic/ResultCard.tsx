import Card from '../../components/Card.tsx'
import CategoryMark from '../../components/CategoryMark.tsx'
import RouteBadge from '../../components/RouteBadge.tsx'
import BigButton from '../../components/BigButton.tsx'
import { STRINGS } from '../../strings.ts'
import type { Category, InferenceRoute } from '../../triage/types.ts'

export interface ResultCardProps {
  tagNumber: string
  category: Category
  reasonPath: string[]
  route: InferenceRoute
  latencyMs?: number
  aiCategory?: Category | null
  onConfirm: () => void
  onChangeAnswers: () => void
  busy?: boolean
}

export default function ResultCard({
  tagNumber,
  category,
  reasonPath,
  route,
  latencyMs,
  aiCategory,
  onConfirm,
  onChangeAnswers,
  busy = false,
}: ResultCardProps) {
  const showReviewWarning = aiCategory && aiCategory !== category
  const aiCategoryWord = aiCategory ? STRINGS.categories[aiCategory] : ''

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Muted line */}
      <div className="text-[15px] text-muted">
        {STRINGS.tagFlow.tagStepOf(tagNumber, 3, 3)}
      </div>

      {/* 2. CategoryMark size="xl" with Priority line below */}
      <div className="py-2">
        <CategoryMark category={category} size="xl" showWord showPriority />
      </div>

      {/* 3. Card titled "Why" */}
      <Card title={STRINGS.tagFlow.whyTitle}>
        <div className="text-text leading-relaxed">
          {reasonPath.length > 0 ? (
            <>
              {reasonPath.slice(0, -1).map((step, i) => (
                <span key={i} className="text-muted">
                  {step} <span className="text-line mx-1">→</span>{' '}
                </span >
              ))}
              <b className="font-semibold text-text">{reasonPath[reasonPath.length - 1]}</b>
            </>
          ) : (
            <span className="text-muted">No protocol path recorded</span>
          )}
        </div>
      </Card>

      {/* 4. Card titled "Where the AI ran" */}
      <Card title={STRINGS.tagFlow.whereAiRanTitle}>
        <div className="flex flex-col gap-1.5">
          <RouteBadge route={route} latencyMs={latencyMs} />
          <div className="text-sm text-muted">
            {STRINGS.routes.protocolDisclaimer}
          </div>
        </div>
      </Card>

      {/* 5. Flagged for review warning card if AI & rules disagreed */}
      {showReviewWarning && (
        <Card warn>
          <div className="font-medium text-warn">
            {STRINGS.tagFlow.flaggedForReview(aiCategoryWord)}
          </div>
        </Card>
      )}

      {/* 6. Bottom actions */}
      <div className="mt-4 flex flex-col gap-3 pt-2">
        <BigButton variant="primary" onClick={onConfirm} disabled={busy}>
          {busy ? STRINGS.common.loading : STRINGS.tagFlow.confirmTag}
        </BigButton>
        <BigButton variant="ghost" onClick={onChangeAnswers} disabled={busy}>
          {STRINGS.tagFlow.changeAnswers}
        </BigButton>
      </div>
    </div>
  )
}
