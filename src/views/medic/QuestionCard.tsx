import { useState } from 'react'
import type { Avpu } from '../../triage/types.ts'
import type { Question } from './questions.ts'

const AVPU_OPTIONS: { value: Avpu; label: string }[] = [
  { value: 'A', label: 'Alert' },
  { value: 'V', label: 'Voice' },
  { value: 'P', label: 'Pain' },
  { value: 'U', label: 'Unresponsive' },
]

interface Props {
  question: Question
  onAnswer: (value: boolean | number | Avpu) => void
}

/** One protocol question. Big targets, one-handed, readable in sunlight. */
export default function QuestionCard({ question, onAnswer }: Props) {
  const [text, setText] = useState('')

  function submitNumber() {
    const parsed = Number.parseFloat(text)
    if (Number.isNaN(parsed)) return
    onAnswer(parsed)
    setText('')
  }

  return (
    <section className="rounded-2xl bg-slate-900 p-5 ring-1 ring-slate-700">
      <h2 className="text-lg font-bold text-white">{question.label}</h2>

      {question.kind === 'boolean' && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onAnswer(true)}
            className="rounded-xl bg-emerald-600 py-5 text-xl font-bold text-white active:scale-95"
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => onAnswer(false)}
            className="rounded-xl bg-slate-700 py-5 text-xl font-bold text-white active:scale-95"
          >
            No
          </button>
        </div>
      )}

      {question.kind === 'avpu' && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {AVPU_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onAnswer(option.value)}
              className="rounded-xl bg-slate-700 py-4 text-base font-bold text-white active:scale-95"
            >
              <span className="mr-1.5 opacity-60">{option.value}</span>
              {option.label}
            </button>
          ))}
        </div>
      )}

      {question.kind === 'number' && (
        <div className="mt-4 flex items-center gap-3">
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
            className="w-full rounded-xl bg-slate-800 px-4 py-4 text-2xl font-bold text-white ring-1 ring-slate-600 focus:outline-none focus:ring-2 focus:ring-sky-500"
            aria-label={question.label}
          />
          {question.unit && <span className="text-sm text-slate-400">{question.unit}</span>}
          <button
            type="button"
            onClick={submitNumber}
            className="rounded-xl bg-sky-600 px-5 py-4 font-bold text-white active:scale-95"
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}
