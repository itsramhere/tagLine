import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { crossCheck } from '../../ai/crossCheck.ts'
import { routeExtraction } from '../../ai/router.ts'
import BigButton from '../../components/BigButton.tsx'
import StatusBar from '../../components/StatusBar.tsx'
import { useAnnounce } from '../../components/useAnnounce.ts'
import { getIncident } from '../../data/incidents.ts'
import { getMedic } from '../../data/localStore.ts'
import { addPatient, getPatient, retriagePatient } from '../../data/patients.ts'
import { getConfig } from '../../firebase/remoteConfig.ts'
import { STRINGS } from '../../strings.ts'
import { triage } from '../../triage/triage.ts'
import {
  EMPTY_INPUTS,
  type Avpu,
  type Category,
  type InferenceRoute,
  type TriageInputs,
  type TriageResult,
} from '../../triage/types.ts'
import QuestionCard from './QuestionCard.tsx'
import { QUESTIONS } from './questions.ts'
import ResultCard from './ResultCard.tsx'
import { ageGroupFor, getLocation, mergeInputs, nextTagNumber } from './tagHelpers.ts'
import { useSpeechRecognition } from './useSpeech.ts'

type Step = 'describe' | 'questions' | 'result'

/**
 * Medic tag flow: 3 steps
 * Step 1: Describe (voice mic or text)
 * Step 2: Missing inputs (one question at a time)
 * Step 3: Result (CategoryMark, Why path, RouteBadge, actions)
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
  const [inputs, setInputs] = useState<TriageInputs>(initialInputs)
  const [result, setResult] = useState<TriageResult>(() =>
    triage(initialInputs, incident.protocol),
  )
  const [step, setStep] = useState<Step>(() => {
    if (!existing) return 'describe'
    return triage(initialInputs, incident.protocol).category ? 'result' : 'questions'
  })
  const [note, setNote] = useState(existing?.note ?? '')
  const [route, setRoute] = useState<InferenceRoute>(existing?.route ?? 'RULES_ONLY')
  const [latencyMs, setLatencyMs] = useState<number | undefined>(undefined)
  const [aiCategory, setAiCategory] = useState<Category | null>(existing?.aiCategory ?? null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const speech = useSpeechRecognition((text) => {
    setNote((current) => (current ? `${current} ${text}` : text))
  })

  const missingKey = result.missingInputs[0]
  const question = missingKey ? QUESTIONS[missingKey] : null

  async function handleTriage() {
    setBusy(true)
    setToast(null)
    const startTime = performance.now()
    try {
      const extraction = await routeExtraction(note)
      setLatencyMs(Math.round(performance.now() - startTime))
      const merged = mergeInputs(inputs, extraction.result.inputs)
      setInputs(merged)
      setRoute(extraction.route)
      setAiCategory(extraction.result.aiCategory)

      const next = triage(merged, incident.protocol)
      setResult(next)
      setStep(next.category ? 'result' : 'questions')

      if (extraction.route === 'RULES_ONLY') {
        setToast('AI unavailable — answer the protocol questions below.')
      }
    } finally {
      setBusy(false)
    }
  }

  function answer(value: boolean | number | Avpu) {
    if (!missingKey) return
    const next = { ...inputs, [missingKey]: value } as TriageInputs
    setInputs(next)

    const nextResult = triage(next, incident.protocol)
    setResult(nextResult)
    if (nextResult.category) {
      setStep('result')
    }
  }

  async function handleConfirm() {
    if (!result.category) return
    setBusy(true)
    try {
      const location = await getLocation(incident.center)
      const at = Date.now()

      const check = crossCheck({
        rulesCategory: result.category,
        aiCategory,
        flagOnDisagreement: getConfig().flag_on_disagreement,
      })

      if (existing) {
        retriagePatient(existing.id, {
          category: result.category,
          rulesReasonPath: result.reasonPath,
          inputs,
          aiCategory: aiCategory ?? undefined,
          route,
          needsReview: check.needsReview,
          history: [...existing.history, { at, category: result.category, by: medic.uid }],
        })
      } else {
        addPatient({
          tagNumber,
          category: result.category,
          rulesReasonPath: result.reasonPath,
          inputs,
          aiCategory: aiCategory ?? undefined,
          needsReview: check.needsReview,
          note,
          injuries: [],
          ageGroup: ageGroupFor(inputs.ageYears),
          route,
          location,
          medicId: medic.uid,
          status: 'ON_SCENE',
          createdAtClient: at,
          history: [{ at, category: result.category, by: medic.uid }],
        })
      }

      navigator.vibrate?.(80)
      const categoryWord = STRINGS.categories[result.category]
      const routeText = STRINGS.routeLabels[route] ?? route
      announce(STRINGS.tagFlow.taggedAnnouncement(tagNumber, categoryWord, routeText))

      navigate('/medic')
    } finally {
      setBusy(false)
    }
  }

  function handleChangeAnswers() {
    setStep('questions')
  }

  return (
    <div className="medic min-h-screen bg-bg text-text">
      <StatusBar incidentName={incident.name}>
        <Link
          to="/medic"
          className="text-sm font-semibold text-muted hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus rounded"
        >
          ← Medic
        </Link>
      </StatusBar>

      <main id="main" className="mx-auto w-full max-w-[480px] px-4 py-6 flex flex-col gap-5">
        {step === 'describe' && (
          <section className="flex flex-col gap-5">
            <div className="text-[15px] text-muted">
              {STRINGS.tagFlow.stepOf(1, 3)}
            </div>

            {/* Mic dictation button */}
            <div className="flex flex-col items-center gap-2 pt-2 pb-1">
              <button
                type="button"
                onClick={speech.listening ? speech.stop : speech.start}
                disabled={!speech.supported}
                aria-pressed={speech.listening}
                aria-label={
                  speech.listening ? STRINGS.tagFlow.stopDictation : STRINGS.tagFlow.startDictation
                }
                className={`w-24 h-24 rounded-full flex flex-col items-center justify-center transition-all cursor-pointer border-2 focus-visible:outline focus-visible:outline-3 focus-visible:outline-focus ${
                  speech.listening
                    ? 'border-warn bg-warn/15 text-warn ring-4 ring-warn/30'
                    : 'border-line bg-surface hover:border-focus text-text'
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                <svg viewBox="0 0 24 24" className="w-8 h-8 fill-current" aria-hidden="true">
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                  <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                </svg>
              </button>
              <span className="text-sm font-medium text-muted">
                {speech.listening ? STRINGS.tagFlow.stopDictation : STRINGS.tagFlow.startDictation}
              </span>
            </div>

            {/* Note textarea */}
            <div className="flex flex-col gap-2">
              <label htmlFor="patient-note" className="text-[16px] font-semibold text-text">
                {STRINGS.tagFlow.describeLabel}
              </label>
              <textarea
                id="patient-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={5}
                placeholder={STRINGS.tagFlow.describePlaceholder}
                className="w-full rounded-[--radius-card] bg-surface border border-line p-4 text-[18px] text-text placeholder:text-muted focus:border-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus leading-relaxed resize-y"
              />
            </div>

            {/* Two muted example notes */}
            <div className="flex flex-col gap-2 text-[14px] text-muted">
              <button
                type="button"
                onClick={() => setNote(STRINGS.tagFlow.example1)}
                className="text-left hover:text-text cursor-pointer transition-colors italic leading-snug"
              >
                &ldquo;{STRINGS.tagFlow.example1}&rdquo;
              </button>
              <button
                type="button"
                onClick={() => setNote(STRINGS.tagFlow.example2)}
                className="text-left hover:text-text cursor-pointer transition-colors italic leading-snug"
              >
                &ldquo;{STRINGS.tagFlow.example2}&rdquo;
              </button>
            </div>

            {/* Triage BigButton */}
            <div className="pt-2 flex flex-col gap-3">
              <BigButton variant="primary" onClick={handleTriage} disabled={busy}>
                {busy ? STRINGS.common.loading : STRINGS.tagFlow.triageButton}
              </BigButton>

              <button
                type="button"
                onClick={() => setStep('questions')}
                className="text-center text-[15px] font-medium text-muted hover:text-text underline underline-offset-4 cursor-pointer py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus rounded"
              >
                {STRINGS.tagFlow.skipQuestions}
              </button>
            </div>
          </section>
        )}

        {step === 'questions' && (
          <section className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <span className="text-[15px] text-muted">{STRINGS.tagFlow.stepOf(2, 3)}</span>
              <button
                type="button"
                onClick={() => setStep('describe')}
                className="text-sm font-medium text-muted hover:text-text underline cursor-pointer"
              >
                Edit note
              </button>
            </div>

            {toast && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-[--radius-card] bg-surface-2 border border-warn px-4 py-3 text-sm text-warn"
              >
                {toast}
              </p>
            )}

            {question ? (
              <QuestionCard question={question} onAnswer={answer} />
            ) : (
              <p className="text-sm text-muted">No question pending.</p>
            )}
          </section>
        )}

        {step === 'result' && result.category && (
          <ResultCard
            tagNumber={tagNumber}
            category={result.category}
            reasonPath={result.reasonPath}
            route={route}
            latencyMs={latencyMs}
            aiCategory={aiCategory}
            onConfirm={handleConfirm}
            onChangeAnswers={handleChangeAnswers}
            busy={busy}
          />
        )}
      </main>
    </div>
  )
}
