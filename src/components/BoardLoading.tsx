import { useEffect } from 'react'
import { STRINGS } from '../strings.ts'
import { forceNightTheme } from '../styles/theme.ts'

/** /command is always night mode, including while its chunk loads. */
export default function BoardLoading() {
  useEffect(() => {
    forceNightTheme()
  }, [])

  return (
    <div
      role="status"
      className="flex min-h-screen items-center justify-center bg-bg text-[16px] text-muted"
    >
      {STRINGS.common.loading}
    </div>
  )
}
