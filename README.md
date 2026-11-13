# Tagline

Offline-first mass-casualty triage with **Firebase AI Logic hybrid inference**.

At a mass-casualty incident, medics sort patients with the START triage protocol into four tags —
RED (immediate), YELLOW (delayed), GREEN (walking wounded), BLACK (deceased/expectant). Cell
networks are jammed, so the command post doesn't know how many patients there are, how bad they
are, or where.

Tagline is:

1. **a medic app** that tags a patient in about 5 seconds, **even with no network**, and
2. **a command-post board** in Chrome that fills up live with colored map pins the moment any
   connection comes back.

> **Safety:** decision support only. The deterministic START/JumpSTART rules engine assigns every
> category; the AI only extracts observations and cross-checks. The medic confirms.

## Status

Scaffold + deterministic triage rules engine (Phase 2). See `TAGLINE_PLAN.md` for the full build
plan.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in your Firebase web config
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm test` | Vitest unit tests |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

## License

Apache-2.0 — see [LICENSE](./LICENSE).
