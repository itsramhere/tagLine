import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getOnDeviceAvailability } from '../ai/capability.ts'
import BigButton from '../components/BigButton.tsx'
import StatusBar from '../components/StatusBar.tsx'
import { UpdateBar } from '../components/UpdateBar.tsx'
import { seedDemoIncident } from '../data/demoSeed.ts'
import { getIncident } from '../data/incidents.ts'
import { STRINGS } from '../strings.ts'

type Role = 'medic' | 'command'

const ROLES: { value: Role; title: string; body: string }[] = [
  { value: 'medic', title: STRINGS.landing.medicTitle, body: STRINGS.landing.medicBody },
  { value: 'command', title: STRINGS.landing.commandTitle, body: STRINGS.landing.commandBody },
]

/**
 * Phase 5: the landing is a two-column split. The left half says what the app
 * does and how it behaves without a network; the right half is the way in —
 * pick a role, read the incident code, join.
 */
export default function Landing() {
  const navigate = useNavigate()
  const incident = getIncident()
  const [role, setRole] = useState<Role>('medic')
  const [aiReady, setAiReady] = useState(true)

  useEffect(() => {
    void getOnDeviceAvailability().then((availability) => {
      setAiReady(availability === 'available')
    })
  }, [])

  function openRole(next: Role) {
    navigate(next === 'medic' ? '/medic' : '/command')
  }

  // The demo ships a single incident. This seeds it with the Route 9 patients
  // when the board is empty, then hands over to command.
  function loadDemoIncident() {
    seedDemoIncident()
    navigate('/command')
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <StatusBar
        showIncident={false}
        actions={
          <>
            <span className="flex items-center border-l border-line px-3 text-[15px] text-muted sm:px-[18px]">
              {STRINGS.landing.signedIn}
            </span>
            {!aiReady && (
              <span className="flex items-center border-l border-line px-3 text-[15px] font-semibold text-warn sm:px-[18px]">
                {STRINGS.landing.offlineAiMissing}
              </span>
            )}
          </>
        }
      />

      <UpdateBar />

      <main
        id="main"
        className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.1fr_1fr]"
      >
        <section className="flex flex-col justify-between gap-12 border-line px-6 py-10 sm:px-14 sm:py-14 lg:border-r">
          <div>
            <h1 className="max-w-[13ch] text-[38px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[46px]">
              {STRINGS.landing.headline}
            </h1>
            <p className="mt-4 max-w-[46ch] text-[18px] leading-[1.5] text-muted">
              {STRINGS.landing.lede}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-3 sm:gap-0">
            {STRINGS.landing.flow.map((item) => (
              <div key={item.title} className="text-[15px] text-muted sm:pr-4">
                <b className="block text-text">{item.title}</b>
                {item.body}
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-center gap-[18px] px-6 py-10 sm:px-14 sm:py-14">
          <fieldset className="grid grid-cols-2 border border-line2">
            <legend className="sr-only">{STRINGS.landing.chooseRole}</legend>
            {ROLES.map((option, index) => (
              <label
                key={option.value}
                className={`cursor-pointer px-5 py-[18px] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-[3px] has-[:focus-visible]:outline-focus ${
                  index === 1 ? 'border-l border-line2' : ''
                } ${role === option.value ? 'bg-text text-bg' : 'text-text hover:bg-raise'}`}
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => setRole(option.value)}
                  className="sr-only"
                />
                <b className="block text-[19px]">{option.title}</b>
                <span className="text-[15px] opacity-80">{option.body}</span>
              </label>
            ))}
          </fieldset>

          <div>
            <span id="incident-code-label" className="block text-[17px] font-bold">
              {STRINGS.landing.incidentCode}
            </span>
            <div
              className="mt-2 flex gap-1.5"
              role="group"
              aria-labelledby="incident-code-label"
            >
              <span className="sr-only">{incident.code}</span>
              {incident.code.split('').map((character, index) => (
                <span
                  key={`${character}-${index}`}
                  aria-hidden="true"
                  className="mono grid h-[60px] w-[52px] place-items-center border border-line2 bg-raise text-[28px] font-semibold"
                >
                  {character}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[14px] text-muted">
              {STRINGS.landing.demoCodeNote(incident.code)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <BigButton variant="primary" onClick={() => openRole(role)}>
              {STRINGS.landing.continueAs(role)}
            </BigButton>
            <button
              type="button"
              onClick={loadDemoIncident}
              className="cursor-pointer text-[16px] underline underline-offset-[3px] hover:text-muted"
            >
              {STRINGS.landing.loadDemo}
            </button>
          </div>

          <p className="text-[14px] leading-[1.5] text-muted">{STRINGS.landing.footnote}</p>
        </section>
      </main>
    </div>
  )
}
