import type { Category } from '../triage/types.ts'

/**
 * Inline line icons, copied from the Calm Ops preview. No emoji anywhere:
 * every icon is paired with words in the component that uses it.
 */

const SHAPE_PATHS: Record<Category, string> = {
  RED: 'M12 2.5 22.5 21h-21z',
  YELLOW: 'M12 1.5 22.5 12 12 22.5 1.5 12z',
  GREEN: '',
  BLACK: 'M5 2.5 12 9.5l7-7 2.5 2.5-7 7 7 7-2.5 2.5-7-7-7 7L2.5 19l7-7-7-7z',
}

export interface CategoryShapeProps {
  category: Category
  className?: string
}

/** The triage shape alone: fill from the category colour, thin dark outline. */
export function CategoryShape({ category, className = '' }: CategoryShapeProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      data-category-shape={category}
    >
      {category === 'GREEN' ? (
        <circle cx="12" cy="12" r="10" fill="currentColor" stroke="#000" strokeWidth="1.5" />
      ) : (
        <path
          d={SHAPE_PATHS[category]}
          fill="currentColor"
          stroke="#000"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}

/** Back arrow for the top bar. Always paired with an aria-label. */
export function ArrowLeftIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
    >
      <path d="M20 12H4M10 6l-6 6 6 6" />
    </svg>
  )
}

export function ChipIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="6" y="6" width="12" height="12" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </svg>
  )
}

export function CloudIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M7 19h10a4.5 4.5 0 0 0 .6-9 6 6 0 0 0-11.5 1.5A3.8 3.8 0 0 0 7 19Z" />
    </svg>
  )
}

export function RulesIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M4 5h16M4 12h10M4 19h6" />
    </svg>
  )
}

export function MicIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <rect x="9" y="2" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" />
    </svg>
  )
}

/** Decorative live level meter for the recording state. */
export function Waveform({ className = '' }: { className?: string }) {
  const heights = [8, 16, 11, 19, 7, 14, 9]
  return (
    <span className={`flex h-5 items-center gap-[3px] ${className}`} aria-hidden="true">
      {heights.map((height, index) => (
        <i key={index} className="block w-[3px] bg-current" style={{ height }} />
      ))}
    </span>
  )
}
