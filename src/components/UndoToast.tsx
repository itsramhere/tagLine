import { useEffect, useState } from 'react'
import { STRINGS } from '../strings.ts'

export interface UndoToastProps {
  message: string
  onUndo: () => void
  durationMs?: number
  onDismiss?: () => void
}

export default function UndoToast({
  message,
  onUndo,
  durationMs = 5000,
  onDismiss,
}: UndoToastProps) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false)
      onDismiss?.()
    }, durationMs)

    return () => window.clearTimeout(timer)
  }, [durationMs, onDismiss])

  if (!visible) return null

  const handleUndo = () => {
    setVisible(false)
    onUndo()
    onDismiss?.()
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between gap-4 max-w-md w-[calc(100%-2rem)] bg-surface-2 border border-line rounded-[--radius-card] px-4 py-3 shadow-lg"
    >
      <span className="text-sm font-medium text-text truncate">{message}</span>
      <button
        type="button"
        onClick={handleUndo}
        className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg bg-text text-bg text-sm font-bold hover:opacity-90 active:opacity-80 transition-opacity cursor-pointer shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
      >
        {STRINGS.undo.undoButton}
      </button>
    </div>
  )
}
