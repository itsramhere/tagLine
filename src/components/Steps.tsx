export interface StepsProps {
  steps: readonly string[]
  /** Zero-based index of the current step. */
  current: number
  label?: string
}

/** A plain segmented header, not numbered circles. */
export default function Steps({ steps, current, label }: StepsProps) {
  return (
    <ol className="mb-[26px] flex w-max border border-line text-[15px]" aria-label={label}>
      {steps.map((label, index) => {
        const state = index === current ? 'current' : index < current ? 'done' : 'todo'
        return (
          <li
            key={label}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`border-r border-line px-4 py-[7px] last:border-r-0 ${
              state === 'current'
                ? 'bg-text font-bold text-bg'
                : state === 'done'
                  ? 'text-text'
                  : 'text-muted'
            }`}
          >
            {label}
          </li>
        )
      })}
    </ol>
  )
}
