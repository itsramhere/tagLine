import { Link } from 'react-router-dom'
import DemoMode from '../../components/DemoMode.tsx'
import SyncStatus from '../../components/SyncStatus.tsx'
import { getIncident } from '../../data/incidents.ts'
import CountsBar from './CountsBar.tsx'
import DemoSeedButton from './DemoSeedButton.tsx'
import IncidentMap from './IncidentMap.tsx'
import MedicList from './MedicList.tsx'
import PlanPanel from './PlanPanel.tsx'
import ReviewQueue from './ReviewQueue.tsx'
import RoutingStats from './RoutingStats.tsx'

/**
 * Phase 6: counts, map, review queue, medic list, routing stats.
 *
 * Everything reads the local store, which mirrors `localStorage` and listens for
 * the `storage` event — so a medic tagging on `/medic` in another tab fills this
 * board in live, before Firestore exists.
 */
export default function CommandBoard() {
  const incident = getIncident()

  return (
    <main id="main" className="mx-auto flex min-h-full max-w-6xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Tagline
        </Link>
        <div className="text-right">
          <h1 className="text-xl font-bold text-white">Command board</h1>
          <p className="text-xs text-slate-500">
            {incident.name} · {incident.code}
          </p>
        </div>
        <SyncStatus />
      </header>

      <CountsBar />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncidentMap />
        </div>
        <div className="space-y-4">
          <DemoMode />
          <DemoSeedButton />
          <ReviewQueue />
          <RoutingStats />
          <MedicList />
          <PlanPanel />
        </div>
      </div>
    </main>
  )
}
