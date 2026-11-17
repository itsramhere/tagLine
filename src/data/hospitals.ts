import type { GeoPoint } from '../triage/types.ts'

/**
 * Phase 9: seeded hospital list for the demo city.
 *
 * Fictional names and capacities — no real facility data anywhere in this repo.
 * Phase 7's transport plan reads this list; Phase 3 can replace it with a
 * Firestore collection without changing the planner's signature.
 */
export interface Hospital {
  id: string
  name: string
  location: GeoPoint
  /** Total treatment bays. */
  capacity: number
  /** Bays currently free. */
  available: number
  /** Trauma centre level, 1 = highest. `null` = not a trauma centre. */
  traumaLevel: 1 | 2 | 3 | null
  /** Whether the facility can take paediatric casualties. */
  pediatric: boolean
  /** Whether the facility can take burns. */
  burns: boolean
}

export const HOSPITALS: readonly Hospital[] = [
  {
    id: 'harbor-general',
    name: 'Harbor General',
    location: { lat: 37.7793, lng: -122.4192 },
    capacity: 48,
    available: 12,
    traumaLevel: 1,
    pediatric: true,
    burns: true,
  },
  {
    id: 'mission-trauma',
    name: 'Mission Trauma Center',
    location: { lat: 37.7599, lng: -122.4148 },
    capacity: 32,
    available: 5,
    traumaLevel: 1,
    pediatric: false,
    burns: false,
  },
  {
    id: 'presidio-medical',
    name: 'Presidio Medical',
    location: { lat: 37.7989, lng: -122.4662 },
    capacity: 24,
    available: 9,
    traumaLevel: 2,
    pediatric: true,
    burns: false,
  },
  {
    id: 'bayview-community',
    name: 'Bayview Community',
    location: { lat: 37.7299, lng: -122.3901 },
    capacity: 18,
    available: 7,
    traumaLevel: 3,
    pediatric: true,
    burns: false,
  },
  {
    id: 'sunset-childrens',
    name: 'Sunset Children\u2019s',
    location: { lat: 37.7601, lng: -122.4943 },
    capacity: 20,
    available: 6,
    traumaLevel: 2,
    pediatric: true,
    burns: true,
  },
  {
    id: 'richmond-field',
    name: 'Richmond Field Station',
    location: { lat: 37.7801, lng: -122.4752 },
    capacity: 12,
    available: 12,
    traumaLevel: null,
    pediatric: false,
    burns: false,
  },
]

export function getHospitals(): readonly Hospital[] {
  return HOSPITALS
}
