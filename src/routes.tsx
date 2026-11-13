import { createBrowserRouter } from 'react-router-dom'
import Landing from './views/Landing.tsx'
import MedicHome from './views/medic/MedicHome.tsx'
import TagPatient from './views/medic/TagPatient.tsx'
import PatientList from './views/medic/PatientList.tsx'
import CommandBoard from './views/command/CommandBoard.tsx'

export const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { path: '/medic', element: <MedicHome /> },
  { path: '/medic/tag', element: <TagPatient /> },
  { path: '/medic/patients', element: <PatientList /> },
  { path: '/command', element: <CommandBoard /> },
])
