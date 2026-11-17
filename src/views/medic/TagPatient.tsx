import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { crossCheck } from '../../ai/crossCheck.ts'
import { routeExtraction } from '../../ai/router.ts'
import SyncStatus from '../../components/SyncStatus.tsx'
import { getIncident } from '../../data/incidents.ts'
import { REMOTE_CONFIG_DEFAULTS } from '../../firebase/remoteConfig.ts'
import { getMedic } from '../../data/localStore.ts'
import { addPatient, getPatient, retriagePatient } from '../../data/patients.ts'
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
import ResultCard from './ResultCard.tsx'
import { QUESTIONS } from './questions.ts'
import { ageGroupFor, getLocation, mergeInputs, nextTagNumber } from './tagHelpers.ts'
import { useSpeechRecognition } from './useSpeech.ts'

type Step = 'describe' | 'questions' | 'result'

/**
 * The 5-second tag: describe (or speak) → protocol questions → huge result card
 * → confirm. AI only fills inputs; the rules engine always decides.
 */
export default function TagPatient() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const incident = getIncident()
  const medic = getMedic()

  const retriageId = searchParams.get('retriage')
  const existing = retriageId ? getPatient(retriageId) : undefined
  const initialInputs = existing?.inputs ?? EMPTY_INPUTS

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
  const [aiCategory, setAiCategory] = useState<Category | null>(existing?.aiCategory ?? null)
  const [busy, setBusy] = useState(false)
  const [photoName, setPhotoName] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const speech = useSpeechRecognition((text) => {
    setNote((current) => (current ? `${current} ${text}` : text))
  })

  const missingKey = result.missingInputs[0]
  const question = missingKey ? QUESTIONS[missingKey] : null

  async function handleTriage() {
    setBusy(true)
    setToast(null)
    try {
      const extraction = await routeExtraction(note)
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
    if (nextResult.category) setStep('result')
  }

  async function handleConfirm() {
    if (!result.category) return
    setBusy(true)
    try {
      const location = await getLocation(incident.center)
      const at = Date.now()

      // The rules engine owns the category. The AI's own reading only decides
      // whether a human should look again before this tag leaves the scene.
      const check = crossCheck({
        rulesCategory: result.category,
        aiCategory,
        flagOnDisagreement: REMOTE_CONFIG_DEFAULTS.flag_on_disagreement,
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
          tagNumber: nextTagNumber(medic.shortId),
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

      navigator.vibrate?.([40, 60, 40])
      navigate('/medic')
    } finally {
      setBusy(false)
    }
  }

  function startOver() {
    setInputs(EMPTY_INPUTS)
    setResult(triage(EMPTY_INPUTS, incident.protocol))
    setNote('')
    setPhotoName(null)
    setRoute('RULES_ONLY')
    setAiCategory(null)
    setToast(null)
    setStep('describe')
  }

  return (
    <main id="main" className="mx-auto flex min-h-full max-w-md flex-col gap-5 px-5 py-6">
      <header className="flex items-center justify-between">
        <Link to="/medic" className="text-sm text-slate-400 hover:text-slate-200">
          ← Medic
        </Link>
        <SyncStatus />
      </header>

      <h1 className="text-2xl font-bold text-white">{existing ? 'Re-triage' : 'Tag patient'}</h1>

      {step === 'describe' && (
        <section className="flex flex-col gap-4">
          <label className="text-sm font-semibold text-slate-300" htmlFor="note">
            Describe the patient
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            placeholder="e.g. adult male, not breathing until airway repositioned, then about 34 a minute"
            className="w-full rounded-2xl bg-slate-900 p-4 text-base text-white ring-1 ring-slate-700 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={speech.listening ? speech.stop : speech.start}
              disabled={!speech.supported}
              aria-pressed={speech.listening}
              aria-label={speech.listening ? 'Stop dictating the note' : 'Dictate the note'}
              className="rounded-xl bg-slate-800 py-4 text-base font-bold text-white ring-1 ring-slate-600 active:scale-95 disabled:opacity-40"
            >
              <span aria-hidden="true">{speech.listening ? '■' : '🎤'}</span>{' '}
              {speech.listening ? 'Stop' : 'Speak'}
            </button>

            <label className="flex cursor-pointer items-center justify-center rounded-xl bg-slate-800 py-4 text-base font-bold text-white ring-1 ring-slate-600 active:scale-95">
              <span aria-hidden="true">📷</span> Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                aria-label="Attach a wound photo"
                onChange={(event) => setPhotoName(event.target.files?.[0]?.name ?? null)}
              />
            </label>
          </div>

          {photoName && (
            <p className="text-xs text-slate-400" role="status">
              Attached: {photoName}
            </p>
          )}
          {speech.error && (
            <p className="text-xs text-amber-400" role="alert">
              {speech.error}
            </p>
          )}

          <button
            type="button"
            onClick={handleTriage}
            disabled={busy}
            className="rounded-2xl bg-red-600 py-6 text-2xl font-black text-white active:scale-95 disabled:opacity-50"
          >
            {busy ? 'Working…' : 'Triage'}
          </button>

          <p className="text-xs text-slate-500">
            No AI? The protocol questions appear next — the rules engine still decides.
          </p>
        </section>
      )}

      {step === 'questions' && (
        <section className="flex flex-col gap-4">
          {toast && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-300"
            >
              {toast}
            </p>
          )}

          {question ? (
            <QuestionCard question={question} onAnswer={answer} />
          ) : (
            <p className="text-sm text-slate-400">No question pending.</p>
          )}

          <p className="text-xs text-slate-500">
            The rules engine asks only what it needs. Every answer is a protocol input.
          </p>
        </section>
      )}

      {step === 'result' && result.category && (
        <ResultCard
          category={result.category}
          reasonPath={result.reasonPath}
          route={route}
          confirmLabel={existing ? 'Save re-triage' : 'Confirm tag'}
          onConfirm={handleConfirm}
          onStartOver={startOver}
          warning={
            result.category && aiCategory && aiCategory !== result.category
              ? `AI read ${aiCategory}, rules decided ${result.category}`
              : null
          }
        />
      )}
    </main>
  )
}
