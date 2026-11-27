import { useEffect, useRef, useState } from 'react'
import { triageLine } from '../../ai/handoff.ts'
import CategoryMark from '../../components/CategoryMark.tsx'
import RouteBadge from '../../components/RouteBadge.tsx'
import { prepareHandoff } from '../../data/patients.ts'
import { usePatients } from '../../data/usePatients.ts'
import { STRINGS } from '../../strings.ts'
import type { Handoff, Patient } from '../../triage/types.ts'
import { clockTime } from '../medic/tagHelpers.ts'

export interface HandoffPanelProps {
  patientId: string | null
  onClose: () => void
}

function formatHandoffText(patient: Patient, handoff: Handoff, currentTriage: string): string {
  return [
    `${STRINGS.command.handoffTitle(patient.tagNumber)} (${STRINGS.categories[patient.category]})`,
    `${STRINGS.command.handoffSituation}: ${handoff.situation}`,
    `${STRINGS.command.handoffFindings}: ${handoff.findings}`,
    `${STRINGS.command.handoffTriage}: ${currentTriage}`,
    `${STRINGS.command.handoffConcerns}: ${handoff.concerns}`,
  ].join('\n')
}

export default function HandoffPanel({ patientId, onClose }: HandoffPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inFlightIdsRef = useRef(new Set<string>())
  const patients = usePatients()
  const patient = patientId ? patients.find((p) => p.id === patientId) : undefined

  const [busyId, setBusyId] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (patientId !== null) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [patientId])

  const busy = patient !== undefined && busyId === patient.id
  const currentKey = patient?.handoff ? `${patient.id}:${patient.handoff.at}` : null
  const copied = copiedKey !== null && copiedKey === currentKey

  async function handlePrepare() {
    if (!patient || inFlightIdsRef.current.has(patient.id)) return
    const id = patient.id
    inFlightIdsRef.current.add(id)
    setBusyId(id)
    setCopiedKey(null)
    try {
      await prepareHandoff(id)
    } finally {
      inFlightIdsRef.current.delete(id)
      setBusyId((current) => (current === id ? null : current))
    }
  }

  async function handleCopy() {
    if (!patient?.handoff || !currentKey || !navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(
        formatHandoffText(patient, patient.handoff, triageLine(patient)),
      )
      setCopiedKey(currentKey)
    } catch {
      // Clipboard write unavailable or denied
    }
  }

  const handoff = patient?.handoff
  const currentTriage = patient ? triageLine(patient) : ''
  const latestHistoryAt = patient?.history.at(-1)?.at ?? 0
  const isStale = Boolean(handoff && latestHistoryAt > handoff.at)
  const blocks = handoff
    ? [
        { label: STRINGS.command.handoffSituation, text: handoff.situation },
        { label: STRINGS.command.handoffFindings, text: handoff.findings },
        { label: STRINGS.command.handoffTriage, text: currentTriage },
        { label: STRINGS.command.handoffConcerns, text: handoff.concerns },
      ]
    : []

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="fixed inset-y-0 right-0 z-50 m-0 ml-auto h-full w-full max-w-lg flex-col gap-5 overflow-y-auto border-l border-line bg-bg p-6 text-text open:flex backdrop:bg-black/70"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[22px] font-bold">
            {patient ? STRINGS.command.handoffTitle(patient.tagNumber) : STRINGS.command.handoffAction}
          </h2>
          {patient && <CategoryMark category={patient.category} size="md" />}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-9 w-9 shrink-0 cursor-pointer border border-line2 text-[16px] hover:bg-raise"
          aria-label={STRINGS.common.close}
        >
          ✕
        </button>
      </div>

      {!patient ? (
        <p className="text-[15px] text-muted">{STRINGS.command.handoffNoPatient}</p>
      ) : (
        <>
          {isStale && (
            <p className="border border-line px-3 py-2 text-[14px] text-muted">
              {STRINGS.command.handoffStale}
            </p>
          )}

          {handoff && (
            <div className="flex flex-col gap-4">
              <dl className="flex flex-col gap-3">
                {blocks.map((block) => (
                  <div key={block.label} className="border border-line px-4 py-3">
                    <dt className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
                      {block.label}
                    </dt>
                    <dd className="mt-1 text-[15px] leading-relaxed">{block.text}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-muted">
                <RouteBadge route={handoff.route} latencyMs={handoff.latencyMs} />
                <span className="mono">{STRINGS.command.handoffWrittenAt(clockTime(handoff.at))}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {handoff && (
              <button
                type="button"
                onClick={handleCopy}
                className="h-11 flex-1 cursor-pointer border border-text bg-text px-4 text-[15px] font-bold text-bg hover:opacity-90"
              >
                {copied ? STRINGS.command.handoffCopied : STRINGS.command.handoffCopy}
              </button>
            )}
            <button
              type="button"
              onClick={handlePrepare}
              disabled={busy}
              className={`h-11 flex-1 cursor-pointer px-4 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-45 ${
                handoff
                  ? 'border border-line2 hover:bg-raise'
                  : 'border border-text bg-text text-bg hover:opacity-90'
              }`}
            >
              {busy
                ? STRINGS.command.handoffWriting
                : handoff
                  ? STRINGS.command.handoffWriteAgain
                  : STRINGS.command.handoffPrepare}
            </button>
          </div>

          {busy && (
            <div
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="border border-line px-4 py-4 text-center text-[15px] text-muted"
            >
              {STRINGS.command.handoffWriting}
            </div>
          )}

          {copied && !busy && (
            <div role="status" aria-live="polite" className="sr-only">
              {STRINGS.command.handoffCopied}
            </div>
          )}
        </>
      )}

      <p className="mt-auto border-t border-line pt-4 text-[13px] text-muted">
        {STRINGS.command.handoffDisclaimer}
      </p>
    </dialog>
  )
}
