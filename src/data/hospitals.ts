import type { GeoPoint } from '../triage/types.ts'

export interface Hospital {
  id: string
  name: string
  location: GeoPoint
  /** Fictional demo capacities. */
  traumaBeds: number
  burnBeds: number
  pediatric: boolean
}

/** Seeded demo-city hospital list (Phase 9 fills in the real coordinates). */
export const HOSPITALS: readonly Hospital[] = [
  {
    id: 'h1',
    name: 'Riverside General',
    location: { lat: 0, lng: 0 },
    traumaBeds: 12,
    burnBeds: 4,
    pediatric: true,
  },
  {
    id: 'h2',
    name: 'St. Aloysius Trauma Center',
    location: { lat: 0, lng: 0 },
    traumaBeds: 18,
    burnBeds: 0,
    pediatric: false,
  },
  {
    id: 'h3',
    name: 'Northgate Medical',
    location: { lat: 0, lng: 0 },
    traumaBeds: 8,
    burnBeds: 2,
    pediatric: true,
  },
  {
    id: 'h4',
    name: 'Mercy Burn Unit',
    location: { lat: 0, lng: 0 },
    traumaBeds: 4,
    burnBeds: 16,
    pediatric: false,
  },
  {
    id: 'h5',
    name: 'Children’s Hospital of the Valley',
    location: { lat: 0, lng: 0 },
    traumaBeds: 10,
    burnBeds: 2,
    pediatric: true,
  },
  {
    id: 'h6',
    name: 'Lakeshore Community',
    location: { lat: 0, lng: 0 },
    traumaBeds: 6,
    burnBeds: 0,
    pediatric: false,
  },
]
