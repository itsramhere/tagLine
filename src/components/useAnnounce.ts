import { createContext, useContext } from 'react'

export type Politeness = 'polite' | 'assertive'

export interface LiveAnnouncerContextValue {
  announce: (message: string, politeness?: Politeness) => void
}

export const LiveAnnouncerContext = createContext<LiveAnnouncerContextValue | null>(null)

export function useAnnounce() {
  const context = useContext(LiveAnnouncerContext)
  if (!context) {
    throw new Error('useAnnounce must be used within a LiveAnnouncerProvider')
  }
  return context.announce
}
