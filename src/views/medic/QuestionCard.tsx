import { useState } from 'react'
import YesNoQuestion from '../../components/YesNoQuestion.tsx'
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
}

export default function QuestionCard({ question, onAnswer }: QuestionCardProps) {
  const [text, setText] = useState('')

  function submitNumber() {
    const parsed = Number.parseFloat(text)
    if (Number.isNaN(parsed)) return
    onAnswer(parsed)
    setText('')
  }

  if (question.kind === 'boolean') {
    return (
      <YesNoQuestion
        question={question.label}
        onAnswer={(val) => onAnswer(val)}
      />
    )
  }

  if (question.kind === 'avpu') {
    return (
      <div className="flex flex-col gap-4 py-4">
        <h2 className="text-[22px] font-semibold text-text leading-snug">
          {question.label}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {AVPU_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onAnswer(option.value)}
              className="min-h-[72px] rounded-[--radius-btn] border border-line bg-surface-2 text-text text-lg font-bold flex items-center justify-center hover:bg-surface active:opacity-80 transition-colors cursor-pointer select-none focus-visible:outline focus-visible:outline-3 focus-visible:outline-focus"
            >
              <span className="mr-1.5 opacity-60 font-mono">{option.value}</span>
              {option.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 py-4">
      <h2 className="text-[22px] font-semibold text-text leading-snug">
        {question.label}
      </h2>
      <div className="flex items-center gap-3">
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
          className="w-full rounded-[--radius-btn] bg-surface-2 border border-line px-4 py-4 text-2xl font-bold text-text focus-visible:outline focus-visible:outline-3 focus-visible:outline-focus"
          aria-label={question.label}
        />
        {question.unit && <span className="text-base text-muted shrink-0">{question.unit}</span>}
        <button
          type="button"
          onClick={submitNumber}
          className="min-h-[60px] rounded-[--radius-btn] bg-text text-bg px-6 font-bold cursor-pointer hover:opacity-90 active:opacity-80 shrink-0"
        >
          Next
        </button>
      </div>
    </div>
  )
}
