import { useEffect, useState } from 'react'
import { STRINGS } from '../strings.ts'
import { applyTheme, getInitialTheme, type Theme } from '../styles/theme.ts'

/** A text cell in the top bar: "Day" / "Night". Medic screens only. */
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
      className="flex cursor-pointer items-center border-l border-line px-[18px] text-[15px] text-text hover:bg-raise"
      aria-label={theme === 'night' ? STRINGS.theme.switchToDay : STRINGS.theme.switchToNight}
    >
      {theme === 'night' ? STRINGS.theme.day : STRINGS.theme.night}
    </button>
  )
}
