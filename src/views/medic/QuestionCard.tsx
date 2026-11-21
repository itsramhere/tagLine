import { useState } from 'react'
import BigButton from '../../components/BigButton.tsx'
import YesNoQuestion from '../../components/YesNoQuestion.tsx'
import { STRINGS } from '../../strings.ts'
import type { Avpu } from '../../triage/types.ts'
import type { Question } from './questions.ts'

const AVPU_OPTIONS: { value: Avpu; label: string }[] = [
  { value: 'A', label: 'Alert' },
  { value: 'V', label: 'Voice' },
  { value: 'P', label: 'Pain' },
  { value: 'U', label: 'Unresponsive' },
]

export interface QuestionCardProps {
  question: Question
  onAnswer: (value: boolean | number | Avpu) => void
  /** e.g. "Your note didn't say. 1 question." */
  eyebrow?: string
}

export default function QuestionCard({ question, onAnswer, eyebrow }: QuestionCardProps) {
  const [text, setText] = useState('')

  function submitNumber() {
    const parsed = Number.parseFloat(text)
    if (Number.isNaN(parsed)) return
    onAnswer(parsed)
    setText('')
  }

  if (question.kind === 'boolean') {
    return <YesNoQuestion question={question.label} eyebrow={eyebrow} onAnswer={onAnswer} />
  }

  if (question.kind === 'avpu') {
    return (
      <div>
        {eyebrow && <div className="mb-2.5 text-[15px] text-muted">{eyebrow}</div>}
        <h2 className="mb-7 max-w-[640px] text-[34px] font-bold leading-[1.2] tracking-[-0.015em]">
          {question.label}
        </h2>
        <div className="grid max-w-[460px] grid-cols-2 gap-3">
          {AVPU_OPTIONS.map((option) => (
            <BigButton
              key={option.value}
              variant="ghost"
              tall
              onClick={() => onAnswer(option.value)}
            >
              <span className="mono mr-2 text-[16px] opacity-60">{option.value}</span>
              {option.label}
            </BigButton>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div>
      {eyebrow && <div className="mb-2.5 text-[15px] text-muted">{eyebrow}</div>}
      <h2 className="mb-7 max-w-[640px] text-[34px] font-bold leading-[1.2] tracking-[-0.015em]">
        {question.label}
      </h2>
      <div className="flex max-w-[460px] items-center gap-3">
        <input
          type="number"
          inputMode="numeric"
          value={text}
          min={question.min}
          max={question.max}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submitNumber()
          }}
          className="mono h-[72px] w-full border border-line2 bg-raise px-4 text-[28px] font-bold text-text focus:border-focus focus:outline-none"
          aria-label={question.label}
        />
        {question.unit && <span className="shrink-0 text-[16px] text-muted">{question.unit}</span>}
        <BigButton variant="primary" onClick={submitNumber}>
          {STRINGS.common.next}
        </BigButton>
      </div>
    </div>
  )
}
