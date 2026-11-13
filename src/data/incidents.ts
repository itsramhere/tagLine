import type { Incident } from '../triage/types.ts'

/**
 * Phase 3: create/join an incident by 6-character code.
 */
export async function createIncident(_name: string): Promise<Incident> {
  throw new Error('createIncident is not implemented yet (Phase 3)')
}

export async function joinIncident(_code: string): Promise<Incident> {
  throw new Error('joinIncident is not implemented yet (Phase 3)')
}
