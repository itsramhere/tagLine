import { NO_SKIPS, TAG_UP, type NotAssessed } from './notAssessed.ts'
import type { Category, TriageInputs, TriageResult } from './types.ts'

/**
 * JumpSTART triage for children (age < 8).
 *
 * Source: JumpSTART Pediatric Multiple Casualty Incident Triage, Lou Romig MD,
 * 2002 (revised 2012). Published flowchart, in order:
 *
 *  1. Can walk                                        → GREEN
 *  2. Apneic → open airway
 *       breathing resumes                             → RED
 *       still apneic → palpable pulse?
 *           no pulse                                  → BLACK
 *           pulse present → 5 rescue breaths
 *               breathing resumes                     → RED
 *               still apneic                          → BLACK
 *  3. Respiratory rate outside 15–45                  → RED
 *  4. No palpable pulse, or cap refill > 2 s          → RED
 *  5. AVPU "P" (inappropriate) or "U" (unresponsive)  → RED
 *  6. Otherwise                                       → YELLOW
 *
 * Note the deliberate difference from START: a child who is apneic but has a
 * pulse gets rescue breaths before being written off, and the respiratory-rate
 * window is 15–45 rather than "> 30".
 */

function decided(category: Category, reasonPath: string[]): TriageResult {
  return { category, reasonPath, missingInputs: [] }
}

function incomplete(reasonPath: string[], missing: keyof TriageInputs): TriageResult {
  return { category: null, reasonPath, missingInputs: [missing] }
}

export function triageJumpStart(
  inputs: TriageInputs,
  notAssessed: NotAssessed = NO_SKIPS,
): TriageResult {
  const reasonPath: string[] = []
  const skipped = (key: keyof TriageInputs) => notAssessed.has(key)

  // 1. Walking wounded.
  if (inputs.canWalk === null) return incomplete(reasonPath, 'canWalk')
  if (inputs.canWalk) return decided('GREEN', ['Can walk → GREEN'])
  reasonPath.push('Not walking')

  // 2. Breathing, airway, pulse, rescue breaths.
  if (inputs.breathing === null) return incomplete(reasonPath, 'breathing')
  if (!inputs.breathing) {
    reasonPath.push('Apneic')

    if (inputs.breathingAfterAirway === null) {
      return incomplete(reasonPath, 'breathingAfterAirway')
    }
    if (inputs.breathingAfterAirway) {
      return decided('RED', [...reasonPath, 'Breathes after airway opened → RED'])
    }
    reasonPath.push('Still apneic after airway opened')

    if (inputs.pulse === null) return incomplete(reasonPath, 'pulse')
    if (!inputs.pulse) {
      return decided('BLACK', [...reasonPath, 'No palpable pulse → BLACK'])
    }
    reasonPath.push('Palpable pulse')

    if (inputs.breathingAfterRescueBreaths === null) {
      return incomplete(reasonPath, 'breathingAfterRescueBreaths')
    }
    if (!inputs.breathingAfterRescueBreaths) {
      return decided('BLACK', [...reasonPath, 'Still apneic after 5 rescue breaths → BLACK'])
    }
    return decided('RED', [...reasonPath, 'Breathes after 5 rescue breaths → RED'])
  }
  reasonPath.push('Breathing')

  // 3. Respiratory rate window.
  if (skipped('respRate')) {
    return decided('RED', [...reasonPath, `Rate not counted → RED (${TAG_UP})`])
  }
  if (inputs.respRate === null) return incomplete(reasonPath, 'respRate')
  if (inputs.respRate < 15 || inputs.respRate > 45) {
    return decided('RED', [...reasonPath, `RR ${inputs.respRate} outside 15–45 → RED`])
  }
  reasonPath.push(`RR ${inputs.respRate} within 15–45`)

  // 4. Circulation.
  if (skipped('pulse') && skipped('capRefillSec')) {
    return decided('RED', [...reasonPath, `Perfusion not assessed → RED (${TAG_UP})`])
  }
  if (skipped('pulse')) {
    reasonPath.push('Pulse not checked')
  } else {
    if (inputs.pulse === null) return incomplete(reasonPath, 'pulse')
    if (!inputs.pulse) {
      return decided('RED', [...reasonPath, 'No palpable pulse → RED'])
    }
    reasonPath.push('Palpable pulse')
  }

  if (skipped('capRefillSec')) {
    reasonPath.push('Cap refill not checked')
  } else {
    if (inputs.capRefillSec === null) return incomplete(reasonPath, 'capRefillSec')
    if (inputs.capRefillSec > 2) {
      return decided('RED', [...reasonPath, `Cap refill ${inputs.capRefillSec}s > 2s → RED`])
    }
    reasonPath.push(`Cap refill ${inputs.capRefillSec}s ≤ 2s`)
  }

  // 5. Mental status.
  if (skipped('avpu')) {
    return decided('RED', [...reasonPath, `Mental status not assessed → RED (${TAG_UP})`])
  }
  if (inputs.avpu === null) return incomplete(reasonPath, 'avpu')
  if (inputs.avpu === 'P' || inputs.avpu === 'U') {
    return decided('RED', [...reasonPath, `AVPU ${inputs.avpu} → RED`])
  }
  reasonPath.push(`AVPU ${inputs.avpu}`)

  // 6. No RED criteria met.
  return decided('YELLOW', [...reasonPath, 'All RED criteria absent → YELLOW'])
}
