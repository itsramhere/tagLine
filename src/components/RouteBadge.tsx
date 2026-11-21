import type { InferenceRoute } from '../triage/types.ts'
import { STRINGS } from '../strings.ts'

export interface RouteBadgeProps {
  route: InferenceRoute
  latencyMs?: number
  className?: string
}

const ROUTE_COLORS: Record<InferenceRoute, string> = {
  ON_DEVICE: 'text-r-device',
  CLOUD: 'text-r-cloud',
  RULES_ONLY: 'text-r-rules',
}

export default function RouteBadge({ route, latencyMs, className = '' }: RouteBadgeProps) {
  const colorClass = ROUTE_COLORS[route]

  const formatText = () => {
    if (route === 'RULES_ONLY') {
      return STRINGS.routes.rulesBadge
    }
    const sec = latencyMs != null ? (latencyMs / 1000).toFixed(1) : undefined
    if (route === 'ON_DEVICE') {
      return sec ? STRINGS.routes.deviceWithLatency(sec) : STRINGS.routeLabels.ON_DEVICE
    }
    if (route === 'CLOUD') {
      return sec ? STRINGS.routes.cloudWithLatency(sec) : STRINGS.routeLabels.CLOUD
    }
    return STRINGS.routeLabels[route]
  }

  return (
    <span
      className={`inline-flex items-center gap-2 font-semibold text-sm ${colorClass} ${className}`}
    >
      {formatText()}
    </span>
  )
}
