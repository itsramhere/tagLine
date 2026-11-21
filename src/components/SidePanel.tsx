import type { ReactNode } from 'react'

export interface SidePanelProps {
  title?: string
  /** Rendered above the title, e.g. the "sent for review" flag. */
  banner?: ReactNode
  /** Pinned to the bottom of the panel. */
  footer?: ReactNode
  children: ReactNode
}

/** The 380px right-hand column: a title, a stack of rows, a pinned footer. */
export default function SidePanel({ title, banner, footer, children }: SidePanelProps) {
  return (
    <aside className="flex min-h-0 flex-col overflow-y-auto border-t border-line lg:border-t-0 lg:border-l">
      {banner}
      {title && (
        <h3 className="border-b border-line px-5 py-3.5 text-[14px] font-semibold text-muted">
          {title}
        </h3>
      )}
      {children}
      {footer && (
        <div className="mt-auto flex items-center gap-2 border-t border-line px-5 py-3.5 text-[14px] text-muted">
          {footer}
        </div>
      )}
    </aside>
  )
}
