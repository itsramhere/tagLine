import { describe, expect, it } from 'vitest'
import { acceptsAnswer, shortcutAnswer } from './answerKeys.ts'
import { QUESTIONS } from './questions.ts'

describe('shortcutAnswer', () => {
  it('answers a yes/no question with Y and N', () => {
    expect(shortcutAnswer(QUESTIONS.canWalk, 'y')).toBe(true)
    expect(shortcutAnswer(QUESTIONS.canWalk, 'N')).toBe(false)
  })

  it('ignores Y and N on the mental-status question', () => {
    expect(shortcutAnswer(QUESTIONS.avpu, 'n')).toBeNull()
    expect(shortcutAnswer(QUESTIONS.avpu, 'y')).toBeNull()
  })

  it('answers the mental-status question with A, V, P and U', () => {
    expect(shortcutAnswer(QUESTIONS.avpu, 'a')).toBe('A')
    expect(shortcutAnswer(QUESTIONS.avpu, 'V')).toBe('V')
    expect(shortcutAnswer(QUESTIONS.avpu, 'p')).toBe('P')
    expect(shortcutAnswer(QUESTIONS.avpu, 'u')).toBe('U')
  })

  it('gives a number question no letter shortcuts', () => {
    expect(shortcutAnswer(QUESTIONS.respRate, 'n')).toBeNull()
    expect(shortcutAnswer(QUESTIONS.respRate, 'y')).toBeNull()
    expect(shortcutAnswer(QUESTIONS.respRate, 'a')).toBeNull()
  })
})

describe('acceptsAnswer', () => {
  it('only takes a boolean for a yes/no question', () => {
    expect(acceptsAnswer(QUESTIONS.canWalk, true)).toBe(true)
    expect(acceptsAnswer(QUESTIONS.canWalk, 1)).toBe(false)
    expect(acceptsAnswer(QUESTIONS.canWalk, 'A')).toBe(false)
  })

  it('only takes a number for a number question', () => {
    expect(acceptsAnswer(QUESTIONS.respRate, 34)).toBe(true)
    expect(acceptsAnswer(QUESTIONS.respRate, false)).toBe(false)
    expect(acceptsAnswer(QUESTIONS.respRate, 'A')).toBe(false)
  })

  it('only takes A, V, P or U for the mental-status question', () => {
    expect(acceptsAnswer(QUESTIONS.avpu, 'P')).toBe(true)
    expect(acceptsAnswer(QUESTIONS.avpu, true)).toBe(false)
    expect(acceptsAnswer(QUESTIONS.avpu, 3)).toBe(false)
  })
})
