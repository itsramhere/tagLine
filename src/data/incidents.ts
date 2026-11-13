import type { Incident } from '../triage/types.ts'

/**
 * Phase 5 runs against a fixed demo incident so the medic flow works with no
 * Firebase project. Phase 3 replaces this with create/join by 6-character code.
 */
export const DEMO_INCIDENT: Incident = {
  id: 'demo-route-9',
  name: 'Route 9 bus collision',
  code: 'R9BUS1',
  protocol: 'JUMPSTART_AUTO',
  center: { lat: 37.7749, lng: -122.4194 },
  createdAt: 0,
  createdBy: 'demo',
}

export function getIncident(): Incident {
  return DEMO_INCIDENT
}
