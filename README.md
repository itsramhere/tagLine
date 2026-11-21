# Tagline

**Offline-first mass-casualty triage, built on Firebase AI Logic hybrid inference.**

Live demo: **https://tagline-121a3.web.app** (medic: `/medic` · command post: `/command`)

At a mass-casualty incident (a bus crash, a building collapse), medics sort patients with the
START triage protocol into four tags: **RED** (immediate), **YELLOW** (delayed), **GREEN** (walking
wounded) and **BLACK** (deceased/expectant). Cell networks jam within minutes, so the command post
is blind: it doesn't know how many patients there are, how bad they are, or where they are.

Tagline has two parts:

1. **Medic app.** Describe a patient by voice or text and get a triage tag in about 5 seconds,
   **with no network at all**. Gemini Nano runs in Chrome on the laptop itself.
2. **Command board.** Live counts, a map of coloured pins, a review queue, and a cloud-generated
   transport plan. It fills up automatically as soon as any medic's connection comes back.

> **Safety:** Tagline is decision support, not a diagnostic device. A deterministic START/JumpSTART
> rules engine assigns every category. The AI only *extracts* observations from the medic's note
> and *cross-checks* the result. When the AI and the rules disagree, the patient is flagged for
> human review. The medic always confirms.

![Architecture](assets/architecture.svg)

## How we use Firebase AI Logic hybrid inference

| Task | Inference mode | Why it runs there |
| --- | --- | --- |
| Note → structured triage inputs | `InferenceMode.PREFER_ON_DEVICE` (Gemini Nano in Chrome, cloud fallback) | Works with no network; patient notes never leave the device; low latency |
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
3. Turn Wi-Fi off and tag a patient. The badge shows **⚡ On-device**.
4. Turn Wi-Fi back on and watch the pin appear on `/command` in a second window.

On `/command`, **Load Route 9 demo** adds 25 fictional patients. All data in this project is
fictional.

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
