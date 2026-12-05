import { describe, expect, it } from 'vitest'
import { shouldCreateMatch, statusAfterBothLikes } from '../src/domain/match/logic'

describe('совпадение', () => {
  it('создаётся только когда лайк поставили оба', () => {
    expect(shouldCreateMatch({ value: 'like' }, { value: 'like' })).toBe(true)
    expect(shouldCreateMatch({ value: 'like' }, { value: 'dislike' })).toBe(false)
    expect(shouldCreateMatch({ value: 'like' }, null)).toBe(false)
    expect(shouldCreateMatch(null, { value: 'like' })).toBe(false)
    expect(shouldCreateMatch({ value: 'dislike' }, { value: 'dislike' })).toBe(false)
  })

  it('возвращает отклонённый матч в предложенные, не трогая визит и план', () => {
    expect(statusAfterBothLikes('declined')).toBe('proposed')
    expect(statusAfterBothLikes('proposed')).toBe('proposed')
    expect(statusAfterBothLikes('planned')).toBe('planned')
    expect(statusAfterBothLikes('visited')).toBe('visited')
  })
})
