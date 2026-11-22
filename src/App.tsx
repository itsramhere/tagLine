import { RouterProvider } from 'react-router-dom'
import { LiveAnnouncerProvider } from './components/LiveAnnouncer.tsx'
import { UpdateProvider } from './components/UpdateBar.tsx'
import { router } from './routes.tsx'
import { STRINGS } from './strings.ts'

export default function App() {
  return (
    <LiveAnnouncerProvider>
      <UpdateProvider>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[2000] focus:bg-text focus:px-4 focus:py-2 focus:text-[15px] focus:font-bold focus:text-bg"
        >
          {STRINGS.common.skipToContent}
        </a>
        <RouterProvider router={router} />
      </UpdateProvider>
    </LiveAnnouncerProvider>
  )
}
