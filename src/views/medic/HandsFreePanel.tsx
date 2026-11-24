import { STRINGS } from '../../strings.ts'
import type { HandsFreeState } from '../../voice/useHandsFree.ts'
import { describeAnswer } from '../../voice/parseAnswer.ts'
import { AVPU_LABELS, type Question } from './questions.ts'

interface HandsFreePanelProps {
  state: HandsFreeState
  question: Question
  skippable: boolean
}

function hintFor(question: Question, skippable: boolean): string {
  const base =
    question.kind === 'boolean'
      ? STRINGS.tagFlow.handsFree.hintBoolean
      : question.kind === 'number'
        ? STRINGS.tagFlow.handsFree.hintNumber
        : STRINGS.tagFlow.handsFree.hintAvpu
  return skippable ? base + STRINGS.tagFlow.handsFree.hintSkip : base
}

/** What hands-free mode is doing right now, under the question. */
export default function HandsFreePanel({ state, question, skippable }: HandsFreePanelProps) {
  const text = STRINGS.tagFlow.handsFree
  const { status } = state

  if (status === 'off') return null

  let body
  switch (status) {
    case 'speaking':
      body = <span className="text-muted">{text.speaking}</span>
      break
    case 'listening':
      body = (
        <>
          <span className="font-semibold">{text.listening}</span>{' '}
          <span className="text-muted">{hintFor(question, skippable)}</span>
        </>
      )
      break
    case 'heard':
      body = (
        <span className="flex flex-wrap items-center gap-3">
          <span className="text-[19px] font-bold">
            {state.heard ? text.heard(describeAnswer(state.heard, AVPU_LABELS)) : null}
          </span>
          <button
            type="button"
            onClick={state.cancel}
            className="h-10 cursor-pointer border border-line2 px-4 text-[15px] font-bold hover:bg-raise"
          >
            {text.cancel}
          </button>
        </span>
      )
      break
    case 'unclear':
      body = <span className="text-warn">{text.unclear}</span>
      break
    case 'idle':
      body = (
        <span className="flex flex-wrap items-center gap-3">
          <span className="text-muted">{text.idle}</span>
          <button
            type="button"
            onClick={state.listenAgain}
            className="h-10 cursor-pointer border border-line2 px-4 text-[15px] font-bold hover:bg-raise"
          >
            {text.listenAgain}
          </button>
        </span>
      )
      break
    case 'unavailable':
      body = <span className="text-warn">{text.unavailable}</span>
      break
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-6 max-w-[640px] border border-line px-4 py-3 text-[16px]"
    >
      {body}
    </div>
  )
}
