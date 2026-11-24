import type { Patient } from './types.ts'

/**
 * START requires reassessment: an Immediate casualty every 15 minutes, a
 * Delayed one every 30. Walking wounded and expectant casualties are not
 * re-checked on a clock, and a transported patient is out of the incident.
 */
export interface RetriageConfig {
  redMin: number
  yellowMin: number
}

export const DEFAULT_RETRIAGE_CONFIG: RetriageConfig = {
  redMin: 15,
  yellowMin: 30,
}

export interface RetriageStatus {
  due: boolean
  /** Whole minutes past the threshold; 0 when due but not yet a minute over. */
  overdueByMin: number
}

/** The fields the clock needs; a full `Patient` (or a seed without an id) fits. */
export type RetriagePatient = Pick<
  Patient,
  'category' | 'status' | 'createdAtClient' | 'history'
>

/**
 * The newest assessment time, or the tag time when there is none. A commander
 * override is not an assessment, so it never restarts the clock.
 */
export function lastAssessedAt(patient: RetriagePatient): number {
  const assessments = patient.history.filter((entry) => entry.kind !== 'OVERRIDE')
  if (assessments.length === 0) return patient.createdAtClient
  return Math.max(...assessments.map((entry) => entry.at))
}

export function dueForRetriage(
  patient: RetriagePatient,
  now: number,
  config: RetriageConfig = DEFAULT_RETRIAGE_CONFIG,
): RetriageStatus {
  if (patient.status === 'TRANSPORTED') return { due: false, overdueByMin: 0 }
  if (patient.category !== 'RED' && patient.category !== 'YELLOW') {
    return { due: false, overdueByMin: 0 }
  }

  const thresholdMin = patient.category === 'RED' ? config.redMin : config.yellowMin
  const elapsedMin = (now - lastAssessedAt(patient)) / 60_000
  if (elapsedMin < thresholdMin) return { due: false, overdueByMin: 0 }

  return { due: true, overdueByMin: Math.max(0, Math.floor(elapsedMin) - thresholdMin) }
}
