import React from 'react'

export interface CardProps {
  title?: React.ReactNode
  children: React.ReactNode
  className?: string
  warn?: boolean
}

/**
 * A ruled block, not a floating card: square corners, 1px border, no shadow.
 * Prefer a plain key/value table or a real <table> where the content allows it.
 */
export default function Card({ title, children, className = '', warn = false }: CardProps) {
  return (
    <div
      className={`border ${warn ? 'border-warn' : 'border-line'} bg-raise p-4 text-[15px] ${className}`}
    >
      {title && <div className="mb-2 text-[14px] font-semibold text-muted">{title}</div>}
      {children}
    </div>
  )
}
