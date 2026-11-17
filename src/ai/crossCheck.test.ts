import { describe, expect, it } from 'vitest'
import { CATEGORY_ORDER, type Category } from '../triage/types.ts'
import { crossCheck, describeDisagreement } from './crossCheck.ts'

describe('crossCheck', () => {
  it('does not flag agreement', () => {
    expect(
      crossCheck({ rulesCategory: 'RED', aiCategory: 'RED', flagOnDisagreement: true }),
    ).toEqual({ needsReview: false, disagreement: false, reason: null })
  })

  it('treats an AI abstention as agreement, not a disagreement', () => {
    expect(
      crossCheck({ rulesCategory: 'YELLOW', aiCategory: null, flagOnDisagreement: true }),
    ).toEqual({ needsReview: false, disagreement: false, reason: null })
  })

  it('flags a disagreement when the kill switch is on', () => {
    const result = crossCheck({
      rulesCategory: 'GREEN',
      aiCategory: 'RED',
      flagOnDisagreement: true,
    })
    expect(result.needsReview).toBe(true)
    expect(result.disagreement).toBe(true)
    expect(result.reason).toBe('AI read RED, rules decided GREEN — AI was more cautious')
  })

  it('records the disagreement but skips the queue when the kill switch is off', () => {
    const result = crossCheck({
      rulesCategory: 'GREEN',
      aiCategory: 'RED',
      flagOnDisagreement: false,
    })
    expect(result.needsReview).toBe(false)
    expect(result.disagreement).toBe(true)
    expect(result.reason).not.toBeNull()
  })

  it('flags every ordered pair of distinct categories', () => {
    for (const rulesCategory of CATEGORY_ORDER) {
      for (const aiCategory of CATEGORY_ORDER) {
        const result = crossCheck({ rulesCategory, aiCategory, flagOnDisagreement: true })
        expect(result.disagreement).toBe(aiCategory !== rulesCategory)
        expect(result.needsReview).toBe(aiCategory !== rulesCategory)
      }
    }
  })

  it('calls the AI more cautious when it would treat someone the rules wrote off', () => {
    const result = crossCheck({
      rulesCategory: 'BLACK',
      aiCategory: 'GREEN',
      flagOnDisagreement: true,
    })
    expect(result.reason).toBe('AI read GREEN, rules decided BLACK — AI was more cautious')
  })
})

describe('describeDisagreement', () => {
  const cases: [Category, Category, string][] = [
    ['GREEN', 'RED', 'AI was more cautious'],
    ['RED', 'GREEN', 'AI was less cautious'],
    ['YELLOW', 'BLACK', 'AI was less cautious'],
    ['BLACK', 'YELLOW', 'AI was more cautious'],
  ]

  it.each(cases)('describes %s vs %s as "%s"', (rulesCategory, aiCategory, direction) => {
    expect(describeDisagreement(rulesCategory, aiCategory)).toBe(
      `AI read ${aiCategory}, rules decided ${rulesCategory} — ${direction}`,
    )
  })
})
