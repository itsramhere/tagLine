import StatusBar, { TopBarLink } from '../../components/StatusBar.tsx'
import ThemeToggle from '../../components/ThemeToggle.tsx'
import { UpdateBar } from '../../components/UpdateBar.tsx'
import { getMedic } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import { CATEGORY_ORDER } from '../../triage/types.ts'
import PatientRow from './PatientRow.tsx'

export default function PatientList() {
  const medic = getMedic()
  const patients = usePatients()
  const mine = patients
    .filter((patient) => patient.medicId === medic.uid)
    .sort((a, b) => {
      const priorityDiff =
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
      if (priorityDiff !== 0) return priorityDiff
      return (b.createdAtClient ?? 0) - (a.createdAtClient ?? 0)
    })

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <StatusBar
        role={STRINGS.topBar.medic(medic.shortId)}
        backTo="/"
        actions={
          <>
            <TopBarLink to="/medic">{STRINGS.topBar.back}</TopBarLink>
            <ThemeToggle />
          </>
        }
      />
      <UpdateBar />

      <main id="main" className="mx-auto w-full max-w-[1080px] flex-1 px-4 py-6 sm:px-9 sm:py-7">
        <h1 className="text-[28px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[34px]">
          {STRINGS.medicHome.myPatients} ({mine.length})
        </h1>

        {mine.length === 0 ? (
          <div className="mt-6 border-t border-line py-10">
            <p className="text-[18px] font-semibold">{STRINGS.medicHome.emptyTitle}</p>
            <p className="mt-1 text-[16px] text-muted">{STRINGS.medicHome.emptyBody}</p>
          </div>
        ) : (
          <ul className="mt-6">
            {mine.map((patient) => (
              <li key={patient.id}>
                <PatientRow patient={patient} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
