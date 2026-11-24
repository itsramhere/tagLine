import { describe, expect, it } from 'vitest'
import { medicShortId } from './medicShortId.ts'

describe('medicShortId', () => {
  it('reads the prefix of the tag number', () => {
    expect(medicShortId({ tagNumber: 'M2-007', medicId: 'local-abcdef12' })).toBe('M2')
  })

  it('falls back to the uid tail when the tag has no prefix', () => {
    expect(medicShortId({ tagNumber: '007', medicId: 'local-abcdef12' })).toBe('abcdef12'.slice(-6))
  })
})
