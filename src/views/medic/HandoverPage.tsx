import { useCallback, useEffect, useMemo, useState } from 'react'
import BigButton from '../../components/BigButton.tsx'
import CategoryMark from '../../components/CategoryMark.tsx'
import StatusBar from '../../components/StatusBar.tsx'
import ThemeToggle from '../../components/ThemeToggle.tsx'
import { UpdateBar } from '../../components/UpdateBar.tsx'
import { getIncident } from '../../data/incidents.ts'
import { getMedic, isPendingSync } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { qrMatrix } from '../../relay/qrMatrix.ts'
import { encodeTag } from '../../relay/tagCode.ts'
import { STRINGS } from '../../strings.ts'

const QUIET_MODULES = 4

function buildQrPath(text: string): { total: number; path: string } {
  const matrix = qrMatrix(text)
  const parts: string[] = []
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (matrix.isDark(row, col)) {
        parts.push(`M${col + QUIET_MODULES} ${row + QUIET_MODULES}h1v1h-1z`)
      }
    }
  }
  return {
    total: matrix.size + QUIET_MODULES * 2,
    path: parts.join(''),
  }
}

export default function HandoverPage() {
  const medic = getMedic()
  const incident = getIncident()
  const patients = usePatients()

  const [showAll, setShowAll] = useState(false)
  const [index, setIndex] = useState(0)

  const mine = useMemo(() => {
    return patients
      .filter((patient) => patient.medicId === medic.uid)
      .sort((a, b) => {
        const aPending = isPendingSync(a) ? 0 : 1
        const bPending = isPendingSync(b) ? 0 : 1
        if (aPending !== bPending) return aPending - bPending
        return (b.createdAtClient ?? 0) - (a.createdAtClient ?? 0)
      })
  }, [patients, medic.uid])

  const visible = useMemo(
    () => (showAll ? mine : mine.filter((patient) => isPendingSync(patient))),
    [mine, showAll],
  )

  const safeIndex = visible.length === 0 ? 0 : Math.min(index, visible.length - 1)
  const current = visible[safeIndex]

  const goPrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1))
  }, [])

  const goNext = useCallback(() => {
    setIndex((prev) => Math.min(Math.max(0, visible.length - 1), prev + 1))
  }, [visible.length])

  useEffect(() => {
    if (visible.length <= 1) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target instanceof HTMLElement ? event.target : null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrev()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [visible.length, goPrev, goNext])

  const qr = useMemo(() => {
    if (!current) return null
    return buildQrPath(encodeTag(current, incident.id))
  }, [current, incident.id])

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <StatusBar
        role={STRINGS.topBar.medic(medic.shortId)}
        backTo="/medic"
        actions={<ThemeToggle />}
      />
      <UpdateBar />

      <main
        id="main"
        className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-4 py-6 sm:px-8 sm:py-8"
      >
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <h1 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.01em] sm:text-[28px]">
            {STRINGS.relay.title}
          </h1>

          <label className="flex cursor-pointer items-center gap-2 text-[15px] text-text select-none">
            <input
              type="checkbox"
              checked={showAll}
              onChange={(event) => {
                setShowAll(event.target.checked)
                setIndex(0)
              }}
              className="h-4 w-4 accent-text"
            />
            <span>{STRINGS.relay.showAll}</span>
          </label>
        </div>

        {!current || !qr ? (
          <div className="mt-10 w-full border-t border-line py-10 text-center">
            <p className="text-[17px] text-muted">
              {showAll ? STRINGS.relay.emptyAll : STRINGS.relay.empty}
            </p>
          </div>
        ) : (
          <div className="mt-6 flex w-full flex-col items-center gap-5">
            <div className="border border-line2 bg-[#fff] p-1">
              <svg
                viewBox={`0 0 ${qr.total} ${qr.total}`}
                shapeRendering="crispEdges"
                role="img"
                aria-label={STRINGS.relay.qrAriaLabel(current.tagNumber)}
                className="block h-[min(88vw,440px)] w-[min(88vw,440px)]"
              >
                <rect width={qr.total} height={qr.total} fill="#fff" />
                <path d={qr.path} fill="#000" />
              </svg>
            </div>

            <div className="flex w-full max-w-[440px] flex-wrap items-center justify-between gap-3 border-y border-line py-3">
              <div className="flex items-center gap-3">
                <span className="mono text-[20px] font-bold">{current.tagNumber}</span>
                <CategoryMark category={current.category} size="md" />
              </div>
              <span className="mono text-[15px] text-muted">
                {STRINGS.relay.position(safeIndex + 1, visible.length)}
              </span>
            </div>

            <div className="grid w-full max-w-[440px] grid-cols-2 gap-3">
              <BigButton variant="ghost" onClick={goPrev} disabled={safeIndex === 0}>
                {STRINGS.relay.previous}
              </BigButton>
              <BigButton
                variant="ghost"
                onClick={goNext}
                disabled={safeIndex >= visible.length - 1}
              >
                {STRINGS.relay.next}
              </BigButton>
            </div>

            <p className="max-w-[440px] text-center text-[15px] leading-[1.45] text-muted">
              {STRINGS.relay.hint}
            </p>
          </div>
        )}
      </main>
    </div>
  )
}
