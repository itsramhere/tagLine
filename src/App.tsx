import { RouterProvider } from 'react-router-dom'
import OfflineBanner from './components/OfflineBanner.tsx'
import { router } from './routes.tsx'

export default function App() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[2000] focus:rounded-lg focus:bg-sky-600 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <OfflineBanner />
      <RouterProvider router={router} />
    </>
  )
}
