import { columnIntervals, findColumn } from './grid'
import type { OwnerId, ScheduleDocument, WeekId } from './types'

export interface DaySegment {
  startMin: number
  endMin: number
  kind: 'busy' | 'maybe' | 'free'
  label: string
}

export interface OwnerDay {
  owner: OwnerId
  spanStart: number
  spanEnd: number
  occupied: DaySegment[]
  segments: DaySegment[]
}

const OWNERS: OwnerId[] = ['С', 'А']

export function ownersOfDay(): readonly OwnerId[] {
  return OWNERS
}

export function ownerDay(
  doc: ScheduleDocument,
  dayIndex: number,
  week: WeekId,
  owner: OwnerId,
  windowStart: number,
  windowEnd: number,
): OwnerDay {
  const column = findColumn(doc, dayIndex, week, owner)
  const intervals = column ? columnIntervals(doc, column.index) : []
  const occupied = mergeSameLabel(
    intervals
      .filter((item) => item.endMin > item.startMin)
      .map((item) => ({
        startMin: item.startMin,
        endMin: item.endMin,
        kind: item.status,
        label: item.label,
      })),
  )

  let spanStart = windowStart
  let spanEnd = windowEnd
  for (const item of occupied) {
    spanStart = Math.min(spanStart, item.startMin)
    spanEnd = Math.max(spanEnd, item.endMin)
  }
  if (spanEnd <= spanStart) {
    spanStart = windowStart
    spanEnd = windowStart + 60
  }

  return { owner, spanStart, spanEnd, occupied, segments: paint(spanStart, spanEnd, occupied) }
}

function mergeSameLabel(items: DaySegment[]): DaySegment[] {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin)
  const merged: DaySegment[] = []
  for (const item of sorted) {
    const last = merged[merged.length - 1]
    const same =
      last &&
      last.kind === item.kind &&
      last.label.trim() === item.label.trim() &&
      item.startMin <= last.endMin
    if (same && last) last.endMin = Math.max(last.endMin, item.endMin)
    else merged.push({ ...item })
  }
  return merged
}

function paint(start: number, end: number, occupied: DaySegment[]): DaySegment[] {
  const points = new Set<number>([start, end])
  for (const item of occupied) {
    if (item.endMin <= start || item.startMin >= end) continue
    points.add(Math.max(item.startMin, start))
    points.add(Math.min(item.endMin, end))
  }
  const marks = [...points].sort((a, b) => a - b)
  const segments: DaySegment[] = []
  for (let index = 0; index < marks.length - 1; index += 1) {
    const from = marks[index]!
    const to = marks[index + 1]!
    if (to <= from) continue
    const mid = from + (to - from) / 2
    const covering = occupied.filter((item) => item.startMin <= mid && item.endMin > mid)
    const chosen = covering.find((item) => item.kind === 'busy') ?? covering.find((item) => item.kind === 'maybe')
    const kind = chosen?.kind ?? 'free'
    const label = chosen?.label ?? ''
    const last = segments[segments.length - 1]
    if (last && last.kind === kind && last.label === label && last.endMin === from) last.endMin = to
    else segments.push({ startMin: from, endMin: to, kind, label })
  }
  return segments
}
