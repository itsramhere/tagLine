import { useRef, useState } from 'react'
import { extractInputs } from '../../ai/extractInputs.ts'
import {
  summarise,
  toMarkdown,
  type EvalOutcome,
  type EvalRun,
} from '../../ai/evalMetrics.ts'
import {
  CLOUD_GAP_MS,
  errorMessage,
  formatDuration,
  groupFailures,
  RETRY_DELAYS_MS,
  withRateLimitRetry,
  type FailureGroup,
} from '../../ai/evalPacing.ts'
import { FIXTURE_SETS, type FixtureSetId } from '../../ai/fixtures.ts'

/**
 * Hidden page (no link points here): runs every fixture note through
 * `extractInputs` twice, once preferring on-device and once cloud-only, and
 * scores the results. The numbers go into the README's "Measured accuracy".
 */

const MODES = [
  { label: 'Prefer on-device (Gemini Nano)', cloudOnly: false },
  { label: 'Cloud only', cloudOnly: true },
] as const

function pct(part: number, whole: number): string {
  return whole === 0 ? '—' : `${((part / whole) * 100).toFixed(1)}%`
}

/** Per-note guesses for the time estimate, until a run has measured its own. */
const GUESS_MS = { onDevice: 3000, cloud: CLOUD_GAP_MS + 2000 }

type PageRun = EvalRun & { failures: FailureGroup[] }

export default function EvalPage() {
  const [runs, setRuns] = useState<PageRun[]>([])
  const [progress, setProgress] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState<string | null>(null)
  const [waiting, setWaiting] = useState<string | null>(null)
  const [onDeviceOnly, setOnDeviceOnly] = useState(false)
  const [fixtureSetId, setFixtureSetId] = useState<FixtureSetId>('heldout')
  const [copied, setCopied] = useState(false)
  const notes = FIXTURE_SETS[fixtureSetId]
  const stopRef = useRef(false)
  /** When the last cloud call finished; spans both runs. */
  const lastCloudEndRef = useRef<number | null>(null)

  /** A wait that Stop can cut short. */
  async function sleep(ms: number): Promise<void> {
    const until = performance.now() + ms
    while (!stopRef.current && performance.now() < until) {
      const step = Math.min(250, until - performance.now())
      await new Promise((resolve) => window.setTimeout(resolve, step))
    }
  }

  async function runMode(
    cloudOnly: boolean,
    label: string,
    notesAfter: number,
  ): Promise<PageRun | null> {
    const outcomes: EvalOutcome[] = []
    // The on-device run turns out to be a cloud run when Nano is not ready.
    let usesCloud = cloudOnly
    const runStarted = performance.now()

    for (const [index, fixture] of notes.entries()) {
      if (stopRef.current) return null
      setProgress(`${label}: note ${index + 1} of ${notes.length}`)
      const perNote =
        index > 0
          ? (performance.now() - runStarted) / index
          : usesCloud
            ? GUESS_MS.cloud
            : GUESS_MS.onDevice
      setTimeLeft(
        formatDuration((notes.length - index) * perNote + notesAfter * GUESS_MS.cloud),
      )

      // One attempt, timed on its own so no waiting counts as latency.
      const attempt = async () => {
        const lastEnd = lastCloudEndRef.current
        if (usesCloud && lastEnd !== null) {
          await sleep(CLOUD_GAP_MS - (performance.now() - lastEnd))
        }
        if (stopRef.current) throw new Error('Stopped')
        const started = performance.now()
        try {
          const call = await extractInputs(fixture.note, { cloudOnly })
          const latencyMs = Math.round(performance.now() - started)
          usesCloud = call.route === 'CLOUD'
          if (usesCloud) lastCloudEndRef.current = performance.now()
          return { call, latencyMs }
        } catch (error) {
          // A failed call may still have reached the cloud, so pace after it.
          usesCloud = true
          lastCloudEndRef.current = performance.now()
          throw error
        }
      }

      try {
        const { call, latencyMs } = await withRateLimitRetry(attempt, {
          sleep,
          shouldStop: () => stopRef.current,
          onWait: (ms, retry) =>
            setWaiting(
              `Rate limited. Waiting ${ms / 1000} s (retry ${retry} of ${RETRY_DELAYS_MS.length})`,
            ),
        })
        outcomes.push({
          id: fixture.id,
          ok: true,
          inputs: call.result.inputs,
          aiCategory: call.result.aiCategory,
          route: call.route,
          latencyMs,
        })
      } catch (error) {
        outcomes.push({ id: fixture.id, ok: false, error: errorMessage(error) })
      }
      setWaiting(null)
    }

    if (stopRef.current) return null
    return {
      label,
      summary: summarise(notes, outcomes),
      failures: groupFailures(outcomes),
    }
  }

  async function runAll() {
    stopRef.current = false
    setRuns([])
    setCopied(false)
    const modes = onDeviceOnly ? MODES.slice(0, 1) : MODES
    const done: PageRun[] = []
    for (const [index, mode] of modes.entries()) {
      const notesAfter = (modes.length - index - 1) * notes.length
      const setName = fixtureSetId === 'heldout' ? 'held-out' : 'original'
      const label = `${mode.label}, ${setName} ${notes.length}`
      const run = await runMode(mode.cloudOnly, label, notesAfter)
      if (!run) break
      done.push(run)
      setRuns([...done])
    }
    setProgress(null)
    setTimeLeft(null)
    setWaiting(null)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(toMarkdown(runs))
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const running = progress !== null
  const onDeviceRun = runs[0]
  const nanoMissing =
    onDeviceRun !== undefined && (onDeviceRun.summary.routeCounts.ON_DEVICE ?? 0) === 0

  return (
    <main id="main" className="min-h-screen bg-bg px-6 py-8 text-text">
      <h1 className="text-[26px] font-extrabold">AI accuracy check</h1>
      <p className="mt-2 max-w-[720px] text-[15px] text-muted">
        Runs {notes.length} fictional field notes through the extraction prompt, then scores
        the result against hand-labelled inputs and the rules engine. Use Chrome with Gemini Nano
        ready for the on-device row.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-[15px]">
          Notes
          <select
            value={fixtureSetId}
            disabled={running}
            onChange={(event) => setFixtureSetId(event.target.value as FixtureSetId)}
            className="h-11 border border-line2 bg-bg px-3 text-text disabled:cursor-not-allowed disabled:opacity-45"
          >
            <option value="original">Original ({FIXTURE_SETS.original.length})</option>
            <option value="heldout">Held-out ({FIXTURE_SETS.heldout.length})</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => void runAll()}
          disabled={running}
          className="h-11 cursor-pointer border border-text bg-text px-5 text-[16px] font-bold text-bg disabled:cursor-not-allowed disabled:opacity-45"
        >
          Run evaluation
        </button>
        {running && (
          <button
            type="button"
            onClick={() => {
              stopRef.current = true
            }}
            className="h-11 cursor-pointer border border-line2 px-5 text-[16px] font-bold hover:bg-raise"
          >
            Stop
          </button>
        )}
        <label className="flex cursor-pointer items-center gap-2 text-[15px]">
          <input
            type="checkbox"
            checked={onDeviceOnly}
            disabled={running}
            onChange={(event) => setOnDeviceOnly(event.target.checked)}
          />
          Only run the on-device row
        </label>
      </div>

      {progress && (
        <p className="mono mt-3 text-[14px] text-muted">
          <span role="status">{progress}</span>
          {timeLeft && ` · about ${timeLeft} left`}
        </p>
      )}
      {waiting && (
        <p role="status" className="mono mt-1 text-[14px] text-warn">
          {waiting}
        </p>
      )}

      {nanoMissing && (
        <p role="alert" className="mt-4 max-w-[720px] text-[15px] text-warn">
          No note ran on-device, so the first row measured the cloud fallback. Prepare offline AI
          on /medic, then run again.
        </p>
      )}

      {runs.length > 0 && (
        <section className="mt-6" aria-label="Results">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-line text-muted">
                  {[
                    'Run',
                    'Failed',
                    'Field accuracy',
                    'Fabricated',
                    'Missed',
                    'Wrong',
                    'Category agreement',
                    'Under-triage',
                    'Over-triage',
                    'Review flagged',
                    'Median ms, on-device',
                    'Median ms, cloud',
                  ].map((heading) => (
                    <th key={heading} scope="col" className="px-3 py-2 font-semibold">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {runs.map(({ label, summary: s }) => (
                  <tr key={label} className="border-b border-line">
                    <th scope="row" className="px-3 py-2 font-semibold">
                      {label}
                    </th>
                    <td className="mono px-3 py-2">{s.failed}</td>
                    <td className="mono px-3 py-2">{pct(s.fieldsCorrect, s.fieldsTotal)}</td>
                    <td className="mono px-3 py-2">{s.fabricated}</td>
                    <td className="mono px-3 py-2">{s.missed}</td>
                    <td className="mono px-3 py-2">{s.wrong}</td>
                    <td className="mono px-3 py-2">{pct(s.categoryAgree, s.categoryTotal)}</td>
                    <td className="mono px-3 py-2">{`${s.underTriage}/${s.triageDecided}`}</td>
                    <td className="mono px-3 py-2">{`${s.overTriage}/${s.triageDecided}`}</td>
                    <td className="mono px-3 py-2">{pct(s.reviewFlagged, s.reviewEligible)}</td>
                    <td className="mono px-3 py-2">
                      {s.medianLatencyMs.ON_DEVICE !== undefined
                        ? `${Math.round(s.medianLatencyMs.ON_DEVICE)} (n=${s.routeCounts.ON_DEVICE})`
                        : '—'}
                    </td>
                    <td className="mono px-3 py-2">
                      {s.medianLatencyMs.CLOUD !== undefined
                        ? `${Math.round(s.medianLatencyMs.CLOUD)} (n=${s.routeCounts.CLOUD})`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {runs
            .filter((run) => run.failures.length > 0)
            .map((run) => (
              <div key={run.label} className="mt-4 max-w-[960px]">
                <h2 className="text-[15px] font-bold">Failures: {run.label}</h2>
                <ul className="mt-1 divide-y divide-line">
                  {run.failures.map(({ message, count }) => (
                    <li key={message} className="flex gap-3 py-1.5 text-[13px]">
                      <span className="mono shrink-0 font-bold">{count}×</span>
                      <span className="mono min-w-0 break-words text-muted">{message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void copy()}
              className="h-11 cursor-pointer border border-line2 px-5 text-[16px] font-bold hover:bg-raise"
            >
              Copy as Markdown
            </button>
            {copied && (
              <span role="status" className="text-[14px] text-muted">
                Copied
              </span>
            )}
          </div>
          <p className="mt-3 max-w-[720px] text-[13px] text-muted">
            Field accuracy counts all 11 input fields per note. Fabricated: the note did not say it
            but the model supplied a value. Missed: the note said it and the model returned null.
            Category agreement compares the rules engine's tag for the extracted inputs with the
            expected tag. Under-triage: the tag has lower treatment priority than expected (for
            example, should be Immediate but tagged Delayed), the error that costs lives;
            over-triage is the reverse. Both count only notes where the rules decided a tag. Review
            flagged: the AI's own reading differed from the rules, among notes
            where the rules decided a tag.
          </p>
        </section>
      )}
    </main>
  )
}
