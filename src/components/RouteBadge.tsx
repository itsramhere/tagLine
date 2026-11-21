import type { InferenceRoute } from '../triage/types.ts'
import { STRINGS } from '../strings.ts'
import { ChipIcon, CloudIcon, RulesIcon } from './icons.tsx'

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

const ROUTE_ICONS = {
  ON_DEVICE: ChipIcon,
  CLOUD: CloudIcon,
  RULES_ONLY: RulesIcon,
} as const

export interface RouteSentenceProps {
  route: InferenceRoute
  latencyMs?: number
}

/**
 * The same route fact as a sentence for a panel footer:
 * "Read on this device in 1.4 s".
 */
export function RouteSentence({ route, latencyMs }: RouteSentenceProps) {
  const Icon = ROUTE_ICONS[route]
  const seconds =
    route !== 'RULES_ONLY' && latencyMs != null ? (latencyMs / 1000).toFixed(1) : undefined
  const text =
    route === 'ON_DEVICE'
      ? seconds
        ? STRINGS.routes.readOnDevice(seconds)
        : STRINGS.routeLabels.ON_DEVICE
      : route === 'CLOUD'
        ? seconds
          ? STRINGS.routes.readInCloud(seconds)
          : STRINGS.routeLabels.CLOUD
        : STRINGS.routeLabels.RULES_ONLY

  return (
    <span className={`inline-flex items-center gap-2 font-semibold ${ROUTE_COLORS[route]}`}>
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span>{text}</span>
    </span>
  )
}

/**
 * Where the AI ran: icon plus words, never an icon alone. The icon is
 * decorative; the words are the accessible name.
 */
export default function RouteBadge({ route, latencyMs, className = '' }: RouteBadgeProps) {
  const Icon = ROUTE_ICONS[route]
  const label = STRINGS.routeLabels[route]
  const seconds =
    route !== 'RULES_ONLY' && latencyMs != null ? (latencyMs / 1000).toFixed(1) : undefined

  return (
    <span
      className={`inline-flex items-center gap-2 text-[16px] font-semibold ${ROUTE_COLORS[route]} ${className}`}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span>{seconds ? STRINGS.routes.withLatency(label, seconds) : label}</span>
    </span>
  )
}
