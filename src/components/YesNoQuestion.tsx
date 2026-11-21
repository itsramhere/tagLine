import { STRINGS } from '../strings.ts'

export interface YesNoQuestionProps {
  question: string
  onAnswer: (answer: boolean) => void
  onReadAloud?: () => void
}

export default function YesNoQuestion({
  question,
  onAnswer,
  onReadAloud,
}: YesNoQuestionProps) {
  const handleReadAloud = () => {
    if (onReadAloud) {
      onReadAloud()
      return
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(question)
      window.speechSynthesis.speak(utterance)
    }
  }

  return (
    <div className="flex flex-col gap-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-[22px] font-semibold text-text leading-snug">
          {question}
        </h2>
        <button
          type="button"
          onClick={handleReadAloud}
          className="shrink-0 text-sm font-medium text-muted hover:text-text cursor-pointer underline underline-offset-4 py-1"
          aria-label={STRINGS.tagFlow.readAloud}
        >
          {STRINGS.tagFlow.readAloud}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onAnswer(true)}
          className="min-h-[72px] rounded-[--radius-btn] border border-line bg-surface-2 text-text text-xl font-bold flex items-center justify-center hover:bg-surface active:opacity-80 transition-colors cursor-pointer select-none focus-visible:outline focus-visible:outline-3 focus-visible:outline-focus"
        >
          {STRINGS.yesNo.yes}
        </button>
        <button
          type="button"
          onClick={() => onAnswer(false)}
          className="min-h-[72px] rounded-[--radius-btn] border border-line bg-surface-2 text-text text-xl font-bold flex items-center justify-center hover:bg-surface active:opacity-80 transition-colors cursor-pointer select-none focus-visible:outline focus-visible:outline-3 focus-visible:outline-focus"
        >
          {STRINGS.yesNo.no}
        </button>
      </div>
    </div>
  )
}
