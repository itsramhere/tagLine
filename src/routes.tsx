import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import BoardLoading from './components/BoardLoading.tsx'
import Landing from './views/Landing.tsx'
import MedicHome from './views/medic/MedicHome.tsx'
import TagPatient from './views/medic/TagPatient.tsx'
import PatientList from './views/medic/PatientList.tsx'

/**
 * Item 4: the command board pulls in Leaflet and the incident map, which the
 * medic screens never need. Split it out so a medic's first load stays small.
 * The service worker still precaches the chunk for offline use.
 */
const CommandBoard = lazy(() => import('./views/command/CommandBoard.tsx'))

export const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { path: '/medic', element: <MedicHome /> },
  { path: '/medic/tag', element: <TagPatient /> },
  { path: '/medic/patients', element: <PatientList /> },
  {
    path: '/command',
    element: (
      <Suspense fallback={<BoardLoading />}>
        <CommandBoard />
      </Suspense>
    ),
  },
])
