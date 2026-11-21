import { useEffect, useRef, useState } from 'react'
import { STRINGS } from '../strings.ts'

export interface UndoToastProps {
  message: string
  onUndo: () => void
  durationMs?: number
  /** Called when the bar times out. Undo does not call this. */
  onDismiss?: () => void
}

/**
 * The light bar that appears after Confirm. Square, bottom-left, one Undo
 * action separated by a rule. Auto-dismisses.
 */
export default function UndoToast({
  message,
  onUndo,
  durationMs = 5000,
  onDismiss,
}: UndoToastProps) {
  const [visible, setVisible] = useState(true)
  const dismissRef = useRef(onDismiss)

  useEffect(() => {
    dismissRef.current = onDismiss
  }, [onDismiss])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false)
      dismissRef.current?.()
    }, durationMs)

    return () => window.clearTimeout(timer)
  }, [durationMs])

  if (!visible) return null

  const handleUndo = () => {
    setVisible(false)
    onUndo()
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-9 z-50 flex h-12 items-stretch bg-text font-semibold text-bg"
    >
      <span className="flex items-center pl-[18px] pr-6 text-[16px]">{message}</span>
      <button
        type="button"
        onClick={handleUndo}
        className="flex min-w-[44px] cursor-pointer items-center border-l border-black/20 px-[18px] text-[16px] font-extrabold hover:bg-black/10"
      >
        {STRINGS.undo.undoButton}
      </button>
    </div>
  )
}
