import { Link } from 'react-router-dom'

export default function Landing() {
  return (
    <main id="main" className="mx-auto flex min-h-full max-w-5xl flex-col justify-center gap-10 px-6 py-16">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-400">
          Mass-casualty triage
        </p>
        <h1 className="text-5xl font-black tracking-tight text-white sm:text-6xl">Tagline</h1>
        <p className="max-w-2xl text-lg text-slate-300">
          Tag a patient in five seconds with no network. The command board fills up live the moment
          any connection comes back.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/medic"
          className="group rounded-2xl bg-slate-900 p-6 ring-1 ring-slate-700 transition hover:ring-sky-500"
        >
          <h2 className="text-xl font-bold text-white">Medic</h2>
          <p className="mt-2 text-sm text-slate-400">
            Tag patients on scene. Works offline with on-device AI, falls back to the cloud, then to
            plain protocol rules.
          </p>
          <span className="mt-4 inline-block text-sm font-semibold text-sky-400 group-hover:underline">
            Open medic view →
          </span>
        </Link>

        <Link
          to="/command"
          className="group rounded-2xl bg-slate-900 p-6 ring-1 ring-slate-700 transition hover:ring-sky-500"
        >
          <h2 className="text-xl font-bold text-white">Command post</h2>
          <p className="mt-2 text-sm text-slate-400">
            Live counts, map pins and a review queue for the incident commander, plus cloud
            transport planning.
          </p>
          <span className="mt-4 inline-block text-sm font-semibold text-sky-400 group-hover:underline">
            Open command board →
          </span>
        </Link>
      </div>

      <p className="text-xs text-slate-500">
        Decision support only. The START/JumpSTART rules engine assigns every category; the medic
        confirms it.
      </p>
    </main>
  )
}
