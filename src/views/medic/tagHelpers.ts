import type { AgeGroup, GeoPoint, TriageInputs } from '../../triage/types.ts'
import { CHILD_AGE_CUTOFF_YEARS } from '../../triage/triage.ts'
import { listPatients } from '../../data/localStore.ts'

/**
 * Fill only the fields the medic has not answered yet. AI extraction must never
 * overwrite a human observation.
 */
export function mergeInputs(base: TriageInputs, incoming: TriageInputs): TriageInputs {
  return {
    canWalk: base.canWalk ?? incoming.canWalk,
    breathing: base.breathing ?? incoming.breathing,
    breathingAfterAirway: base.breathingAfterAirway ?? incoming.breathingAfterAirway,
    respRate: base.respRate ?? incoming.respRate,
    radialPulse: base.radialPulse ?? incoming.radialPulse,
    capRefillSec: base.capRefillSec ?? incoming.capRefillSec,
    followsCommands: base.followsCommands ?? incoming.followsCommands,
    ageYears: base.ageYears ?? incoming.ageYears,
    pulse: base.pulse ?? incoming.pulse,
    avpu: base.avpu ?? incoming.avpu,
    breathingAfterRescueBreaths:
      base.breathingAfterRescueBreaths ?? incoming.breathingAfterRescueBreaths,
  }
}

export function ageGroupFor(ageYears: number | null): AgeGroup {
  if (ageYears === null) return 'unknown'
  return ageYears < CHILD_AGE_CUTOFF_YEARS ? 'child' : 'adult'
}

/** HH:MM in the device's local time, for tag rows and the verdict line. */
export function clockTime(at: number): string {
  const date = new Date(at)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** e.g. "M2-007" — medic short id plus a per-medic counter. */
export function nextTagNumber(shortId: string): string {
  const used = listPatients().filter((patient) => patient.tagNumber.startsWith(`${shortId}-`)).length
  return `${shortId}-${String(used + 1).padStart(3, '0')}`
}

/** Scatter around the incident centre when geolocation is unavailable. */
export function jitter(center: GeoPoint): GeoPoint {
  return {
    lat: center.lat + (Math.random() - 0.5) * 0.002,
    lng: center.lng + (Math.random() - 0.5) * 0.002,
  }
}

export function getLocation(center: GeoPoint): Promise<GeoPoint> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(jitter(center))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => resolve(jitter(center)),
      { timeout: 4000, maximumAge: 30_000 },
    )
  })
}
