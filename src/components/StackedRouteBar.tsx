import { STRINGS } from '../strings.ts'

export interface RouteCounts {
  onDevice: number
  cloud: number
  rules: number
}

export interface StackedRouteBarProps {
  counts: RouteCounts
  /** The figures come from the demo seed, not from tags medics made. */
  seeded?: boolean
  className?: string
}

const FILLS = {
  device: '#7c5cff',
  cloud: '#3d86ff',
  rules: '#6d7278',
} as const

/**
 * "Where the AI ran" — a 10px bar plus the same numbers in words. The bar is
 * decorative; the legend is the accessible content.
 */
export default function StackedRouteBar({
  counts,
  seeded = false,
  className = '',
}: StackedRouteBarProps) {
  const { onDevice, cloud, rules } = counts
  const total = onDevice + cloud + rules

  const devicePct = total > 0 ? Math.round((onDevice / total) * 100) : 0
  const cloudPct = total > 0 ? Math.round((cloud / total) * 100) : 0
  const rulesPct = total > 0 ? Math.max(0, 100 - devicePct - cloudPct) : 0

  return (
    <div
      className={`grid grid-cols-[auto_1fr_auto] items-center gap-[18px] border-t border-line px-5 py-2.5 text-[15px] ${className}`}
    >
      <span>
        <span className="font-bold">{STRINGS.command.whereAiRan}</span>{' '}
        <span className="text-muted">
          {seeded ? STRINGS.command.routeBasisSeeded : STRINGS.command.routeBasisLive(total)}
        </span>
      </span>

      <div className="flex h-2.5 w-full" aria-hidden="true">
        {total > 0 ? (
          <>
            {devicePct > 0 && (
              <span style={{ width: `${devicePct}%`, backgroundColor: FILLS.device }} />
            )}
            {cloudPct > 0 && (
              <span style={{ width: `${cloudPct}%`, backgroundColor: FILLS.cloud }} />
            )}
            {rulesPct > 0 && (
              <span style={{ width: `${rulesPct}%`, backgroundColor: FILLS.rules }} />
            )}
          </>
        ) : (
          <span className="w-full bg-line" />
        )}
      </div>

      <div className="flex gap-[18px] text-muted">
        <span>
          {STRINGS.command.legendOnDevice} <b className="mono text-text">{devicePct}%</b>
        </span>
        <span>
          {STRINGS.routes.legendCloud} <b className="mono text-text">{cloudPct}%</b>
        </span>
        <span>
          {STRINGS.routes.legendRules} <b className="mono text-text">{rulesPct}%</b>
        </span>
      </div>
    </div>
  )
}
