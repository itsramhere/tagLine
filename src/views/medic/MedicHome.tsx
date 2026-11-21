import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getOnDeviceAvailability, prepareOnDeviceModel } from '../../ai/capability.ts'
import BigButton from '../../components/BigButton.tsx'
import Card from '../../components/Card.tsx'
import CategoryMark from '../../components/CategoryMark.tsx'
import StatusBar from '../../components/StatusBar.tsx'
import ThemeToggle from '../../components/ThemeToggle.tsx'
import { getIncident } from '../../data/incidents.ts'
import { getMedic } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import { CATEGORY_ORDER, type Category } from '../../triage/types.ts'

type FilterCategory = 'ALL' | Category

const FILTER_OPTIONS: { value: FilterCategory; label: string }[] = [
  { value: 'ALL', label: STRINGS.medicHome.filterAll },
  { value: 'RED', label: STRINGS.categories.RED },
  { value: 'YELLOW', label: STRINGS.categories.YELLOW },
  { value: 'GREEN', label: STRINGS.categories.GREEN },
  { value: 'BLACK', label: STRINGS.categories.BLACK },
]

function formatRelativeTime(timestamp?: number): string {
  if (!timestamp) return ''
  const diffSec = Math.floor((Date.now() - timestamp) / 1000)
  if (diffSec < 60) return STRINGS.command.syncedJustNow
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return STRINGS.command.syncedMinAgo(diffMin)
  const diffHours = Math.floor(diffMin / 60)
  return `${diffHours}h ago`
}

export default function MedicHome() {
  const incident = getIncident()
  const medic = getMedic()
  const patients = usePatients()
  const mine = patients.filter((patient) => patient.medicId === medic.uid)

  const [aiReady, setAiReady] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [filter, setFilter] = useState<FilterCategory>('ALL')

  useEffect(() => {
    void getOnDeviceAvailability().then((avail) => {
      if (avail === 'available') {
        setAiReady(true)
      }
    })
  }, [])

  async function handlePrepare() {
    setPreparing(true)
    setProgress(null)
    try {
      const availability = await prepareOnDeviceModel(setProgress)
      if (availability === 'available') {
        setAiReady(true)
      }
    } finally {
      setPreparing(false)
      setProgress(null)
    }
  }

  // Filter and sort by priority: RED -> YELLOW -> GREEN -> BLACK, then newest first
  const filtered = mine
    .filter((patient) => filter === 'ALL' || patient.category === filter)
    .sort((a, b) => {
      const priorityDiff =
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
      if (priorityDiff !== 0) return priorityDiff
      return (b.createdAtClient ?? 0) - (a.createdAtClient ?? 0)
    })

  return (
    <div className="medic min-h-screen bg-bg text-text pb-28">
      <StatusBar incidentName={incident.name}>
        <ThemeToggle />
      </StatusBar>

      <main id="main" className="mx-auto w-full max-w-[480px] px-4 py-6 flex flex-col gap-6">
        {/* Incident info */}
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-text tracking-tight">{incident.name}</h1>
          <p className="text-sm text-muted">
            Incident {incident.code} · Medic {medic.shortId}
          </p>
        </div>

        {/* Prepare offline AI card */}
        <Card title={STRINGS.medicHome.offlineAiTitle}>
          {aiReady ? (
            <div className="flex items-center gap-2 text-sm font-semibold text-t-green">
              <span>{STRINGS.medicHome.offlineAiReady}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted">
                {STRINGS.medicHome.offlineAiDesc}
              </p>
              {preparing ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      {progress !== null
                        ? STRINGS.medicHome.downloading(Math.round(progress * 100))
                        : 'Preparing…'}
                    </span>
                    {progress !== null && <span>{Math.round(progress * 100)}%</span>}
                  </div>
                  <progress
                    value={progress !== null ? Math.round(progress * 100) : undefined}
                    max={100}
                    aria-label={STRINGS.medicHome.offlineAiTitle}
                    className="h-2 w-full overflow-hidden rounded-full bg-surface-2 accent-r-device"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handlePrepare}
                  className="w-full rounded-[--radius-btn] border border-line bg-surface-2 px-4 py-3 text-sm font-semibold text-text hover:bg-surface active:opacity-80 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
                >
                  {STRINGS.medicHome.prepareOfflineAi}
                </button>
              )}
            </div>
          )}
        </Card>

        {/* My patients section */}
        <section className="flex flex-col gap-3" aria-labelledby="my-patients-heading">
          <div className="flex items-center justify-between">
            <h2 id="my-patients-heading" className="text-base font-semibold text-text">
              {STRINGS.medicHome.myPatients} ({mine.length})
            </h2>
          </div>

          {/* Segmented radio control filter */}
          <fieldset
            className="flex rounded-xl bg-surface-2 p-1 border border-line gap-1 overflow-x-auto text-xs font-semibold"
            role="radiogroup"
            aria-label="Filter patients by category"
          >
            <legend className="sr-only">Filter patients by category</legend>
            {FILTER_OPTIONS.map((opt) => {
              const checked = filter === opt.value
              return (
                <label
                  key={opt.value}
                  className={`flex-1 py-2 px-2 text-center rounded-lg cursor-pointer transition-colors whitespace-nowrap select-none ${
                    checked
                      ? 'bg-surface text-text font-bold shadow-sm'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  <input
                    type="radio"
                    name="patient-category-filter"
                    value={opt.value}
                    checked={checked}
                    onChange={() => setFilter(opt.value)}
                    className="sr-only"
                  />
                  {opt.label}
                </label>
              )
            })}
          </fieldset>

          {/* Patients list or empty state */}
          {filtered.length === 0 ? (
            <div className="rounded-[--radius-card] bg-surface border border-line p-6 text-center text-sm text-muted">
              {STRINGS.medicHome.emptyPatients}
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {filtered.map((patient) => (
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
        </section>
      </main>

      {/* Fixed Tag patient BigButton */}
      <div className="fixed bottom-0 left-0 right-0 z-30 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-bg via-bg/95 to-transparent pointer-events-none">
        <div className="mx-auto max-w-[480px] pointer-events-auto">
          <Link to="/medic/tag" className="block focus-visible:outline-none">
            <BigButton variant="primary">
              + {STRINGS.medicHome.tagPatient}
            </BigButton>
          </Link>
        </div>
      </div>
    </div>
  )
}
