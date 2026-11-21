import BigButton from './BigButton.tsx'
import { STRINGS } from '../strings.ts'

export interface YesNoQuestionProps {
  question: string
  onAnswer: (answer: boolean) => void
  onReadAloud?: () => void
  /** e.g. "Your note didn't say. 1 question." */
  eyebrow?: string
}

export default function YesNoQuestion({
  question,
  onAnswer,
  onReadAloud,
  eyebrow,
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
    <div className="flex flex-col">
      {eyebrow && <div className="mb-2.5 text-[15px] text-muted">{eyebrow}</div>}

      <h2 className="mb-7 max-w-[640px] text-[34px] font-bold leading-[1.2] tracking-[-0.015em] text-text">
        {question}
      </h2>

      <div className="grid max-w-[460px] grid-cols-2 gap-3">
        <BigButton variant="ghost" tall kbd="N" onClick={() => onAnswer(false)}>
          {STRINGS.yesNo.no}
        </BigButton>
        <BigButton variant="ghost" tall kbd="Y" onClick={() => onAnswer(true)}>
          {STRINGS.yesNo.yes}
        </BigButton>
      </div>

      <div className="mt-[18px]">
        <button
          type="button"
          onClick={handleReadAloud}
          className="cursor-pointer text-[16px] text-text underline underline-offset-[3px] hover:text-muted"
        >
          {STRINGS.tagFlow.readAloud}
        </button>
      </div>
    </div>
  )
}
