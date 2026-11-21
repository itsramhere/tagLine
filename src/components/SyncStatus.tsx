import { useEffect, useState } from 'react'
import { subscribePending } from '../data/localStore.ts'
import { useOnline } from '../hooks/useOnline.ts'

/**
 * Phase 5/8: online/offline indicator plus "N tags waiting to sync".
 *
 * The dot is decorative; the word carries the meaning, and the whole thing is a
 * polite live region so the transition is announced.
 */
export default function SyncStatus({ pending: pendingProp }: { pending?: number }) {
  const online = useOnline()
  // Default: tags Firestore has not acknowledged yet (hasPendingWrites).
  const [queued, setQueued] = useState(0)
  useEffect(() => subscribePending(setQueued), [])
  const pending = pendingProp ?? queued

  return (
    <div className="flex items-center gap-2 text-sm" role="status" aria-live="polite">
      <span
        className={`h-2.5 w-2.5 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-400'}`}
        aria-hidden="true"
      />
      <span className="text-slate-300">{online ? 'Online' : 'Offline'}</span>
      {pending > 0 && (
        <span className="text-amber-300">
          · {pending} tag{pending === 1 ? '' : 's'} waiting to sync
        </span>
      )}
    </div>
  )
}
