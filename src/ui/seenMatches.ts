const key = (uid: string) => `vdvoem-seen-matches:${uid}`

export function readSeenMatches(uid: string): string[] {
  if (!uid || typeof localStorage === 'undefined') return []
  try {
    const raw = JSON.parse(localStorage.getItem(key(uid)) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function rememberMatches(uid: string, ids: string[]) {
  if (!uid || ids.length === 0) return
  const next = [...new Set([...readSeenMatches(uid), ...ids])]
  localStorage.setItem(key(uid), JSON.stringify(next))
}

export function unseenCount(ids: string[], seen: string[]): number {
  const known = new Set(seen)
  return ids.filter((id) => !known.has(id)).length
}
