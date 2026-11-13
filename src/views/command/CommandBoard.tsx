import { Link } from 'react-router-dom'
import CountsBar from './CountsBar.tsx'
import IncidentMap from './IncidentMap.tsx'
import PlanPanel from './PlanPanel.tsx'
import ReviewQueue from './ReviewQueue.tsx'

/** Phase 6: counts, map, review queue, medic list, routing stats. */
export default function CommandBoard() {
  return (
    <main className="mx-auto flex min-h-full max-w-6xl flex-col gap-6 px-6 py-8">
      <header className="flex items-center justify-between">
        <Link to="/" className="text-sm text-slate-400 hover:text-slate-200">
          ← Tagline
        </Link>
        <h1 className="text-xl font-bold text-white">Command board</h1>
      </header>

      <CountsBar />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncidentMap />
        </div>
        <div className="space-y-4">
          <ReviewQueue />
          <PlanPanel />
        </div>
      </div>
    </main>
  )
}
