import type { Category } from '../triage/types.ts'
import { STRINGS } from '../strings.ts'

export interface CategoryMarkProps {
  category: Category
  size?: 'sm' | 'md' | 'xl'
  showWord?: boolean
  showPriority?: boolean
  className?: string
}

const COLOR_CLASSES: Record<Category, string> = {
  RED: 'text-t-red',
  YELLOW: 'text-t-yellow',
  GREEN: 'text-t-green',
  BLACK: 'text-t-black',
}

function CategoryIcon({ category, size }: { category: Category; size: 'sm' | 'md' | 'xl' }) {
  const sizeClasses =
    size === 'xl' ? 'w-12 h-12 shrink-0' : size === 'md' ? 'w-[26px] h-[26px] shrink-0' : 'w-4 h-4 shrink-0'

  return (
    <svg
      viewBox="0 0 24 24"
      className={`${sizeClasses} fill-current`}
      aria-hidden="true"
      focusable="false"
    >
      {category === 'RED' && <path d="M12 2 23 21H1z" />}
      {category === 'YELLOW' && <path d="M12 1 23 12 12 23 1 12z" />}
      {category === 'GREEN' && <circle cx="12" cy="12" r="10.5" />}
      {category === 'BLACK' && (
        <path d="M4 7 7 4l5 5 5-5 3 3-5 5 5 5-3 3-5-5-5 5-3-3 5-5z" />
      )}
    </svg>
  )
}

export default function CategoryMark({
  category,
  size = 'sm',
  showWord = true,
  showPriority = false,
  className = '',
}: CategoryMarkProps) {
  const colorClass = COLOR_CLASSES[category]
  const word = STRINGS.categories[category]
  const colorName = STRINGS.categoryColors[category]
  const priority = STRINGS.priorities[category]

  if (size === 'xl') {
    return (
      <div data-category-mark className={`flex flex-col gap-1 ${className}`}>
        <div className={`flex items-center gap-3.5 ${colorClass}`}>
          <CategoryIcon category={category} size="xl" />
          {showWord ? (
            <span className="text-5xl font-bold tracking-tight leading-none">{word}</span>
          ) : (
            <span className="sr-only">{word}</span>
          )}
        </div>
        {showPriority && (
          <div className="text-base text-text font-normal pt-1">
            {STRINGS.categoryPriority(colorName, priority)}
          </div>
        )}
      </div>
    )
  }

  return (
    <span
      data-category-mark
      className={`inline-flex items-center gap-1.5 ${colorClass} ${className}`}
    >
      <CategoryIcon category={category} size={size} />
      {showWord ? (
        <span className="text-sm font-semibold tracking-tight">{word}</span>
      ) : (
        <span className="sr-only">{word}</span>
      )}
      {showPriority && (
        <span className="text-xs text-muted font-normal ml-1">
          {priority}
        </span>
      )}
    </span>
  )
}
