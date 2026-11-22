import React from 'react'
import { Link } from 'react-router-dom'

export interface BigButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost'
  /** Keyboard shortcut shown at the end of the label, e.g. "Ctrl+Enter". */
  kbd?: string
  /** 72px tall, for the yes/no pair. */
  tall?: boolean
  fullWidth?: boolean
  children: React.ReactNode
}

export interface LinkButtonProps {
  to: string
  variant?: 'primary' | 'ghost'
  kbd?: string
  children: React.ReactNode
}

/**
 * The badge is written for humans ("Ctrl+Enter"); `aria-keyshortcuts` wants the
 * accessibility-spec spelling ("Control+Enter").
 */
function shortcutSpec(kbd: string): string {
  return kbd.replace(/\bCtrl\b/g, 'Control')
}

/** The same button, as a link, for navigation that should be openable in a new tab. */
export function LinkButton({ to, variant = 'ghost', kbd, children }: LinkButtonProps) {
  const variantClasses =
    variant === 'primary'
      ? 'border-text bg-text text-bg hover:opacity-90'
      : 'border-line2 bg-transparent text-text hover:bg-raise'

  return (
    <Link
      to={to}
      aria-keyshortcuts={kbd ? shortcutSpec(kbd) : undefined}
      className={`inline-flex h-[52px] items-center justify-center gap-2.5 border px-[26px] text-[17px] font-bold select-none ${variantClasses}`}
    >
      <span>{children}</span>
      {kbd && (
        <span aria-hidden="true" className="font-mono text-[13px] font-medium opacity-65">
          {kbd}
        </span>
      )}
    </Link>
  )
}

/**
 * The one button. Square, 1px rule, 17px bold. Primary is the only filled
 * block in the app: light fill, dark text.
 */
export default function BigButton({
  variant = 'primary',
  kbd,
  tall = false,
  fullWidth = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}: BigButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2.5 border font-bold cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-45'
  const size = tall
    ? 'h-[72px] px-6 text-[22px] justify-between'
    : 'h-[52px] px-[26px] text-[17px]'
  const variantClasses =
    variant === 'primary'
      ? 'border-text bg-text text-bg hover:opacity-90'
      : 'border-line2 bg-transparent text-text hover:bg-raise'

  return (
    <button
      type={type}
      disabled={disabled}
      aria-keyshortcuts={kbd ? shortcutSpec(kbd) : undefined}
      className={`${base} ${size} ${variantClasses} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      <span>{children}</span>
      {kbd && (
        <span aria-hidden="true" className="font-mono text-[13px] font-medium opacity-65">
          {kbd}
        </span>
      )}
    </button>
  )
}
