import { STRINGS } from '../strings.ts'

export interface RouteCounts {
  onDevice: number
  cloud: number
  rules: number
}

export interface StackedRouteBarProps {
  counts: RouteCounts
  className?: string
}

export default function StackedRouteBar({ counts, className = '' }: StackedRouteBarProps) {
  const { onDevice, cloud, rules } = counts
  const total = onDevice + cloud + rules

  const devicePct = total > 0 ? Math.round((onDevice / total) * 100) : 0
  const cloudPct = total > 0 ? Math.round((cloud / total) * 100) : 0
  const rulesPct = total > 0 ? Math.max(0, 100 - devicePct - cloudPct) : 0

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="text-sm text-muted">
        {STRINGS.command.routeBarText(devicePct, cloudPct, rulesPct, total)}
      </div>
      <div
        className="flex h-2 w-full overflow-hidden rounded-full bg-surface-2"
        aria-hidden="true"
      >
        {total > 0 ? (
          <>
            {devicePct > 0 && (
              <span
                style={{ width: `${devicePct}%`, backgroundColor: '#7B5CFF' }}
                className="h-full"
              />
            )}
            {cloudPct > 0 && (
              <span
                style={{ width: `${cloudPct}%`, backgroundColor: '#3D8BFF' }}
                className="h-full"
              />
            )}
            {rulesPct > 0 && (
              <span
                style={{ width: `${rulesPct}%`, backgroundColor: '#8A929C' }}
                className="h-full"
              />
            )}
          </>
        ) : (
          <span className="h-full w-full bg-surface-2" />
        )}
      </div>
    </div>
  )
}
