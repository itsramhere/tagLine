import { Link } from 'react-router-dom'
import CategoryMark from '../../components/CategoryMark.tsx'
import StatusBar from '../../components/StatusBar.tsx'
import ThemeToggle from '../../components/ThemeToggle.tsx'
import { getMedic } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import { CATEGORY_ORDER } from '../../triage/types.ts'

function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return ''
  const diffSec = Math.floor((Date.now() - timestamp) / 1000)
  if (diffSec < 60) return STRINGS.command.syncedJustNow
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return STRINGS.command.syncedMinAgo(diffMin)
  const diffHours = Math.floor(diffMin / 60)
  return `${diffHours}h ago`
}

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
    <div className="medic min-h-screen bg-bg text-text pb-12">
      <StatusBar>
        <div className="flex items-center gap-3">
          <Link
            to="/medic"
            className="text-sm font-semibold text-muted hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus rounded"
          >
            ← Medic
          </Link>
          <ThemeToggle />
        </div>
      </StatusBar>

      <main id="main" className="mx-auto flex w-full max-w-[480px] flex-col gap-5 px-4 py-6">
        <h1 className="text-2xl font-bold text-text">
          {STRINGS.medicHome.myPatients} ({mine.length})
        </h1>

        {mine.length === 0 ? (
          <div className="rounded-[--radius-card] bg-surface border border-line p-6 text-center text-sm text-muted">
            {STRINGS.medicHome.emptyPatients}
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {mine.map((patient) => (
              <li key={patient.id}>
                <Link
                  to={`/medic/tag?retriage=${patient.id}`}
                  className="min-h-[56px] flex items-center justify-between px-4 py-3 rounded-[--radius-card] bg-surface border border-line hover:border-focus transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <CategoryMark category={patient.category} size="sm" showWord />
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-text">
                      {patient.tagNumber}
                    </span>
                    <span className="text-xs text-muted">
                      {formatRelativeTime(patient.createdAtClient)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
