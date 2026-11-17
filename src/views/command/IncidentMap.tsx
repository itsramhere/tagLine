import { useEffect } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { getIncident } from '../../data/incidents.ts'
import { markTransported } from '../../data/patients.ts'
import { usePatients } from '../../data/usePatients.ts'
import { CATEGORY_LABEL, type Category, type Patient } from '../../triage/types.ts'

const PIN_COLOR: Record<Category, string> = {
  RED: '#dc2626',
  YELLOW: '#eab308',
  GREEN: '#16a34a',
  BLACK: '#475569',
}

/**
 * The newest tag pulses — the "board lights up" moment. Derived purely from the
 * data (no `Date.now()` during render) so the component stays idempotent.
 */
function newestTagAt(patients: Patient[]): number {
  return patients.reduce((latest, patient) => Math.max(latest, patient.createdAtClient), 0)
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

/** Phase 6: Leaflet map with category-colored pins; newest pins pulse. */
export default function IncidentMap() {
  const incident = getIncident()
  const patients = usePatients()
  const newestAt = newestTagAt(patients)

  return (
    <section
      aria-label="Incident map"
      className="relative h-80 overflow-hidden rounded-xl bg-slate-900 ring-1 ring-slate-700 lg:h-[28rem]"
    >
      <MapContainer
        center={[incident.center.lat, incident.center.lng]}
        zoom={15}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitToPatients patients={patients} />

        {patients.map((patient) => {
          const isNewest = patient.createdAtClient === newestAt
          return (
            <CircleMarker
              key={patient.id}
              center={[patient.location.lat, patient.location.lng]}
              radius={isNewest ? 11 : 8}
              pathOptions={{
                color: '#0f172a',
                weight: 2,
                fillColor: PIN_COLOR[patient.category],
                fillOpacity: patient.status === 'TRANSPORTED' ? 0.35 : 0.95,
                className: isNewest ? 'pin-pulse' : undefined,
              }}
            >
              <Popup>
                <div className="space-y-1 text-slate-900">
                  <div className="font-mono text-sm font-bold">{patient.tagNumber}</div>
                  <div className="text-xs font-semibold">
                    {patient.category} · {CATEGORY_LABEL[patient.category]}
                  </div>
                  <div className="text-xs">{patient.rulesReasonPath.at(-1) ?? 'No reason recorded'}</div>
                  <div className="text-xs text-slate-600">
                    {patient.status === 'TRANSPORTED' ? 'Transported' : 'On scene'} · {patient.route}
                  </div>
                  {patient.status === 'ON_SCENE' && (
                    <button
                      type="button"
                      onClick={() => markTransported(patient.id)}
                      className="mt-1 rounded bg-sky-600 px-2 py-1 text-xs font-semibold text-white"
                    >
                      Mark transported
                    </button>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>

      {patients.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 z-[500] text-center text-xs text-slate-300">
          No patients yet — tag one on the medic view and it appears here.
        </p>
      )}
    </section>
  )
}
