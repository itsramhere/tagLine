import { useState } from 'react'
import {
  buildDistributionPlanPrompt,
  generateDistributionPlan,
  transportablePatients,
} from '../../ai/distributionPlan.ts'
import { buildSitrepPrompt, generateSitrep, sitrepFacts } from '../../ai/sitrep.ts'
import { getHospitals } from '../../data/hospitals.ts'
import { getIncident } from '../../data/incidents.ts'
import { usePatients } from '../../data/usePatients.ts'

type PlanKind = 'DISTRIBUTION' | 'SITREP'

interface PlanState {
  kind: PlanKind
  prompt: string
  response: string
  latencyMs: number
  placeholder: boolean
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Phase 7: cloud transport plan and SITREP.
 *
 * Firebase AI Logic, ONLY_IN_CLOUD. If the call fails (offline, quota), the
 * panel shows a clearly-labelled fallback summary instead of pretending a model
 * answered.
 */
export default function PlanPanel() {
  const patients = usePatients()
  const incident = getIncident()
  const hospitals = getHospitals()

  const [plan, setPlan] = useState<PlanState | null>(null)
  const [busy, setBusy] = useState<PlanKind | null>(null)

  async function run(kind: PlanKind) {
    setBusy(kind)
    const started = performance.now()

    try {
      if (kind === 'DISTRIBUTION') {
        const prompt = buildDistributionPlanPrompt(patients, hospitals, incident.center)
        try {
          const result = await generateDistributionPlan(patients, hospitals, incident.center)
          setPlan({
            kind,
            prompt,
            response: `${result.summary}\n\n${result.assignments
              .map((a) => `${a.priority}. ${a.tagNumber} → ${a.hospitalId} — ${a.rationale}`)
              .join('\n')}`,
            latencyMs: Math.round(performance.now() - started),
            placeholder: false,
          })
        } catch (error) {
          const movable = transportablePatients(patients)
          const freeBays = hospitals.reduce((total, hospital) => total + hospital.available, 0)
          setPlan({
            kind,
            prompt,
            response: `Fallback summary — ${movable.length} casualties to move across ${hospitals.length} hospitals with ${freeBays} free bays. Cloud call failed: ${errorMessage(error)}`,
            latencyMs: Math.round(performance.now() - started),
            placeholder: true,
          })
        }
      } else {
        const facts = sitrepFacts(patients, incident)
        const prompt = buildSitrepPrompt(facts)
        try {
          const text = await generateSitrep(facts)
          setPlan({
            kind,
            prompt,
            response: text,
            latencyMs: Math.round(performance.now() - started),
            placeholder: false,
          })
        } catch (error) {
          setPlan({
            kind,
            prompt,
            response: `Fallback summary — ${facts.total} casualties, ${facts.onScene} on scene, ${facts.transported} transported, ${facts.needsReview} flagged for review. Cloud call failed: ${errorMessage(error)}`,
            latencyMs: Math.round(performance.now() - started),
            placeholder: true,
          })
        }
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Planning" className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-700">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-200">Planning</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300 ring-1 ring-sky-500/30">
          <span aria-hidden="true">☁</span> Cloud · Gemini
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => run('DISTRIBUTION')}
          disabled={busy !== null}
          className="rounded-lg bg-sky-600 py-2.5 text-xs font-bold text-white active:scale-95 disabled:opacity-50"
        >
          {busy === 'DISTRIBUTION' ? 'Planning…' : 'Generate transport plan'}
        </button>
        <button
          type="button"
          onClick={() => run('SITREP')}
          disabled={busy !== null}
          className="rounded-lg bg-slate-700 py-2.5 text-xs font-bold text-white active:scale-95 disabled:opacity-50"
        >
          {busy === 'SITREP' ? 'Writing…' : 'Generate SITREP'}
        </button>
      </div>

      {plan ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>{plan.kind === 'DISTRIBUTION' ? 'Transport plan' : 'SITREP'}</span>
            <span className="tabular-nums">{plan.latencyMs} ms</span>
          </div>

          <p
            role="status"
            aria-live="polite"
            className={`whitespace-pre-line rounded-lg p-3 text-xs leading-relaxed ${
              plan.placeholder
                ? 'bg-amber-500/10 text-amber-200 ring-1 ring-amber-500/30'
                : 'bg-slate-950/60 text-slate-200 ring-1 ring-slate-800'
            }`}
          >
            {plan.response}
          </p>

          <details className="rounded-lg bg-slate-950/60 p-3 ring-1 ring-slate-800">
            <summary className="cursor-pointer text-[11px] font-semibold text-slate-400">
              Prompt sent to the cloud model
            </summary>
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-400">
              {plan.prompt}
            </pre>
          </details>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          Builds a plan from the live casualty list and the seeded hospital list.
        </p>
      )}
    </section>
  )
}
