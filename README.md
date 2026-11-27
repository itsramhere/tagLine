# Tagline

**Offline-first mass-casualty triage, built on Firebase AI Logic hybrid inference.**

Live demo: **https://tagline-121a3.web.app** (medic: `/medic` · command post: `/command`)

At a mass-casualty incident (a bus crash, a building collapse), medics sort patients with the
START triage protocol into four tags: **RED** (immediate), **YELLOW** (delayed), **GREEN** (walking
wounded) and **BLACK** (deceased/expectant). Cell networks jam within minutes, so the command post
is blind: it doesn't know how many patients there are, how bad they are, or where they are.

Tagline has two parts:

1. **Medic app.** Describe a patient by voice or text, then confirm the protocol-assigned tag.
   Extraction takes a median of 2.5 s in the cloud and 5.0 s on Gemini Nano, with no
   under-triage on either path in our [accuracy check](#measured-accuracy). Prepared Gemini Nano can extract typed notes on the device offline. The yes/no buttons work
   instantly with no AI at all. Chrome's speech recognition needs a network; typing and the
   buttons always work offline.
2. **Command board.** Live counts, a map of coloured pins, a review queue, and a cloud-generated
   transport plan. It fills up automatically as soon as any medic's connection comes back.

**What it's for.** One patient, one tag, at the scene, in seconds. Children are triaged with
JumpSTART, every tag has a re-check timer, and a review flag goes up when the AI's reading and the
protocol disagree. It is built for the first hour of an incident, not for reporting over days.

**Who runs it, on what.** Gemini Nano on the web needs desktop Chrome, so the on-device path is
for a laptop or Chromebook at the casualty collection point, in the command vehicle or in an
ambulance, where a medic or scribe tags the patients in front of them. Medics on phones use the
same app: cloud extraction while there is any signal, the rules-only yes/no flow when there is
none, and their tags sync to the board when they reconnect.

**Why the AI doesn't pick the tag.** When GPT-4 was asked to assign START categories directly to
391 simulated disaster patients it was right 63.9% of the time, overtriaged about a third, and its
authors judged it insufficient for disaster triage (Franc et al., *JMIR* 2024,
[doi:10.2196/55648](https://doi.org/10.2196/55648)). Tagline asks the model only what the medic
observed; the protocol decides.

**Features**

- **Voice or text tagging.** Describe the patient, get a protocol-assigned tag and the reason path.
- **Hands-free mode.** For medics in gloves: a toggle on the medic home screen makes the app read
  each follow-up question aloud and listen for a spoken answer ("yes", "twenty-four", "alert",
  "skip"). It shows what it heard and gives a 2-second window to cancel before applying it.
  Anything ambiguous is ignored. Hands-free mode turns itself off offline; typing and the
  buttons always work.
- **Can't assess.** A medic can skip a measurement they can't take (no watch, cold fingers). The
  protocol then tags up, and the tag records what was skipped.
- **Re-check reminders.** RED patients are due for reassessment after 15 minutes and YELLOW after
  30 (Remote Config `retriage_red_min` / `retriage_yellow_min`). Overdue patients are listed on the
  medic home screen, sit at the top of the command table, and get a dashed ring on the map. A
  commander's category override does not restart the clock; only a medic's reassessment does.
- **Accuracy check.** A hidden `/debug/eval` page measures the extraction against 33 labelled
  notes. Result: no under-triage on Gemini Nano or in the cloud. See
  [Measured accuracy](#measured-accuracy).

> **Safety:** Tagline is decision support, not a diagnostic device. A deterministic START/JumpSTART
> rules engine assigns every category. The AI only *extracts* observations from the medic's note
> and *cross-checks* the result. When the AI and the rules disagree, the patient is flagged for
> human review. The medic always confirms.

![Architecture](assets/architecture.svg)

## How we use Firebase AI Logic hybrid inference

| Task | Inference mode | Why it runs there |
| --- | --- | --- |
| Note → structured triage inputs | `InferenceMode.PREFER_ON_DEVICE` (Gemini Nano in Chrome, cloud fallback) | On-device extraction works offline and keeps the note on the device; on cloud fallback, the note is sent to Gemini in the cloud |
| Transport plan (patients → hospitals) | `InferenceMode.ONLY_IN_CLOUD` | Needs the whole incident and the hospital list, and the command post is online |
| Situation report (SITREP) | `InferenceMode.ONLY_IN_CLOUD` | Long-form reasoning over every patient |

Key files:

- [`src/ai/models.ts`](src/ai/models.ts) creates the hybrid model (`onDeviceParams` with a
  `responseConstraint` JSON schema, `inCloudParams` with `responseJsonSchema`) and the cloud-only
  model.
- [`src/ai/extractInputs.ts`](src/ai/extractInputs.ts) holds the structured extraction prompt and
  schema, and reads `response.inferenceSource` to record where each call actually ran.
- [`src/ai/router.ts`](src/ai/router.ts) is the fallback chain: **⚡ on-device → ☁ cloud → 📏 rules
  only**. AI never blocks tagging; if every model fails, the medic answers yes/no START questions.
- [`src/ai/capability.ts`](src/ai/capability.ts) checks `LanguageModel.availability()` and runs the
  user-initiated model download (`initializeDeviceModel`).
- [`src/ai/crossCheck.ts`](src/ai/crossCheck.ts) compares the AI's category with the rules engine's
  and sets `needsReview` when they disagree.
- [`src/triage/`](src/triage) contains the START and JumpSTART engines, with exhaustive unit tests.

Every result shows a badge for where it ran, and the command board aggregates them ("Where the AI
ran: 62% on-device · 30% cloud · 8% rules only").

### The rest of Firebase

- **Cloud Firestore with `persistentLocalCache`.** Tags written offline queue in IndexedDB and sync
  automatically when the network returns. That is the moment the command board fills up.
- **App Check** protects the AI Logic and Firestore calls.
- **Anonymous Auth** lets medics join an incident without creating an account.
- **Remote Config** controls `triage_protocol` (START, or JumpSTART for children under 8), the
  `ondevice_enabled` kill switch, `cloud_model`, and `flag_on_disagreement`. All can be changed
  live, mid-incident.
- **Firebase Hosting** serves the app as a PWA that loads offline after the first visit.

## Try it

**Without Gemini Nano** (any browser, any phone): open the live demo. Extraction falls back to
cloud Gemini automatically and shows the ☁ badge.

**With on-device Gemini Nano** (desktop Chrome on a capable GPU):

1. In `chrome://flags`, set `#prompt-api` to **Enabled** (optionally also
   `#force-high-performance-gpu`), then relaunch Chrome.
2. Open `/medic` and click **Prepare offline AI**. The model downloads once.
3. Turn Wi-Fi off and type a patient note, then tag the patient. The badge shows **⚡ On-device**.
4. Turn Wi-Fi back on and watch the pin appear on `/command` in a second window.

On `/command`, **Load Route 9 demo** adds 25 fictional patients. All data in this project is
fictional.

## Measured accuracy

How well does the extraction step turn a medic's note into structured inputs? The check uses 33
fictional field notes in [`src/ai/__fixtures__/notes.json`](src/ai/__fixtures__/notes.json): adults
and children, every category, airway repositioning, missing information and messy dictation. Each
note has hand-labelled inputs and the category the rules engine must give for them. A unit test
checks that every label agrees with the rules engine.

To run it:

1. Use desktop Chrome with Gemini Nano ready (see [Try it](#try-it)), online, with the app
   configured for your Firebase project (`npm run dev` works).
2. Open `/debug/eval` (it is not linked from anywhere) and click **Run evaluation**. It runs every
   note twice: once preferring on-device, once cloud-only (66 model calls). To stay inside the
   free-tier rate limit it leaves 4 s between cloud calls and retries rate-limited ones after 5,
   10 and 20 s, so expect several minutes; the page shows the time left. Waits are not counted in
   latency. Tick **Only run the on-device row** to skip the cloud-only run. Check the **Failed**
   column and the failure list before using the numbers.
3. If the page warns that no note ran on-device, prepare offline AI on `/medic` and run again.
4. Click **Copy as Markdown** and paste the result below.

| Run | Notes | Failed | Field accuracy | Fabricated | Missed | Wrong | Category agreement | Under-triage | Over-triage | Review flagged | Median latency, on-device | Median latency, cloud |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prefer on-device (Gemini Nano) | 33 | 0 | 94.5% (343/363) | 7 | 9 | 4 | 75.8% (25/33) | 0/22 | 2/22 | 36.4% (8/22) | 4960 ms (n=33) | — |
| Cloud only | 33 | 0 | 97.8% (355/363) | 8 | 0 | 0 | 100.0% (33/33) | 0/28 | 0/28 | 7.1% (2/28) | — | 2459 ms (n=33) |

Measured on 2026-11-26 in desktop Chrome on a laptop (RTX 4050), all 33 on-device calls served by
Gemini Nano, cloud calls by the app's configured Gemini model.

**What the numbers mean**

- **No under-triage on either path.** No patient who should be RED was tagged lower, and no tag
  had a lower priority than expected.
- **Cloud:** every one of the 33 notes produced the expected tag (or, for notes missing
  information, no tag yet), with a median of 2.5 s.
- **Gemini Nano:** of the 28 notes that should produce a tag, 20 got the right one at once. In 6,
  Nano left a field it should have read as null, so the rules could not decide yet and the app
  asks the medic that question: the safe way to fail. 2 were over-triaged (tagged more urgent),
  the safe direction. Median 5.0 s, on the device, with no network needed.
- **Review flags:** Nano's own reading of the category disagrees with the rules more often than
  the cloud's (36% against 7%), so on-device tags send more patients to the review queue. The
  flag only asks a human to look; it never changes a tag.

- **Field accuracy:** share of the 11 input fields per note that match the label (null matches null).
- **Fabricated / Missed / Wrong:** the note did not say it but the model gave a value / the note
  said it but the model returned null / both had a value and they differed.
- **Category agreement:** the rules engine's tag for the extracted inputs equals the expected tag.
  A note that is missing information expects "no tag yet".
- **Under-triage / Over-triage:** among notes where a tag was expected and the rules decided one,
  how many got a lower / higher treatment priority than expected (RED > YELLOW > GREEN > BLACK).
  Under-triage, such as a RED patient tagged YELLOW, is the error that costs lives.
- **Review flagged:** among notes where the rules decided a tag, how often the AI's own reading
  disagreed and would send the patient to the review queue.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web config + App Check debug token
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | Vitest unit tests (triage engines, router, cross-check, planning) |
| `npm run lint` | ESLint |

Firebase setup: enable AI Logic (Gemini Developer API), Firestore, Anonymous Auth, App Check and
Remote Config, then run `firebase deploy --only firestore:rules,remoteconfig,hosting`.

## Stack

Vite · React 19 · TypeScript · Tailwind CSS v4 · Leaflet/OpenStreetMap · vite-plugin-pwa · Vitest ·
Firebase JS SDK (`firebase/ai`, Firestore, Auth, App Check, Remote Config, Hosting).

## License

Apache-2.0. See [LICENSE](./LICENSE).
