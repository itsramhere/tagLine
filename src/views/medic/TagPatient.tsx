import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { crossCheck } from '../../ai/crossCheck.ts'
import { routeExtraction } from '../../ai/router.ts'
import BigButton from '../../components/BigButton.tsx'
import KeyValue, { type KeyValueRow } from '../../components/KeyValue.tsx'
import { RouteSentence } from '../../components/RouteBadge.tsx'
import SidePanel from '../../components/SidePanel.tsx'
import StatusBar, { TopBarAction, TopBarLink } from '../../components/StatusBar.tsx'
import Steps from '../../components/Steps.tsx'
import UndoToast from '../../components/UndoToast.tsx'
import { UpdateBar } from '../../components/UpdateBar.tsx'
import { useAnnounce } from '../../components/useAnnounce.ts'
import { Waveform } from '../../components/icons.tsx'
import { getIncident } from '../../data/incidents.ts'
import { getMedic } from '../../data/localStore.ts'
import { addPatient, getPatient, retriagePatient } from '../../data/patients.ts'
import { getConfig } from '../../firebase/remoteConfig.ts'
import { STRINGS } from '../../strings.ts'
import { CHILD_AGE_CUTOFF_YEARS, triage } from '../../triage/triage.ts'
import {
  EMPTY_INPUTS,
  type Avpu,
  type Category,
  type GeoPoint,
  type InferenceRoute,
  type TriageInputs,
  type TriageResult,
} from '../../triage/types.ts'
import QuestionCard from './QuestionCard.tsx'
import { fromNotAssessed, SKIPPABLE, toNotAssessed, type NotAssessed } from '../../triage/notAssessed.ts'
import { acceptsAnswer, shortcutAnswer } from './answerKeys.ts'
import { AVPU_LABELS, QUESTIONS } from './questions.ts'
import ResultCard from './ResultCard.tsx'
import { answeredKeys, clearAnswer, editableKeys, questionKey, unskip } from './skipAnswers.ts'
import { ageGroupFor, clockTime, getLocation, jitter, mergeInputs, nextTagNumber } from './tagHelpers.ts'
import { useSpeechRecognition } from './useSpeech.ts'
import { getHandsFree } from '../../voice/handsFreeSetting.ts'
import { useHandsFree } from '../../voice/useHandsFree.ts'
import HandsFreePanel from './HandsFreePanel.tsx'
import { spokenQuestion } from './spokenQuestion.ts'

type Step = 'describe' | 'questions' | 'result'

const STEP_INDEX: Record<Step, number> = { describe: 0, questions: 1, result: 2 }

function factRows(
  inputs: TriageInputs,
  missing: readonly (keyof TriageInputs)[],
  skipped: NotAssessed,
): KeyValueRow[] {
  const notAssessedRow = (key: keyof typeof STRINGS.tagFlow.factLabels): KeyValueRow => ({
    label: STRINGS.tagFlow.factLabels[key],
    value: STRINGS.tagFlow.notAssessed,
  })

  const boolRow = (
    key: 'canWalk' | 'breathing' | 'radialPulse' | 'followsCommands',
    value: boolean | null,
  ): KeyValueRow => {
    if (skipped.has(key)) return notAssessedRow(key)
    const asking = value === null && missing.includes(key)
    return {
      label: STRINGS.tagFlow.factLabels[key],
      value:
        value === null
          ? asking
            ? STRINGS.tagFlow.asking
            : '—'
          : value
            ? STRINGS.tagFlow.factValues.yes
            : STRINGS.tagFlow.factValues.no,
      tone: asking ? 'asking' : 'default',
    }
  }

  const respAsking = inputs.respRate === null && missing.includes('respRate')
  const ageAsking = inputs.ageYears === null && missing.includes('ageYears')

  return [
    boolRow('canWalk', inputs.canWalk),
    boolRow('breathing', inputs.breathing),
    skipped.has('respRate') ? notAssessedRow('respRate') : {
      label: STRINGS.tagFlow.factLabels.respRate,
      value: inputs.respRate ?? (respAsking ? STRINGS.tagFlow.asking : '—'),
      mono: inputs.respRate !== null,
      tone: respAsking ? 'asking' : 'default',
    },
    boolRow('radialPulse', inputs.radialPulse),
    boolRow('followsCommands', inputs.followsCommands),
    skipped.has('ageYears') ? notAssessedRow('ageYears') : {
      label: STRINGS.tagFlow.factLabels.ageYears,
      value:
        inputs.ageYears === null
          ? ageAsking
            ? STRINGS.tagFlow.asking
            : '—'
          : inputs.ageYears < CHILD_AGE_CUTOFF_YEARS
            ? STRINGS.tagFlow.factValues.child
            : STRINGS.tagFlow.factValues.adult,
      tone: ageAsking ? 'asking' : 'default',
    },
  ]
}

/** The value shown next to an answered input in the questions step. */
function answerValue(key: keyof TriageInputs, inputs: TriageInputs): string {
  const value = inputs[key]
  if (value === null) return '—'
  if (typeof value === 'boolean') {
    return value ? STRINGS.tagFlow.factValues.yes : STRINGS.tagFlow.factValues.no
  }
  if (key === 'avpu') return AVPU_LABELS[value as Avpu]
  const unit = QUESTIONS[key].unit
  return unit ? `${String(value)} ${unit}` : String(value)
}

/**
 * Medic tag flow: 3 steps
 * Step 1: Describe (voice mic or text)
 * Step 2: Missing inputs (one question at a time)
 * Step 3: Result (verdict, why path, how it was decided)
 */
export default function TagPatient() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const announce = useAnnounce()
  const incident = getIncident()
  const medic = getMedic()

  const retriageId = searchParams.get('retriage')
  const existing = retriageId ? getPatient(retriageId) : undefined
  const initialInputs = existing?.inputs ?? EMPTY_INPUTS

  const [tagNumber] = useState(() => existing?.tagNumber ?? nextTagNumber(medic.shortId))
  const [tagTime] = useState(() => clockTime(existing?.createdAtClient ?? Date.now()))
  const [inputs, setInputs] = useState<TriageInputs>(initialInputs)
  const [notAssessed, setNotAssessed] = useState<NotAssessed>(() =>
    toNotAssessed(existing?.notAssessed),
  )
  // Set by "Assess now" so the question the medic asked for is the one shown.
  const [focusKey, setFocusKey] = useState<keyof TriageInputs | null>(null)
  const [result, setResult] = useState<TriageResult>(() =>
    triage(initialInputs, incident.protocol, notAssessed),
  )
  const [step, setStep] = useState<Step>(() => {
    if (!existing) return 'describe'
    return triage(initialInputs, incident.protocol, notAssessed).category ? 'result' : 'questions'
  })
  const [note, setNote] = useState(existing?.note ?? '')
  const [injuries, setInjuries] = useState<string[]>(existing?.injuries ?? [])
  const [route, setRoute] = useState<InferenceRoute>(existing?.route ?? 'RULES_ONLY')
  const [latencyMs, setLatencyMs] = useState<number | undefined>(undefined)
  const [aiCategory, setAiCategory] = useState<Category | null>(existing?.aiCategory ?? null)
  const [busy, setBusy] = useState(false)
  const [extracted, setExtracted] = useState(Boolean(existing))
  const [confirmed, setConfirmed] = useState(false)
  const [undoMessage, setUndoMessage] = useState<string | null>(null)

  const pendingSaveRef = useRef<null | (() => void)>(null)
  const locationRef = useRef<Promise<GeoPoint> | null>(null)
  const resolvedLocationRef = useRef<GeoPoint | null>(null)
  const mainRef = useRef<HTMLElement>(null)

  const speech = useSpeechRecognition((text) => {
    setNote((current) => (current ? `${current} ${text}` : text))
  })

  const missingKey = questionKey(result, focusKey)
  const question = missingKey ? QUESTIONS[missingKey] : null
  const missing = extracted ? result.missingInputs : []

  // Hands-free: the mode is chosen on medic home and read once per tag.
  const [handsFree] = useState(getHandsFree)
  const skippable = Boolean(missingKey) && SKIPPABLE.has(missingKey as keyof TriageInputs)
  const handsFreeState = useHandsFree({
    active: handsFree && step === 'questions' && question !== null,
    questionKey: question?.key ?? null,
    spoken: question ? spokenQuestion(question) : null,
    target: question
      ? { kind: question.kind, min: question.min, max: question.max, skippable }
      : null,
    // The same paths as the buttons, so their guards still apply.
    onApply: (parsed) => (parsed.type === 'skip' ? cantAssess() : answer(parsed.value)),
  })

  // Ask for a position while the medic reads the result, not on Confirm.
  useEffect(() => {
    if (step !== 'result' || locationRef.current) return
    const promise = getLocation(incident.center)
    locationRef.current = promise
    void promise.then((point) => {
      resolvedLocationRef.current = point
    })
  }, [step, incident.center])

  // Move focus to the new step so keyboard and screen-reader users land on it.
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true })
  }, [step])

  const flushPending = useCallback(() => {
    const save = pendingSaveRef.current
    pendingSaveRef.current = null
    save?.()
  }, [])

  // A tag must never be lost because the tab closed inside the undo window.
  useEffect(() => {
    const onHide = () => flushPending()
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      flushPending()
    }
  }, [flushPending])

  async function handleTriage() {
    setBusy(true)
    const startTime = performance.now()
    try {
      const extraction = await routeExtraction(note)
      setLatencyMs(Math.round(performance.now() - startTime))
      const merged = mergeInputs(inputs, extraction.result.inputs)
      setInputs(merged)
      setRoute(extraction.route)
      setAiCategory(extraction.result.aiCategory)
      if (extraction.route !== 'RULES_ONLY') setInjuries(extraction.result.injuries)
      setExtracted(true)
      setFocusKey(null)

      const next = triage(merged, incident.protocol, notAssessed)
      setResult(next)
      setStep(next.category ? 'result' : 'questions')
    } finally {
      setBusy(false)
    }
  }

  function cantAssess() {
    if (!missingKey || !SKIPPABLE.has(missingKey)) return
    const skipped = new Set(notAssessed).add(missingKey)
    setNotAssessed(skipped)
    setFocusKey(null)
    const nextResult = triage(inputs, incident.protocol, skipped)
    setResult(nextResult)
    if (nextResult.category) setStep('result')
  }

  /**
   * Item 3: take back a "Can't assess". The key leaves the skipped set, triage
   * runs again, and the question is asked once more.
   */
  function assessNow(key: keyof TriageInputs) {
    const nextSkips = unskip(notAssessed, key)
    setNotAssessed(nextSkips)
    setFocusKey(key)
    setResult(triage(inputs, incident.protocol, nextSkips))
    setStep('questions')
  }

  /**
   * Item 3 follow-up: take back an answer. The value is cleared, triage runs
   * again, and the question is asked once more.
   */
  function editAnswer(key: keyof TriageInputs) {
    const next = clearAnswer(inputs, key)
    setInputs(next)
    setFocusKey(key)
    setResult(triage(next, incident.protocol, notAssessed))
    setStep('questions')
  }

  function answer(value: boolean | number | Avpu) {
    if (!missingKey || !question) return
    // Refuse a value of the wrong kind: a yes/no answer belongs to a yes/no
    // question, a number to a number question, A/V/P/U to mental status.
    if (!acceptsAnswer(question, value)) return
    const next = { ...inputs, [missingKey]: value } as TriageInputs
    setInputs(next)
    setFocusKey(null)

    const nextResult = triage(next, incident.protocol, notAssessed)
    setResult(nextResult)
    if (nextResult.category) {
      setStep('result')
    }
  }

  function handleConfirm() {
    if (!result.category || busy || confirmed) return
    const at = Date.now()
    const category = result.category

    const check = crossCheck({
      rulesCategory: category,
      aiCategory,
      flagOnDisagreement: getConfig().flag_on_disagreement,
    })

    const save = () => {
      if (existing) {
        retriagePatient(existing.id, {
          category,
          rulesReasonPath: result.reasonPath,
          inputs,
          notAssessed: fromNotAssessed(notAssessed),
          injuries,
          aiCategory: aiCategory ?? undefined,
          route,
          needsReview: check.needsReview,
          history: [
            ...existing.history,
            {
              at,
              category,
              by: medic.uid,
              kind: 'TRIAGE',
              notAssessed: fromNotAssessed(notAssessed),
            },
          ],
        })
      } else {
        addPatient({
          tagNumber,
          category,
          rulesReasonPath: result.reasonPath,
          inputs,
          notAssessed: fromNotAssessed(notAssessed),
          aiCategory: aiCategory ?? undefined,
          needsReview: check.needsReview,
          note,
          injuries,
          ageGroup: ageGroupFor(inputs.ageYears),
          route,
          // The position was requested when the result appeared; if it is not
          // back yet, the incident-centre scatter is the same fallback
          // `getLocation` uses on failure.
          location: resolvedLocationRef.current ?? jitter(incident.center),
          medicId: medic.uid,
          status: 'ON_SCENE',
          createdAtClient: at,
          history: [
            {
              at,
              category,
              by: medic.uid,
              kind: 'TRIAGE',
              notAssessed: fromNotAssessed(notAssessed),
            },
          ],
        })
      }
    }

    pendingSaveRef.current = save
    setConfirmed(true)
    setUndoMessage(STRINGS.tagFlow.undoMessage(tagNumber, STRINGS.categories[category]))
    navigator.vibrate?.(80)
    announce(
      STRINGS.tagFlow.taggedAnnouncement(
        tagNumber,
        STRINGS.categories[category],
        STRINGS.routeLabels[route],
      ),
    )
  }

  function handleUndo() {
    pendingSaveRef.current = null
    setUndoMessage(null)
    setConfirmed(false)
  }

  function handleDismiss() {
    flushPending()
    setUndoMessage(null)
    navigate('/medic')
  }

  function handleChangeAnswers() {
    setFocusKey(null)
    setStep('questions')
  }

  // Shortcuts: Ctrl+Enter triage, Y/N or A/V/P/U answer, Enter confirm, Esc cancel.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target
      const element = target instanceof HTMLElement ? target : null
      const typing =
        element !== null &&
        (element.tagName === 'INPUT' ||
          element.tagName === 'TEXTAREA' ||
          element.tagName === 'SELECT' ||
          element.isContentEditable)
      const onControl =
        element !== null && (element.tagName === 'BUTTON' || element.tagName === 'A')

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault()
        if (step === 'describe' && !busy) void handleTriage()
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (typing) return
      if (onControl && (event.key === 'Enter' || event.key === ' ')) return

      if (event.key === 'Escape') {
        event.preventDefault()
        navigate('/medic')
        return
      }
      if (step === 'questions' && question) {
        // Only the keys that belong to this question kind answer it.
        const value = shortcutAnswer(question, event.key)
        if (value !== null) {
          event.preventDefault()
          answer(value)
          return
        }
      }
      if (step === 'result' && event.key === 'Enter' && !confirmed) {
        event.preventDefault()
        handleConfirm()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const topAction =
    step === 'describe' ? (
      <TopBarLink to="/medic">{STRINGS.topBar.cancel}</TopBarLink>
    ) : step === 'questions' ? (
      <TopBarAction onClick={() => setStep('describe')}>{STRINGS.topBar.back}</TopBarAction>
    ) : undefined

  const answered = answeredKeys(inputs, notAssessed)
  const editable = useMemo(
    () => new Set(editableKeys(inputs, incident.protocol, notAssessed)),
    [inputs, incident.protocol, notAssessed],
  )
  const skippedKeys = (Object.keys(QUESTIONS) as (keyof TriageInputs)[]).filter((key) =>
    notAssessed.has(key),
  )
  const isChild = inputs.ageYears !== null && inputs.ageYears < CHILD_AGE_CUTOFF_YEARS
  const protocolName =
    incident.protocol === 'START' || !isChild ? STRINGS.protocols.START : STRINGS.protocols.JUMPSTART
  const aiAgrees = aiCategory !== null && aiCategory === result.category
  const showReview = aiCategory !== null && aiCategory !== result.category

  const decidedRows: KeyValueRow[] = [
    { label: STRINGS.tagFlow.decided.categorySetBy, value: protocolName },
    {
      label: STRINGS.tagFlow.decided.noteReadBy,
      value: STRINGS.routes.readBy[route],
      tone: route === 'ON_DEVICE' ? 'device' : route === 'CLOUD' ? 'cloud' : 'default',
    },
    { label: STRINGS.tagFlow.decided.model, value: STRINGS.routes.model[route] },
    {
      label: STRINGS.tagFlow.decided.time,
      value: latencyMs != null ? `${(latencyMs / 1000).toFixed(1)} s` : '—',
      mono: true,
    },
    {
      label: STRINGS.tagFlow.decided.aiAgrees,
      value: aiCategory === null ? '—' : aiAgrees ? STRINGS.tagFlow.decided.yes : STRINGS.tagFlow.decided.no,
      tone: aiCategory !== null && !aiAgrees ? 'asking' : 'default',
    },
    {
      label: STRINGS.tagFlow.decided.location,
      value: confirmed ? STRINGS.tagFlow.decided.saved : '—',
    },
  ]

  return (
    <div className="flex h-screen flex-col bg-bg text-text">
      <StatusBar
        role={STRINGS.topBar.medic(medic.shortId)}
        backTo="/"
        actions={topAction}
      />
      <UpdateBar />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <main
          ref={mainRef}
          id="main"
          tabIndex={-1}
          className="flex min-h-0 flex-col px-4 py-5 sm:px-9 sm:py-7"
        >
          <h1 className="sr-only">{STRINGS.topBar.tagPatient}</h1>
          <Steps
            steps={STRINGS.tagFlow.steps}
            current={STEP_INDEX[step]}
            label={STRINGS.tagFlow.stepsLabel}
          />

          {step === 'describe' && (
            <section className="flex min-h-0 flex-1 flex-col">
              <div className="mb-3.5 flex items-center gap-3 text-[16px]">
                <button
                  type="button"
                  onClick={speech.listening ? speech.stop : speech.start}
                  disabled={!speech.supported}
                  aria-pressed={speech.listening}
                  className="flex h-11 cursor-pointer items-center gap-2.5 border border-line2 px-4 font-bold text-text hover:border-focus disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-2.5 w-2.5 ${
                      speech.listening ? 'bg-text' : 'border border-text'
                    }`}
                  />
                  {speech.listening
                    ? STRINGS.tagFlow.stopRecording
                    : STRINGS.tagFlow.startRecording}
                </button>
                {speech.listening && (
                  <>
                    <Waveform className="text-muted" />
                    <span className="text-muted">{STRINGS.tagFlow.listening}</span>
                  </>
                )}
              </div>

              <label htmlFor="patient-note" className="mb-2 block text-[17px] font-bold">
                {STRINGS.tagFlow.describeLabel}
              </label>
              <textarea
                id="patient-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={STRINGS.tagFlow.describePlaceholder}
                className="min-h-[180px] flex-1 resize-none border border-line2 bg-raise px-[18px] py-4 text-[21px] leading-[1.45] text-text placeholder:text-muted focus:border-focus focus:outline-none"
              />
              <p className="mt-2.5 text-[15px] text-muted">{STRINGS.tagFlow.hint}</p>

              <div className="mt-5 flex items-center gap-3">
                <BigButton
                  variant="primary"
                  kbd="Ctrl+Enter"
                  onClick={handleTriage}
                  disabled={busy}
                >
                  {busy ? STRINGS.common.loading : STRINGS.tagFlow.triageButton}
                </BigButton>
                <button
                  type="button"
                  onClick={() => setStep('questions')}
                  className="cursor-pointer text-[16px] underline underline-offset-[3px] hover:text-muted"
                >
                  {STRINGS.tagFlow.skipQuestions}
                </button>
              </div>
            </section>
          )}

          {step === 'questions' && (
            <section className="my-auto max-w-[640px]">
              {question ? (
                <QuestionCard
                  question={question}
                  eyebrow={STRINGS.tagFlow.missingIntro(result.missingInputs.length)}
                  onAnswer={answer}
                  onCantAssess={SKIPPABLE.has(question.key) ? cantAssess : undefined}
                />
              ) : (
                <p className="text-[16px] text-muted">{STRINGS.tagFlow.noQuestion}</p>
              )}

              {handsFree && question && (
                <HandsFreePanel state={handsFreeState} question={question} skippable={skippable} />
              )}

              {answered.length > 0 && (
                <div className="mt-8 border-t border-line pt-4">
                  <h2 className="mb-2 text-[15px] font-bold text-muted">
                    {STRINGS.tagFlow.answeredTitle}
                  </h2>
                  <ul className="divide-y divide-line">
                    {answered.map((key) => (
                      <li key={key} className="flex items-center justify-between gap-4 py-2">
                        <span className="text-[16px]">{QUESTIONS[key].label}</span>
                        <span className="flex items-center gap-3">
                          <span className="text-[15px] text-muted">
                            {answerValue(key, inputs)}
                          </span>
                          {editable.has(key) && (
                            <button
                              type="button"
                              onClick={() => editAnswer(key)}
                              aria-label={STRINGS.tagFlow.editFor(QUESTIONS[key].label)}
                              className="cursor-pointer text-[15px] font-semibold underline underline-offset-[3px] hover:text-muted"
                            >
                              {STRINGS.tagFlow.edit}
                            </button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {skippedKeys.length > 0 && (
                <div className="mt-8 border-t border-line pt-4">
                  <h2 className="mb-2 text-[15px] font-bold text-muted">
                    {STRINGS.tagFlow.notAssessedTitle}
                  </h2>
                  <ul className="divide-y divide-line">
                    {skippedKeys.map((key) => (
                      <li key={key} className="flex items-center justify-between gap-4 py-2">
                        <span className="text-[16px]">{QUESTIONS[key].label}</span>
                        <span className="flex items-center gap-3">
                          <span className="text-[15px] text-muted">
                            {STRINGS.tagFlow.notAssessed}
                          </span>
                          <button
                            type="button"
                            onClick={() => assessNow(key)}
                            aria-label={STRINGS.tagFlow.assessNowFor(QUESTIONS[key].label)}
                            className="cursor-pointer text-[15px] font-semibold underline underline-offset-[3px] hover:text-muted"
                          >
                            {STRINGS.tagFlow.assessNow}
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {step === 'result' && result.category && (
            <ResultCard
              tagNumber={tagNumber}
              time={tagTime}
              category={result.category}
              reasonPath={result.reasonPath}
              onConfirm={handleConfirm}
              onChangeAnswers={handleChangeAnswers}
              busy={busy}
              confirmed={confirmed}
            />
          )}
        </main>

        {step === 'result' ? (
          <SidePanel
            banner={
              showReview ? (
                <div className="border-b border-warn/30 bg-warn-bg px-5 py-3.5 text-[15px]">
                  <b className="mb-0.5 block text-warn">{STRINGS.tagFlow.reviewFlagTitle}</b>
                  {STRINGS.tagFlow.reviewFlagBody(STRINGS.categories[aiCategory])}
                </div>
              ) : undefined
            }
            title={STRINGS.tagFlow.howDecided}
            footer={STRINGS.routes.protocolDisclaimer}
          >
            <KeyValue rows={decidedRows} />
          </SidePanel>
        ) : (
          <SidePanel
            title={STRINGS.tagFlow.factSheet}
            footer={
              extracted ? (
                <RouteSentence route={route} latencyMs={latencyMs} />
              ) : (
                STRINGS.tagFlow.factSheetEmpty
              )
            }
          >
            <KeyValue rows={factRows(inputs, missing, notAssessed)} />
          </SidePanel>
        )}
      </div>

      {undoMessage && (
        <UndoToast message={undoMessage} onUndo={handleUndo} onDismiss={handleDismiss} />
      )}
    </div>
  )
}
