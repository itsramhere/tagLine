import { useEffect, useRef, useState } from 'react'
import {
  buildDistributionPlanPrompt,
  generateDistributionPlan,
  transportablePatients,
  type PlanAssignment,
} from '../../ai/distributionPlan.ts'
import { buildSitrepPrompt, generateSitrep, sitrepFacts } from '../../ai/sitrep.ts'
import RouteBadge from '../../components/RouteBadge.tsx'
import { getHospitals } from '../../data/hospitals.ts'
import { getIncident } from '../../data/incidents.ts'
import { patchPatient } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { useOnline } from '../../hooks/useOnline.ts'
import { STRINGS } from '../../strings.ts'

type PlanKind = 'DISTRIBUTION' | 'SITREP'

interface PlanState {
  kind: PlanKind
  prompt: string
  summary: string
  assignments?: PlanAssignment[]
  response?: string
  latencyMs: number
  placeholder: boolean
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export interface PlanPanelProps {
  isOpen: boolean
  onClose: () => void
}

export default function PlanPanel({ isOpen, onClose }: PlanPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const patients = usePatients()
  const incident = getIncident()
  const hospitals = getHospitals()
  const online = useOnline()

  const [plan, setPlan] = useState<PlanState | null>(null)
  const [busy, setBusy] = useState<PlanKind | null>(null)
  const [applied, setApplied] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [isOpen])

  async function run(kind: PlanKind) {
    if (!online) return
    setBusy(kind)
    setApplied(false)
    const started = performance.now()

    try {
      if (kind === 'DISTRIBUTION') {
        const prompt = buildDistributionPlanPrompt(patients, hospitals, incident.center)
        try {
          const result = await generateDistributionPlan(patients, hospitals, incident.center)
          setPlan({
            kind,
            prompt,
            summary: result.summary,
            assignments: result.assignments,
            latencyMs: Math.round(performance.now() - started),
            placeholder: false,
          })
        } catch (error) {
          const movable = transportablePatients(patients)
          const freeBays = hospitals.reduce((total, hospital) => total + hospital.available, 0)
          setPlan({
            kind,
            prompt,
            summary: `Fallback summary — ${movable.length} casualties to move across ${hospitals.length} hospitals with ${freeBays} free bays. Cloud call failed: ${errorMessage(error)}`,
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
            summary: '',
            response: text,
            latencyMs: Math.round(performance.now() - started),
            placeholder: false,
          })
        } catch (error) {
          setPlan({
            kind,
            prompt,
            summary: `Fallback summary — ${facts.total} casualties, ${facts.onScene} on scene, ${facts.transported} transported, ${facts.needsReview} flagged for review. Cloud call failed: ${errorMessage(error)}`,
            latencyMs: Math.round(performance.now() - started),
            placeholder: true,
          })
        }
      }
    } finally {
      setBusy(null)
    }
  }

  function applyAssignments() {
    if (!plan?.assignments) return
    for (const a of plan.assignments) {
      const patient = patients.find((p) => p.tagNumber === a.tagNumber)
      if (patient) {
        patchPatient(patient.id, { hospitalId: a.hospitalId })
      }
    }
    setApplied(true)
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="fixed inset-y-0 right-0 z-50 m-0 ml-auto h-full w-full max-w-lg flex-col gap-5 overflow-y-auto border-l border-line bg-bg p-6 text-text open:flex backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <h2 className="text-[22px] font-bold">{STRINGS.command.transportPlan}</h2>
          {plan && <RouteBadge route="CLOUD" latencyMs={plan.latencyMs} />}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-9 w-9 cursor-pointer border border-line2 text-[16px] hover:bg-raise"
          aria-label={STRINGS.common.close}
        >
          ✕
        </button>
      </div>

      {!online && (
        <div className="border border-warn px-3 py-2.5 text-[15px] text-warn">
          {STRINGS.common.needsConnection}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => run('DISTRIBUTION')}
          disabled={busy !== null || !online}
          className="h-11 flex-1 cursor-pointer border border-text bg-text px-4 text-[15px] font-bold text-bg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {STRINGS.command.generateTransportPlan}
        </button>
        <button
          type="button"
          onClick={() => run('SITREP')}
          disabled={busy !== null || !online}
          className="h-11 flex-1 cursor-pointer border border-line2 px-4 text-[15px] font-bold hover:bg-raise disabled:cursor-not-allowed disabled:opacity-45"
        >
          {STRINGS.command.generateSitrep}
        </button>
      </div>

      {busy && (
        <div
          role="status"
          aria-busy="true"
          className="border border-line px-4 py-5 text-center text-[15px] text-muted"
        >
          {STRINGS.command.planningInCloud}
        </div>
      )}

      {plan && !busy && (
        <div className="mt-2 flex flex-col gap-4">
          {plan.summary && (
            <div className="text-[15px] leading-relaxed text-muted">{plan.summary}</div>
          )}

          {plan.assignments && plan.assignments.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
                {STRINGS.command.assignmentsLabel(plan.assignments.length)}
              </div>
              <ul className="border border-line">
                {plan.assignments.map((a) => {
                  const patient = patients.find((p) => p.tagNumber === a.tagNumber)
                  const categoryWord = patient ? STRINGS.categories[patient.category] : ''
                  return (
                    <li
                      key={a.tagNumber}
                      className="flex items-center justify-between border-b border-line px-3 py-2.5 text-[14px] last:border-b-0"
                    >
                      <span className="mono font-bold">
                        {a.tagNumber} → {a.hospitalId}
                      </span>
                      {categoryWord && <span className="text-muted">{categoryWord}</span>}
                    </li>
                  )
                })}
              </ul>

              <button
                type="button"
                onClick={applyAssignments}
                disabled={applied}
                className="h-11 w-full cursor-pointer border border-text bg-text text-[15px] font-bold text-bg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {applied
                  ? STRINGS.command.assignmentsApplied
                  : STRINGS.command.applyAssignments}
              </button>
            </div>
          )}

          {plan.response && (
            <div className="whitespace-pre-wrap border border-line p-4 text-[15px] leading-relaxed">
              {plan.response}
            </div>
          )}

          <details className="border border-line p-3">
            <summary className="cursor-pointer text-[13px] font-semibold text-muted select-none hover:text-text">
              {STRINGS.command.promptLabel}
            </summary>
            <pre className="mono mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-[13px] leading-relaxed text-muted">
              {plan.prompt}
            </pre>
          </details>
        </div>
      )}
    </dialog>
  )
}
