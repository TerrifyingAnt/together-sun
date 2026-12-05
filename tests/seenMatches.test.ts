import { describe, expect, it } from 'vitest'
import { unseenCount } from '../src/ui/seenMatches'

describe('бейдж совпадений', () => {
  it('считает только ещё не открытые', () => {
    expect(unseenCount(['home-chill', 'pioner'], ['home-chill'])).toBe(1)
    expect(unseenCount(['home-chill'], ['home-chill'])).toBe(0)
  })
})
