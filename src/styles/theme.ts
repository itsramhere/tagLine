export type Theme = 'day' | 'night'

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('tagline.theme')
    if (saved === 'day' || saved === 'night') {
      return saved
    }
  } catch {
    // Ignore localStorage errors
  }

  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    return 'day'
  }

  return 'night'
}

export function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return
  if (theme === 'day') {
    document.documentElement.setAttribute('data-theme', 'day')
  } else {
    document.documentElement.removeAttribute('data-theme')
  }
}

export function forceNightTheme() {
  if (typeof document === 'undefined') return
  document.documentElement.removeAttribute('data-theme')
}
