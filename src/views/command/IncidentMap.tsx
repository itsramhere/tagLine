import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { getIncident } from '../../data/incidents.ts'
import { markTransported } from '../../data/patients.ts'
import { usePatients } from '../../data/usePatients.ts'
import { getRetriageConfig } from '../../firebase/remoteConfig.ts'
import { STRINGS } from '../../strings.ts'
import { dueForRetriage } from '../../triage/retriage.ts'
import { CATEGORY_LABEL, type Category, type Patient } from '../../triage/types.ts'
import { QUESTIONS } from '../medic/questions.ts'

const PIN_COLORS: Record<Category, string> = {
  RED: 'var(--color-t-red)',
  YELLOW: 'var(--color-t-yellow)',
  GREEN: 'var(--color-t-green)',
  BLACK: 'var(--color-t-black)',
}

function getSvgPath(category: Category): string {
  switch (category) {
    case 'RED':
      return '<path d="M12 2 23 21H1z" fill="currentColor" stroke="#000" stroke-width="1.2"/>'
    case 'YELLOW':
      return '<path d="M12 1 23 12 12 23 1 12z" fill="currentColor" stroke="#000" stroke-width="1.2"/>'
    case 'GREEN':
      return '<circle cx="12" cy="12" r="10.5" fill="currentColor" stroke="#000" stroke-width="1.2"/>'
    case 'BLACK':
      return '<path d="M4 7 7 4l5 5 5-5 3 3-5 5 5 5-3 3-5-5-5 5-3-3 5-5z" fill="currentColor" stroke="#000" stroke-width="1.2"/>'
  }
}

function createPinIcon(category: Category, isNew: boolean, overdue: boolean): L.DivIcon {
  const color = PIN_COLORS[category]
  const path = getSvgPath(category)
  const ringHtml = isNew
    ? '<span class="pin-ring ring" style="position:absolute;width:44px;height:44px;top:-9px;left:-9px;border:3px solid #fff;border-radius:50%;pointer-events:none;"></span>'
    : ''
  // A dashed outline, not a colour: the legend explains it.
  const overdueHtml = overdue
    ? '<span style="position:absolute;width:34px;height:34px;top:-4px;left:-4px;border:2px dashed var(--color-text);border-radius:50%;pointer-events:none;"></span>'
    : ''

  return L.divIcon({
    className: 'calm-pin-container',
    html: `
      <div style="position:relative;width:26px;height:26px;">
        ${ringHtml}
        ${overdueHtml}
        <svg viewBox="0 0 24 24" style="width:26px;height:26px;color:${color};display:block;" aria-hidden="true">
          ${path}
        </svg>
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })
}

function FitToPatients({ patients }: { patients: Patient[] }) {
  const map = useMap()

  useEffect(() => {
    if (patients.length === 0) return
    const bounds: [number, number][] = patients.map((patient) => [
      patient.location.lat,
      patient.location.lng,
    ])
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 })
  }, [map, patients])

  return null
}

interface PatientMarkerProps {
  patient: Patient
  icon: L.DivIcon
  onOpenHandoff: (id: string) => void
}

function PatientMarker({ patient, icon, onOpenHandoff }: PatientMarkerProps) {
  const markerRef = useRef<L.Marker>(null)
  const label = `${patient.tagNumber} · ${STRINGS.categories[patient.category]}`

  // Leaflet builds the marker element itself, so name it after every render.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      markerRef.current?.getElement()?.setAttribute('aria-label', label)
    })
    return () => cancelAnimationFrame(frame)
  })

  return (
    <Marker
      ref={markerRef}
      position={[patient.location.lat, patient.location.lng]}
      icon={icon}
    >
      <Tooltip direction="top" offset={[0, -10]}>
        {label}
      </Tooltip>
      <Popup>
        <div className="space-y-1 text-text">
          <div className="mono text-[14px] font-bold">{patient.tagNumber}</div>
          <div className="text-[13px] font-semibold">
            {STRINGS.categories[patient.category]} · {CATEGORY_LABEL[patient.category]}
          </div>
          <div className="text-[13px] text-muted">
            {patient.rulesReasonPath.at(-1) ?? STRINGS.tagFlow.noPath}
          </div>
          {patient.injuries.length > 0 && (
            <div className="text-[13px] text-muted">
              {STRINGS.command.injuries(patient.injuries)}
            </div>
          )}
          {patient.notAssessed && patient.notAssessed.length > 0 && (
            <div className="text-[13px] text-muted">
              <div className="font-semibold">
                {STRINGS.command.notAssessedCount(patient.notAssessed.length)}
              </div>
              <ul className="mt-0.5 list-disc pl-4">
                {patient.notAssessed.map((key) => (
                  <li key={key}>{QUESTIONS[key].label}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="text-[13px] text-muted">
            {patient.status === 'TRANSPORTED'
              ? STRINGS.command.statusTransported
              : STRINGS.command.statusOnScene}{' '}
            · {STRINGS.routes.readBy[patient.route]}
          </div>
          {patient.relayedVia === 'QR' && (
            <div className="text-[13px] text-muted">{STRINGS.relay.receivedByQr}</div>
          )}
          <div className="mt-1 flex flex-wrap gap-2">
            {patient.status === 'ON_SCENE' && (
              <button
                type="button"
                onClick={() => markTransported(patient.id)}
                className="h-8 cursor-pointer border border-line2 px-2.5 text-[13px] font-bold hover:bg-raise"
                aria-label={STRINGS.command.markTransported(patient.tagNumber)}
              >
                {STRINGS.command.transportAction}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenHandoff(patient.id)}
              className="h-8 cursor-pointer border border-line2 px-2.5 text-[13px] font-bold hover:bg-raise"
              aria-label={STRINGS.command.handoffFor(patient.tagNumber)}
            >
              {STRINGS.command.handoffAction}
            </button>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

export interface IncidentMapProps {
  onOpenHandoff: (id: string) => void
}

export default function IncidentMap({ onOpenHandoff }: IncidentMapProps) {
  const incident = getIncident()
  const patients = usePatients()
  const config = getRetriageConfig()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 2000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <section
      aria-label="Incident map"
      className="relative h-full min-h-[380px] w-full overflow-hidden bg-bg"
    >
      <MapContainer
        center={[incident.center.lat, incident.center.lng]}
        zoom={15}
        scrollWheelZoom
        className="h-full w-full min-h-[380px]"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <FitToPatients patients={patients} />

        {patients.map((patient) => (
          <PatientMarker
            key={patient.id}
            patient={patient}
            icon={createPinIcon(
              patient.category,
              now - patient.createdAtClient < 10000,
              dueForRetriage(patient, now, config).due,
            )}
            onOpenHandoff={onOpenHandoff}
          />
        ))}
      </MapContainer>

      {patients.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] text-center text-[14px] text-muted">
          {STRINGS.command.mapEmpty}
        </p>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex items-center gap-2 border border-line bg-bg/90 px-2.5 py-1.5 text-[12px] text-muted">
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 rounded-full border-2 border-dashed border-text"
        />
        {STRINGS.command.overdueLegend}
      </div>
    </section>
  )
}
