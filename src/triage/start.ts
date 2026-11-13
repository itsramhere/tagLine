import type { Category, TriageInputs, TriageResult } from './types.ts'

/**
 * START triage for adults.
 *
 * Source: START (Simple Triage and Rapid Treatment), Newport Beach Fire
 * Department / Hoag Hospital, 1983. The order below is the published order and
 * must not be reordered — each step assumes the previous ones were negative.
 *
 *  1. Can walk                          → GREEN
 *  2. Not breathing → reposition airway → still not breathing → BLACK
 *                                       → breathing           → RED
 *  3. Respiratory rate > 30             → RED
 *  4. No radial pulse, or cap refill > 2 s → RED
 *  5. Does not follow simple commands   → RED
 *  6. Otherwise                         → YELLOW
 *
 * The algorithm never guesses: when a field it needs is `null` it returns
 * `category: null` plus the field in `missingInputs` so the UI can ask.
 */

function decided(category: Category, reasonPath: string[]): TriageResult {
  return { category, reasonPath, missingInputs: [] }
}

function incomplete(reasonPath: string[], missing: keyof TriageInputs): TriageResult {
  return { category: null, reasonPath, missingInputs: [missing] }
}

export function triageStart(inputs: TriageInputs): TriageResult {
  const reasonPath: string[] = []

  // 1. Walking wounded.
  if (inputs.canWalk === null) return incomplete(reasonPath, 'canWalk')
  if (inputs.canWalk) return decided('GREEN', ['Can walk → GREEN'])
  reasonPath.push('Not walking')

  // 2. Breathing, and the airway manoeuvre.
  if (inputs.breathing === null) return incomplete(reasonPath, 'breathing')
  if (!inputs.breathing) {
    reasonPath.push('Not breathing')
    if (inputs.breathingAfterAirway === null) {
      return incomplete(reasonPath, 'breathingAfterAirway')
    }
    if (!inputs.breathingAfterAirway) {
      return decided('BLACK', [...reasonPath, 'Still not breathing after airway repositioned → BLACK'])
    }
    return decided('RED', [...reasonPath, 'Breathes after airway repositioned → RED'])
  }
  reasonPath.push('Breathing')

  // 3. Respiratory rate.
  if (inputs.respRate === null) return incomplete(reasonPath, 'respRate')
  if (inputs.respRate > 30) {
    return decided('RED', [...reasonPath, `RR ${inputs.respRate} > 30 → RED`])
  }
  reasonPath.push(`RR ${inputs.respRate} ≤ 30`)

  // 4. Perfusion.
  if (inputs.radialPulse === null) return incomplete(reasonPath, 'radialPulse')
  if (!inputs.radialPulse) {
    return decided('RED', [...reasonPath, 'No radial pulse → RED'])
  }
  reasonPath.push('Radial pulse present')

  if (inputs.capRefillSec === null) return incomplete(reasonPath, 'capRefillSec')
  if (inputs.capRefillSec > 2) {
    return decided('RED', [...reasonPath, `Cap refill ${inputs.capRefillSec}s > 2s → RED`])
  }
  reasonPath.push(`Cap refill ${inputs.capRefillSec}s ≤ 2s`)

  // 5. Mental status.
  if (inputs.followsCommands === null) return incomplete(reasonPath, 'followsCommands')
  if (!inputs.followsCommands) {
    return decided('RED', [...reasonPath, 'Does not follow commands → RED'])
  }
  reasonPath.push('Follows commands')

  // 6. No RED criteria met.
  return decided('YELLOW', [...reasonPath, 'All RED criteria absent → YELLOW'])
}
