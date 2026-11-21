import React from 'react'

export interface BigButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost'
  children: React.ReactNode
}

export default function BigButton({
  variant = 'primary',
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}: BigButtonProps) {
  const baseClasses =
    'w-full min-h-[60px] px-6 py-4 rounded-[--radius-btn] text-[18px] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer focus-visible:outline focus-visible:outline-3 focus-visible:outline-focus disabled:opacity-50 disabled:cursor-not-allowed select-none'

  const variantClasses =
    variant === 'primary'
      ? 'bg-text text-bg hover:opacity-90 active:opacity-80 border-0'
      : 'bg-transparent text-text border border-line hover:bg-surface active:bg-surface-2'

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${baseClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
