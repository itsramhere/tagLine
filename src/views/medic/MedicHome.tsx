import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getOnDeviceAvailability, prepareOnDeviceModel } from '../../ai/capability.ts'
import BigButton, { LinkButton } from '../../components/BigButton.tsx'
import StatusBar from '../../components/StatusBar.tsx'
import ThemeToggle from '../../components/ThemeToggle.tsx'
import { UpdateBar } from '../../components/UpdateBar.tsx'
import { useNow } from '../../components/useNow.ts'
import { getIncident } from '../../data/incidents.ts'
import { getMedic, subscribePending } from '../../data/localStore.ts'
import { usePatients } from '../../data/usePatients.ts'
import { getRetriageConfig } from '../../firebase/remoteConfig.ts'
import { STRINGS } from '../../strings.ts'
import { dueForRetriage } from '../../triage/retriage.ts'
import { getHandsFree, setHandsFree } from '../../voice/handsFreeSetting.ts'
import { CATEGORY_ORDER } from '../../triage/types.ts'
import PatientRow from './PatientRow.tsx'

/**
 * Phase 3: the page is the patient log, with one primary action above it. The
 * offline model and the shift totals sit in a 380px instrument panel on the
 * right rather than competing with the list.
 */
export default function MedicHome() {
  const navigate = useNavigate()
  const medic = getMedic()
  const incident = getIncident()
  const patients = usePatients()
  const mine = patients
    .filter((patient) => patient.medicId === medic.uid)
    .sort((a, b) => {
      const priorityDiff =
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
      if (priorityDiff !== 0) return priorityDiff
      return (b.createdAtClient ?? 0) - (a.createdAtClient ?? 0)
    })

  const now = useNow()
  const config = getRetriageConfig()
  const due = mine
    .map((patient) => ({ patient, status: dueForRetriage(patient, now, config) }))
    .filter(({ status }) => status.due)

  const [handsFree, setHandsFreeState] = useState(getHandsFree)
  function toggleHandsFree() {
    const next = !handsFree
    setHandsFree(next)
    setHandsFreeState(next)
  }

  const [queued, setQueued] = useState(0)
  const [aiReady, setAiReady] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)

  useEffect(() => subscribePending(setQueued), [])

  // Prefetch the QR handover route so it works immediately if the medic goes offline.
  useEffect(() => {
    void import('./HandoverPage.tsx')
  }, [])

  useEffect(() => {
    void getOnDeviceAvailability().then((avail) => {
      if (avail === 'available') {
        setAiReady(true)
      }
    })
  }, [])

  // N starts a new tag, as the button says.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const element = event.target instanceof HTMLElement ? event.target : null
      if (
        element &&
        (element.tagName === 'INPUT' ||
          element.tagName === 'TEXTAREA' ||
          element.isContentEditable)
      ) {
        return
      }
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault()
        navigate('/medic/tag')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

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

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <StatusBar
        role={STRINGS.topBar.medic(medic.shortId)}
        backTo="/"
        actions={<ThemeToggle />}
      />
      <UpdateBar />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <main id="main" className="flex min-h-0 flex-col px-4 py-6 sm:px-9 sm:py-7">
          <div className="mb-[22px] flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.01em] sm:text-[28px]">
                {STRINGS.medicHome.title}
              </h1>
              <p className="mt-1 text-[16px] text-muted">{STRINGS.medicHome.subtitle}</p>
            </div>
            <BigButton variant="primary" kbd="N" onClick={() => navigate('/medic/tag')}>
              {STRINGS.medicHome.tagPatient}
            </BigButton>
          </div>

          {due.length > 0 && (
            <section className="mb-6 border border-warn/40">
              <h2 className="border-b border-line px-4 py-2.5 text-[14px] font-semibold text-warn">
                {STRINGS.medicHome.dueForRecheck(due.length)}
              </h2>
              <ul>
                {due.map(({ patient, status }) => (
                  <li key={patient.id}>
                    <PatientRow patient={patient} overdueByMin={status.overdueByMin} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {mine.length === 0 ? (
            <p className="border-t border-line py-10 text-[16px] text-muted">
              {STRINGS.medicHome.emptyPatients}
            </p>
          ) : (
            <ul>
              {mine.map((patient) => (
                <li key={patient.id}>
                  <PatientRow patient={patient} />
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto flex flex-wrap gap-3 pt-8">
            <LinkButton to="/medic/patients">{STRINGS.medicHome.allPatients}</LinkButton>
            <LinkButton to="/medic/handover">{STRINGS.medicHome.handoverByQr}</LinkButton>
          </div>
        </main>

        <aside className="border-t border-line lg:border-l lg:border-t-0">
          <h2 className="border-b border-line px-5 py-3.5 text-[14px] font-semibold text-muted">
            {STRINGS.medicHome.offlineAiTitle}
          </h2>

          <div className="border-b border-line px-5 py-4">
            {aiReady ? (
              <>
                <p className="text-[17px] font-bold">{STRINGS.medicHome.offlineAiReady}</p>
                <p className="mt-2 text-[15px] leading-[1.45] text-muted">
                  {STRINGS.medicHome.offlineAiDesc}
                </p>
              </>
            ) : preparing ? (
              <>
                <p className="text-[17px] font-bold">
                  {STRINGS.medicHome.offlineAiDownloading}
                </p>
                <progress
                  value={progress !== null ? Math.round(progress * 100) : undefined}
                  max={100}
                  aria-label={STRINGS.medicHome.offlineAiDownloading}
                  className="mt-2.5 h-1.5 w-full overflow-hidden bg-line accent-r-device"
                />
                <p className="mono mt-2 text-[14px] text-muted">
                  {progress !== null
                    ? STRINGS.medicHome.downloading(Math.round(progress * 100))
                    : STRINGS.common.loading}
                </p>
                <p className="mt-2 text-[15px] leading-[1.45] text-muted">
                  {STRINGS.medicHome.offlineAiHint}
                </p>
              </>
            ) : (
              <>
                <p className="text-[17px] font-bold">{STRINGS.medicHome.offlineAiTitle}</p>
                <p className="mt-2 text-[15px] leading-[1.45] text-muted">
                  {STRINGS.medicHome.offlineAiDesc}
                </p>
                <button
                  type="button"
                  onClick={handlePrepare}
                  className="mt-3 h-11 w-full cursor-pointer border border-line2 px-4 text-[16px] font-bold text-text hover:bg-raise"
                >
                  {STRINGS.medicHome.download}
                </button>
              </>
            )}
          </div>

          <h2 className="border-b border-line px-5 py-3.5 text-[14px] font-semibold text-muted">
            {STRINGS.medicHome.handsFreeTitle}
          </h2>
          <div className="border-b border-line px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <span id="hands-free-label" className="text-[17px] font-bold">
                {STRINGS.medicHome.handsFreeTitle}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={handsFree}
                aria-labelledby="hands-free-label"
                onClick={toggleHandsFree}
                className="h-11 min-w-[72px] cursor-pointer border border-line2 px-4 text-[16px] font-bold hover:bg-raise aria-checked:border-text aria-checked:bg-text aria-checked:text-bg"
              >
                {handsFree ? STRINGS.medicHome.handsFreeOn : STRINGS.medicHome.handsFreeOff}
              </button>
            </div>
            <p className="mt-2 text-[15px] leading-[1.45] text-muted">
              {STRINGS.medicHome.handsFreeDesc}
            </p>
          </div>

          <h2 className="border-b border-line px-5 py-3.5 text-[14px] font-semibold text-muted">
            {STRINGS.medicHome.thisShift}
          </h2>

          <dl className="grid grid-cols-[1fr_auto] text-[16px]">
            <dt className="border-b border-line px-5 py-[11px] text-muted">
              {STRINGS.medicHome.shiftTagged}
            </dt>
            <dd className="mono border-b border-line px-5 py-[11px] text-right font-semibold">
              {mine.length}
            </dd>

            <dt className="border-b border-line px-5 py-[11px] text-muted">
              {STRINGS.medicHome.shiftWaiting}
            </dt>
            <dd className="mono border-b border-line px-5 py-[11px] text-right font-semibold text-warn">
              {queued}
            </dd>

            <dt className="border-b border-line px-5 py-[11px] text-muted">
              {STRINGS.medicHome.shiftProtocol}
            </dt>
            <dd className="border-b border-line px-5 py-[11px] text-right font-semibold">
              {STRINGS.medicHome.protocolName(incident.protocol)}
            </dd>

            <dt className="px-5 py-[11px] text-muted">{STRINGS.medicHome.shiftSignedIn}</dt>
            <dd className="mono px-5 py-[11px] text-right font-semibold">{medic.shortId}</dd>
          </dl>
        </aside>
      </div>
    </div>
  )
}
