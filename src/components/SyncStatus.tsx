/**
 * Phase 5: online/offline indicator plus "N tags waiting to sync".
 */
export default function SyncStatus({ pending = 0 }: { pending?: number }) {
  const online = typeof navigator === 'undefined' ? true : navigator.onLine
  return (
    <div className="flex items-center gap-2 text-sm">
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
