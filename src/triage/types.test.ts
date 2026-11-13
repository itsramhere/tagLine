import { describe, expect, it } from 'vitest'
import { CATEGORY_LABEL, CATEGORY_ORDER, EMPTY_INPUTS } from './types.ts'

describe('triage types', () => {
  it('orders categories most urgent first', () => {
    expect(CATEGORY_ORDER).toEqual(['RED', 'YELLOW', 'GREEN', 'BLACK'])
  })

  it('labels every category', () => {
    for (const category of CATEGORY_ORDER) {
      expect(CATEGORY_LABEL[category]).toBeTruthy()
    }
  })

  it('starts every input as unknown', () => {
    expect(Object.values(EMPTY_INPUTS).every((value) => value === null)).toBe(true)
  })
})
