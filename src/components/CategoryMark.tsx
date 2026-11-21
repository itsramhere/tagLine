import type { Category } from '../triage/types.ts'
import { STRINGS } from '../strings.ts'
import { CategoryShape } from './icons.tsx'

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

/**
 * Shape + word, always. The shape carries the category when colour is lost
 * (colour-blindness, forced colours, a printed screenshot); the word carries it
 * for a screen reader.
 */
export default function CategoryMark({
  category,
  size = 'sm',
  showWord = true,
  showPriority = false,
  className = '',
}: CategoryMarkProps) {
  const word = STRINGS.categories[category]
  const colorClass = COLOR_CLASSES[category]

  if (size === 'xl') {
    return (
      <div data-category-mark className={`flex flex-col gap-2 ${colorClass} ${className}`}>
        <div className="flex items-center gap-4">
          <CategoryShape category={category} className="h-[72px] w-[72px] shrink-0" />
          {showWord ? (
            <span className="text-[72px] font-extrabold leading-none tracking-[-0.03em]">
              {word}
            </span>
          ) : (
            <span className="sr-only">{word}</span>
          )}
        </div>
        {showPriority && (
          <div className="text-[18px] font-normal text-text">
            {STRINGS.categoryPriority(STRINGS.categoryColors[category], STRINGS.priorities[category])}
          </div>
        )}
      </div>
    )
  }

  const shapeClass = size === 'md' ? 'h-[26px] w-[26px]' : 'h-[1em] w-[1em]'

  return (
    <span
      data-category-mark
      className={`inline-flex items-center gap-2 ${colorClass} ${className}`}
    >
      <CategoryShape category={category} className={`${shapeClass} shrink-0`} />
      {showWord ? (
        <span className={size === 'md' ? 'text-[17px] font-semibold' : 'text-[16px] font-semibold'}>
          {word}
        </span>
      ) : (
        <span className="sr-only">{word}</span>
      )}
      {showPriority && (
        <span className="ml-1 text-[13px] font-normal text-muted">
          {STRINGS.priorities[category]}
        </span>
      )}
    </span>
  )
}
