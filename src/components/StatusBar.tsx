import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getIncident } from '../data/incidents.ts'
import { subscribePending } from '../data/localStore.ts'
import { useOnline } from '../hooks/useOnline.ts'
import { STRINGS } from '../strings.ts'
import { ArrowLeftIcon } from './icons.tsx'

export interface StatusBarProps {
  /** "Medic M2" or "Command". Omitted on the landing screen. */
  role?: string
  showIncident?: boolean
  showNetwork?: boolean
  /** When set, a ← cell at the far left links back to this route. */
  backTo?: string
  /** Right-hand cells: text actions, the theme switch, demo controls. */
  actions?: ReactNode
}

const ACTION_CLASSES =
  'flex cursor-pointer items-center border-l border-line px-3 text-[15px] text-text hover:bg-raise sm:px-[18px]'

/**
 * The one top bar. Incident on the left, network state on the right as a solid
 * amber cell when offline so it reads at a glance.
 */
export default function StatusBar({
  role,
  showIncident = true,
  showNetwork = true,
  backTo,
  actions,
}: StatusBarProps) {
  const online = useOnline()
  const [queued, setQueued] = useState(0)
  const incident = getIncident()

  useEffect(() => subscribePending(setQueued), [])

  return (
    <header className="flex h-11 shrink-0 items-stretch border-b border-line text-[15px]">
      {backTo && (
        <Link
          to={backTo}
          aria-label={STRINGS.topBar.backToDashboard}
          className="flex w-11 shrink-0 cursor-pointer items-center justify-center border-r border-line text-muted hover:bg-raise hover:text-text"
        >
          <ArrowLeftIcon className="h-[18px] w-[18px]" />
        </Link>
      )}

      <div className="flex items-center border-r border-line px-3 font-extrabold tracking-[-0.01em] sm:px-[18px]">
        {STRINGS.app.name}
      </div>

      {showIncident && (
        <div className="hidden items-center border-r border-line px-[18px] text-muted sm:flex">
          {incident.name}
        </div>
      )}

      {role && (
        <div className="hidden items-center border-r border-line px-[18px] text-muted sm:flex">
          {role}
        </div>
      )}

      <div className="flex-1" />

      {showNetwork && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 border-l border-line px-3 font-semibold sm:px-[18px] ${
            online ? 'text-muted' : 'bg-warn-bg text-warn'
          }`}
        >
          <span
            aria-hidden="true"
            className={`block h-[9px] w-[9px] ${online ? 'bg-t-green' : 'bg-current'}`}
          />
          {online
            ? STRINGS.status.online
            : queued > 0
              ? STRINGS.status.offlineWaiting(queued)
              : STRINGS.status.offline}
        </div>
      )}

      {actions}
    </header>
  )
}

export interface TopBarActionProps {
  children: ReactNode
  onClick?: () => void
  muted?: boolean
  type?: 'button' | 'submit'
  'aria-label'?: string
  'aria-expanded'?: boolean
}

/** A text action cell in the top bar. Never filled, never rounded. */
export function TopBarAction({
  children,
  onClick,
  muted = false,
  type = 'button',
  ...rest
}: TopBarActionProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`${ACTION_CLASSES} ${muted ? 'text-muted hover:text-text' : ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/** The same cell, as a route link. */
export function TopBarLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={ACTION_CLASSES}>
      {children}
    </Link>
  )
}
