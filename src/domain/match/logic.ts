export type SwipeValue = 'like' | 'dislike'

export interface SwipeSnapshot {
  value: SwipeValue
}

export function shouldCreateMatch(
  mine: SwipeSnapshot | null,
  partner: SwipeSnapshot | null,
): boolean {
  return mine?.value === 'like' && partner?.value === 'like'
}

export type MatchStatus = 'proposed' | 'planned' | 'visited' | 'declined'

/** Что сделать с уже существующим матчем, когда оба лайка на месте. */
export function statusAfterBothLikes(current: MatchStatus): MatchStatus {
  if (current === 'declined') return 'proposed'
  return current
}
