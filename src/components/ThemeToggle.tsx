import { useEffect, useState } from 'react'
import { STRINGS } from '../strings.ts'
import { applyTheme, getInitialTheme, type Theme } from '../styles/theme.ts'

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const toggle = () => {
    const nextTheme: Theme = theme === 'night' ? 'day' : 'night'
    setTheme(nextTheme)
    applyTheme(nextTheme)
    try {
      localStorage.setItem('tagline.theme', nextTheme)
    } catch {
      // Ignore storage write error
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="cursor-pointer rounded px-2.5 py-1 text-sm font-semibold text-muted hover:text-text transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
      aria-label={theme === 'night' ? STRINGS.theme.switchToDay : STRINGS.theme.switchToNight}
    >
      {theme === 'night' ? STRINGS.theme.day : STRINGS.theme.night}
    </button>
  )
}
