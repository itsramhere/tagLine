import { useEffect, useRef, useState } from 'react'
import StackedRouteBar from '../../components/StackedRouteBar.tsx'
import StatusBar, { TopBarAction } from '../../components/StatusBar.tsx'
import { UpdateBar } from '../../components/UpdateBar.tsx'
import { useAnnounce } from '../../components/useAnnounce.ts'
import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import { forceNightTheme } from '../../styles/theme.ts'
import type { Patient } from '../../triage/types.ts'
import AttentionRail from './AttentionRail.tsx'
import { boardRouteStats, countPatients } from './boardStats.ts'
import CountsBar from './CountsBar.tsx'
import DemoControls from './DemoControls.tsx'
import HandoffPanel from './HandoffPanel.tsx'
import IncidentMap from './IncidentMap.tsx'
import PatientTable from './PatientTable.tsx'
import PlanPanel from './PlanPanel.tsx'
import ScanPanel from './ScanPanel.tsx'

type BoardView = 'map' | 'table'

function getInitialBoardView(): BoardView {
  try {
    const saved = localStorage.getItem('tagline.boardView')
    if (saved === 'map' || saved === 'table') return saved
  } catch {
    // Ignore localStorage error
  }
  return 'map'
}

export default function CommandBoard() {
  const patients = usePatients()
  const announce = useAnnounce()

  const [boardView, setBoardView] = useState<BoardView>(getInitialBoardView)
  const [isPlanOpen, setIsPlanOpen] = useState(false)
  const [isScanOpen, setIsScanOpen] = useState(false)
  const [handoffPatientId, setHandoffPatientId] = useState<string | null>(null)

  // /command is always night mode
  useEffect(() => {
    forceNightTheme()
  }, [])

  function switchView(view: BoardView) {
    setBoardView(view)
    try {
      localStorage.setItem('tagline.boardView', view)
    } catch {
      // Ignore localStorage error
    }
  }

  // Batched screen reader announcements for newly synced patients (at most every 10s)
  const seenIdsRef = useRef<Set<string>>(new Set(patients.map((p) => p.id)))
  const pendingBatchRef = useRef<Patient[]>([])

  useEffect(() => {
    const newArrivals = patients.filter((p) => !seenIdsRef.current.has(p.id))
    if (newArrivals.length > 0) {
      newArrivals.forEach((p) => seenIdsRef.current.add(p.id))
      pendingBatchRef.current.push(...newArrivals)
    }
  }, [patients])

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (pendingBatchRef.current.length === 0) return
      const batch = pendingBatchRef.current
      pendingBatchRef.current = []

      let immediate = 0
      let delayed = 0
      let minor = 0
      let expectant = 0

      for (const p of batch) {
        if (p.category === 'RED') immediate += 1
        else if (p.category === 'YELLOW') delayed += 1
        else if (p.category === 'GREEN') minor += 1
        else if (p.category === 'BLACK') expectant += 1
      }

      const parts: string[] = []
      if (immediate > 0) parts.push(`${immediate} immediate`)
      if (delayed > 0) parts.push(`${delayed} delayed`)
      if (minor > 0) parts.push(`${minor} minor`)
      if (expectant > 0) parts.push(`${expectant} expectant`)

      announce(STRINGS.command.newPatientsBatched(batch.length, parts.join(', ')))
    }, 10000)

    return () => window.clearInterval(interval)
  }, [announce])

  const stats = boardRouteStats(patients)
  const counts = countPatients(patients)

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#patient-view"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-text focus:px-4 focus:py-2 focus:text-[15px] focus:font-bold focus:text-bg"
      >
        {STRINGS.command.skipToPatients}
      </a>

      <StatusBar
        role={STRINGS.topBar.command}
        backTo="/"
        actions={
          <>
            <TopBarAction onClick={() => setIsScanOpen(true)}>
              {STRINGS.command.scanTag}
            </TopBarAction>
            <TopBarAction onClick={() => setIsPlanOpen(true)}>
              {STRINGS.command.transportPlan}
            </TopBarAction>
            <DemoControls />
          </>
        }
      />
      <UpdateBar />

      <main id="main" className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 py-5 sm:px-8 sm:py-6">
        <h1 className="sr-only">{STRINGS.command.boardTitle}</h1>

        <CountsBar />

        <div className="mt-5 flex items-center justify-between gap-4">
          <div
            className="flex border border-line"
            role="radiogroup"
            aria-label="Patient display mode"
          >
            {(['map', 'table'] as const).map((view) => (
              <label
                key={view}
                className={`cursor-pointer border-r border-line px-4 py-2 text-[15px] last:border-r-0 ${
                  boardView === view
                    ? 'bg-text font-bold text-bg'
                    : 'text-muted hover:text-text'
                }`}
              >
                <input
                  type="radio"
                  name="board-view"
                  value={view}
                  checked={boardView === view}
                  onChange={() => switchView(view)}
                  className="sr-only"
                />
                {view === 'map' ? STRINGS.command.mapTab : STRINGS.command.tableTab}
              </label>
            ))}
          </div>
          <span className="text-[14px] text-muted">
            {STRINGS.command.boardSummary(counts.total, counts.transported)}
          </span>
        </div>

        <div
          id="patient-view"
          tabIndex={-1}
          className="mt-3 grid min-h-[420px] flex-1 grid-cols-1 border border-line lg:grid-cols-[minmax(0,1fr)_320px]"
        >
          <div className="min-h-0">
            {boardView === 'map' ? (
              <IncidentMap onOpenHandoff={setHandoffPatientId} />
            ) : (
              <PatientTable onOpenHandoff={setHandoffPatientId} />
            )}
          </div>
          <AttentionRail />
        </div>

        <footer className="mt-6 border-t border-line pt-4">
          <StackedRouteBar
            counts={{
              onDevice: stats.counts.ON_DEVICE,
              cloud: stats.counts.CLOUD,
              rules: stats.counts.RULES_ONLY,
            }}
            seeded={stats.seeded}
          />
        </footer>
      </main>

      <ScanPanel isOpen={isScanOpen} onClose={() => setIsScanOpen(false)} />
      <PlanPanel isOpen={isPlanOpen} onClose={() => setIsPlanOpen(false)} />
      <HandoffPanel
        patientId={handoffPatientId}
        onClose={() => setHandoffPatientId(null)}
      />
    </div>
  )
}
