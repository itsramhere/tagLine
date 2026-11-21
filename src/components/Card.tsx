import React from 'react'

export interface CardProps {
  title?: React.ReactNode
  children: React.ReactNode
  className?: string
  warn?: boolean
}

export default function Card({
  title,
  children,
  className = '',
  warn = false,
}: CardProps) {
  const borderClass = warn ? 'border-warn' : 'border-line'

  return (
    <div
      className={`rounded-[--radius-card] border ${borderClass} bg-surface p-4 text-[15px] ${className}`}
    >
      {title && <div className="mb-1.5 text-[13px] font-medium text-muted">{title}</div>}
      {children}
    </div>
  )
}
