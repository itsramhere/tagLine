import React, { useEffect, useState } from 'react'
import { getIncident } from '../data/incidents.ts'
import { subscribePending } from '../data/localStore.ts'
import { useOnline } from '../hooks/useOnline.ts'
import { STRINGS } from '../strings.ts'

export interface StatusBarProps {
  incidentName?: string
  children?: React.ReactNode
}

export default function StatusBar({ incidentName, children }: StatusBarProps) {
  const online = useOnline()
  const [queued, setQueued] = useState(0)
  const incident = getIncident()
  const displayName = incidentName ?? incident.name

  useEffect(() => {
    return subscribePending(setQueued)
  }, [])

  return (
    <header
      role="status"
      className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-bg/95 px-4 py-3 text-sm text-muted backdrop-blur-sm"
    >
      <div className="font-medium text-text truncate max-w-[50%]">
        {displayName}
      </div>

      <div className="flex items-center gap-3">
        <div aria-live="polite">
          {online ? (
            <span className="font-normal text-muted">{STRINGS.status.online}</span>
          ) : (
            <span className="font-semibold text-warn">
              {queued > 0 ? STRINGS.status.offlineWaiting(queued) : STRINGS.status.offline}
            </span>
          )}
        </div>
        {children}
      </div>
    </header>
  )
}
