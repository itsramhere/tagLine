import { getConfig } from '../firebase/remoteConfig.ts'
import type { Incident } from '../triage/types.ts'

/**
 * The demo runs one fixed incident (`incidents/demo-route-9` in Firestore).
 * The protocol is read live from Remote Config (`triage_protocol`), so flipping
 * it in the console changes how the next patient is triaged.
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
  return { ...DEMO_INCIDENT, protocol: getConfig().triage_protocol }
}
