# Tagline

**Offline-first mass-casualty triage, built on Firebase AI Logic hybrid inference.**

Live demo: **https://tagline-121a3.web.app** (medic: `/medic` · command post: `/command`)

## Why Tagline stands out

- **Hybrid inference where each task fits.** Two tasks run on-device with Gemini Nano in Chrome
  through Firebase AI Logic (`PREFER_ON_DEVICE`): reading the medic's note into structured triage
  inputs, and writing the ambulance handoff summary. Two run in the cloud (`ONLY_IN_CLOUD`): the
  transport plan and the situation report. Every result shows where it actually ran, read from
  `response.inferenceSource`.
- **Offline-first from end to end.** On-device AI, an offline PWA shell, Firestore's offline write
  queue, and an **offline QR tag relay** that moves tags from a medic's phone to the command
  laptop's camera with no network on either device.
- **Safe by design.** A deterministic START/JumpSTART rules engine assigns every tag. The AI only
  extracts observations and summarises notes; it never picks or changes a triage category. When
  the AI's reading and the protocol disagree, a human reviews it.
- **Measured, not claimed.** On 53 hand-labelled field notes in two sets, including 20 held out
  and written before the latest change: **zero under-triage** on Gemini Nano and in the cloud.
  Held-out field accuracy was 94.1% on-device and 98.6% in the cloud.
  See [Measured accuracy](#measured-accuracy).
- **A complete product, not a demo screen.** A medic app and a live command board, hands-free voice
  mode for gloved hands, re-check timers, a review queue, and accessible design (every category
  shown by shape and word, never by colour alone). Covered by 683 unit tests and 11 Playwright
  end-to-end tests.
- **A real problem for real users.** Built for EMS crews and incident commanders in the first hour
  of a mass-casualty incident (MCI), when cell networks jam and paper tags leave the command post
  blind.

At a mass-casualty incident (a bus crash, a building collapse), medics sort patients with the
START triage protocol into four tags: **RED** (immediate), **YELLOW** (delayed), **GREEN** (walking
wounded) and **BLACK** (deceased/expectant). Cell networks jam within minutes, so the command post
is blind: it doesn't know how many patients there are, how bad they are, or where they are.

Tagline has two parts:

1. **Medic app.** Describe a patient by voice or text, then confirm the protocol-assigned tag.
   Our [accuracy check](#measured-accuracy) covers 53 notes in two sets, with zero under-triage
   on Gemini Nano and in the cloud. Every value the AI gives must be traceable to words in the
   note through a deterministic grounding check on both routes. Once prepared, Gemini
   Nano extracts typed notes on the device with no network. The yes/no buttons work instantly with
   no AI at all. Chrome's speech recognition needs a network; typing and the buttons always work
   offline. With no signal, the phone can hand its tags to the command laptop by QR code.
2. **Command board.** Live counts, a map of coloured pins, a review queue, an on-device handoff
   summary for each ambulance crew, and a cloud-generated transport plan. It fills up as soon as
   any medic's connection comes back, or the moment a medic holds a QR code up to its camera.

**What it's for.** One patient, one tag, at the scene, in seconds. Children are triaged with
JumpSTART, every tag has a re-check timer, and a review flag goes up when the AI's reading and the
protocol disagree. It is built for the first hour of an incident, not for reporting over days.
Unlike triage apps built on sliders and forms, Tagline takes a free-text or spoken note, hands
tags over by QR code with no network on either device, and writes the ambulance handoff on the
device.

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
- **Offline QR tag relay.** With no network at all, a medic opens **Hand over by QR** and holds
  the phone up to the command laptop. **Scan tag** reads each code with the webcam and the patient
  lands on the board at once, marked "Received by QR". The code carries the same patient id, so
  when the phone reconnects, Firestore updates that patient instead of adding it twice. A newer
  re-check replaces an older one. Every code is treated as untrusted input and strictly validated
  before import. No camera? Choose a photo of the code instead.
- **On-device handoff summary.** When a patient is marked transported, or when the commander clicks
  **Handoff**, Gemini Nano writes a short handoff for the ambulance crew: situation, findings and
  concerns. The **Triage** line is copied from the protocol result, never written by the model,
  and any model text that names a different category is rejected. If the tag changes later, the
  panel says the handoff is out of date. With no model available, a template writes the same four
  blocks, so the crew always gets a handoff.
- **Accuracy check.** A hidden `/debug/eval` page measures extraction against 53 labelled notes
  in two sets, including 20 held out. Result: zero under-triage on Gemini Nano or in the cloud. See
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
| Patient facts → ambulance handoff (situation, findings, concerns) | `InferenceMode.PREFER_ON_DEVICE` (Gemini Nano on the command laptop, cloud fallback, then a template) | Short, single-turn, schema-constrained summary that works with no network; on the on-device path patient details stay on the laptop |
| Transport plan (patients → hospitals) | `InferenceMode.ONLY_IN_CLOUD` | Needs the whole incident and the hospital list, and the command post is online |
| Situation report (SITREP) | `InferenceMode.ONLY_IN_CLOUD` | Long-form reasoning over every patient |

Key files:

- [`src/ai/models.ts`](src/ai/models.ts) creates the hybrid model (`onDeviceParams` with a
  `responseConstraint` JSON schema, `inCloudParams` with `responseJsonSchema`) and the cloud-only
  model.
- [`src/ai/extractInputs.ts`](src/ai/extractInputs.ts) holds the structured extraction prompt and
  schema, and reads `response.inferenceSource` to record where each call actually ran.
- [`src/ai/grounding.ts`](src/ai/grounding.ts) checks extracted values against the note on both
  routes and fills blanks from plain patterns without overwriting a model value.
- [`src/ai/router.ts`](src/ai/router.ts) is the fallback chain: **⚡ on-device → ☁ cloud → 📏 rules
  only**. AI never blocks tagging; if every model fails, the medic answers yes/no START questions.
- [`src/ai/capability.ts`](src/ai/capability.ts) checks `LanguageModel.availability()` and runs the
  user-initiated model download (`initializeDeviceModel`).
- [`src/ai/crossCheck.ts`](src/ai/crossCheck.ts) compares the AI's category with the rules engine's
  and sets `needsReview` when they disagree.
- [`src/ai/handoff.ts`](src/ai/handoff.ts) writes the handoff. The fact sheet sent to the model
  leaves out the category, the protocol line is built in code, and output naming another category
  is rejected. `routeHandoff` in `router.ts` never throws: any error ends in the template.
- [`src/relay/`](src/relay) encodes a tag into a QR payload of at most 1,100 characters, decodes
  and validates scanned codes, and imports them without duplicates. A unit test paints the QR code
  and reads it back with `jsQR`.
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

**Offline QR relay** (a phone and a laptop with a webcam):

1. On the phone, open `/medic` once while online, then turn on airplane mode and tag a patient.
2. Tap **Hand over by QR**. On the laptop's `/command`, click **Scan tag** and allow the camera.
3. Hold the phone's code up to the camera. The patient appears on the board, marked "Received by QR".
4. Turn the phone's network back on. The tag syncs and the board still shows it once.

**Handoff summary:** on `/command`, click **Handoff** on any patient in the table or on a map pin,
then **Prepare handoff**. The panel shows where it was written (on-device, cloud or template).

On `/command`, **Load Route 9 demo** adds 25 fictional patients. All data in this project is
fictional.

## Measured accuracy

The extraction check uses 53 fictional field notes in two sets: the held-out 20 in
[`src/ai/__fixtures__/notes-heldout.json`](src/ai/__fixtures__/notes-heldout.json) and the original
33 in [`src/ai/__fixtures__/notes.json`](src/ai/__fixtures__/notes.json). Each note has hand-labelled
inputs and the category the rules engine must give for them. The held-out labels follow the
original set's conventions and were reviewed by hand. A unit test checks every label against the
rules engine.

After extraction on both routes, the deterministic grounding check requires every number to
appear in the note as digits or words and every yes/no or AVPU answer to have a matching word;
unsupported values become null and the app asks the medic. It fills blanks from plain patterns
such as "RR 34", "cap refill 3", "5 y/o" and "no radial pulse", without overwriting a model value.

To run it:

1. Use desktop Chrome with Gemini Nano ready (see [Try it](#try-it)), online, with the app
   configured for your Firebase project (`npm run dev` works).
2. Open `/debug/eval` and use the **Notes** picker to choose **Held-out (20)**, the default, or
   **Original (33)**. Click **Run evaluation**. It runs each selected note twice: once preferring
   on-device, once cloud-only. To stay inside the
   free-tier rate limit it leaves 4 s between cloud calls and retries rate-limited ones after 5,
   10 and 20 s, so expect several minutes; the page shows the time left. Waits are not counted in
   latency. Tick **Only run the on-device row** to skip the cloud-only run. Check the **Failed**
   column and the failure list before using the numbers.
3. If the page warns that no note ran on-device, prepare offline AI on `/medic` and run again.
4. Click **Copy as Markdown** and paste the result below.

| Run | Notes | Failed | Field accuracy | Fabricated | Missed | Wrong | Category agreement | Under-triage | Over-triage | Review flagged | Median latency, on-device | Median latency, cloud |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Prefer on-device (Gemini Nano), held-out 20 | 20 | 0 | 94.1% (207/220) | 1 | 8 | 4 | 65.0% (13/20) | 0/13 | 2/13 | 28.6% (4/14) | 7894 ms (n=20) | — |
| Cloud only, held-out 20 | 20 | 0 | 98.6% (217/220) | 3 | 0 | 0 | 95.0% (19/20) | 0/17 | 0/17 | 16.7% (3/18) | — | 1414 ms (n=20) |
| Prefer on-device (Gemini Nano), original 33 | 33 | 0 | 95.3% (346/363) | 0 | 13 | 4 | 72.7% (24/33) | 0/21 | 2/21 | 28.6% (6/21) | 7691 ms (n=33) | — |
| Cloud only, original 33 | 33 | 0 | 99.4% (361/363) | 2 | 0 | 0 | 100.0% (33/33) | 0/28 | 0/28 | 7.1% (2/28) | — | 1397 ms (n=33) |

Measured in desktop Chrome on an RTX 4050 laptop, with 0 failed calls in every run. All four rows
were measured on 2026-11-29 with the grounding check.

**How the test was kept fair.** The original 33 notes were written on 2026-11-25, after the
extraction prompt was frozen on 2026-11-21. The prompt is unchanged; the most predictable on-device
sampling requested in `models.ts` likely had no effect without Chrome's required origin trial.
The held-out 20 were written on 2026-11-29 before any code changed, in a separate pass that did not
see the extraction prompt.
The grounding check was developed against the original 33 only, without access to the held-out
notes. The original set's new numbers are development numbers; the held-out set is the
independent check.

The samples are small. Zero under-triage gives approximate 95% upper bounds by the rule of three:
the true rate is probably below about 9% for on-device across both sets (34 decided tags,
13 + 21), and below about 7% for cloud across both sets (45 decided tags, 17 + 28).
Zero observed under-triage does not establish a zero true rate.
A larger, independently written set is still the next step.

Before/after grounding on the original 33, on-device (development set, not an independent test):
fabricated 7 → 0, missed 9 → 13, wrong 4 → 4, field accuracy 94.5% → 95.3%, right tag at once
20 → 19 of 28, left waiting on a question 6 → 7, over-triaged 2 → 2, review flagged 36.4% → 28.6%.

Before/after grounding on the original 33, cloud (development set, not an independent test):
fabricated 8 → 2, field accuracy 97.8% → 99.4%, right tag 33 of 33 both times.

**What the numbers mean**

- **Zero under-triage in every run.** No decided tag had a lower priority than expected.
- **Held-out Gemini Nano:** field accuracy was 94.1%. Of the 17 notes that should produce a tag,
  11 got the right one at once, 4 were left waiting on a question because a field was read as null
  (the safe way to fail), and 2 were over-triaged (the safe direction). None were under-triaged.
- **Held-out cloud:** field accuracy was 98.6%; 19 of 20 notes gave the expected result, with
  zero under-triage.
- **Original cloud:** field accuracy was 99.4%; all 33 notes gave the expected result.
- **Grounding:** the check mainly removes fabricated values, which can change a tag, at the cost
  of a few more missed values, which make the app ask the medic.
- **Review flags:** on the held-out set, 28.6% (4/14) of decided on-device tags and 16.7% (3/18)
  of decided cloud tags were flagged for review.
- **Latency:** on-device medians were 7.7 to 7.9 s in the 2026-11-29 runs, against 5.0 s on
  2026-11-26 on the same laptop. The grounding check itself takes well under a millisecond;
  the cause of the difference was not identified. Cloud median latency was about 1.4 s in both
  2026-11-29 runs (1414 ms held-out, 1397 ms original).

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
| `npm test` | 683 Vitest unit tests (triage engines, router, cross-check, handoff, QR relay, planning) |
| `npx playwright test` | 11 end-to-end tests, including tagging, offline PWA load and the QR relay |
| `npm run lint` | ESLint |

Firebase setup: enable AI Logic (Gemini Developer API), Firestore, Anonymous Auth, App Check and
Remote Config, then run `firebase deploy --only firestore:rules,remoteconfig,hosting`.

## Stack

Vite · React 19 · TypeScript · Tailwind CSS v4 · Leaflet/OpenStreetMap · vite-plugin-pwa · `qrcode`
and `jsQR` · Vitest · Playwright · Firebase JS SDK (`firebase/ai`, Firestore, Auth, App Check, Remote Config, Hosting).

## License

Apache-2.0. See [LICENSE](./LICENSE).
