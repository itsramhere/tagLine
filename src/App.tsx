import { RouterProvider } from 'react-router-dom'
import { LiveAnnouncerProvider } from './components/LiveAnnouncer.tsx'
import { router } from './routes.tsx'

export default function App() {
  return (
    <LiveAnnouncerProvider>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[2000] focus:rounded-lg focus:bg-text focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-bg"
      >
        Skip to content
      </a>
      <RouterProvider router={router} />
    </LiveAnnouncerProvider>
  )
}
