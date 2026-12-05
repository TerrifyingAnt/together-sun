export interface Range {
  start: number
  end: number
}

export function mergeRanges(ranges: Range[]): Range[] {
  const sorted = ranges
    .filter((range) => range.end > range.start)
    .sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: Range[] = []
  for (const range of sorted) {
    const last = merged[merged.length - 1]
    if (!last || range.start > last.end) merged.push({ ...range })
    else last.end = Math.max(last.end, range.end)
  }
  return merged
}

export function complement(busy: Range[], windowStart: number, windowEnd: number): Range[] {
  if (windowEnd <= windowStart) return []
  const clipped = mergeRanges(
    busy.map((range) => ({
      start: Math.max(range.start, windowStart),
      end: Math.min(range.end, windowEnd),
    })),
  )
  const free: Range[] = []
  let cursor = windowStart
  for (const block of clipped) {
    if (block.start > cursor) free.push({ start: cursor, end: block.start })
    cursor = Math.max(cursor, block.end)
  }
  if (cursor < windowEnd) free.push({ start: cursor, end: windowEnd })
  return free
}

export function intersectRanges(left: Range[], right: Range[]): Range[] {
  const a = mergeRanges(left)
  const b = mergeRanges(right)
  const out: Range[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    const start = Math.max(a[i]!.start, b[j]!.start)
    const end = Math.min(a[i]!.end, b[j]!.end)
    if (end > start) out.push({ start, end })
    if (a[i]!.end < b[j]!.end) i += 1
    else j += 1
  }
  return out
}
