import { complement, intersectRanges, type Range } from '../schedule/intervals'
import { findColumn, columnIntervals } from '../schedule/grid'
import type { OwnerId, ScheduleDocument } from '../schedule/types'
import { addDays, dayIndexMonday, formatMinutes, isoDate, parseClock, parseIsoDate } from '../time'
import { weekNumber } from '../week'

export interface SlotSuggestion {
  date: string
  dayIndex: number
  week: 1 | 2
  startMin: number
  endMin: number
}

export interface SuggestInput {
  schedule: ScheduleDocument
  weekOneStartDate: string
  dayWindow: { start: string; end: string }
  minMeetingMinutes: number
  treatMaybeAsFree: boolean
  from: Date
  days?: number
  owners?: [OwnerId, OwnerId]
}

export function suggestSlots(input: SuggestInput): SlotSuggestion[] {
  const windowStart = parseClock(input.dayWindow.start)
  const windowEnd = parseClock(input.dayWindow.end)
  if (windowStart === null || windowEnd === null || windowEnd <= windowStart) return []
  const horizon = input.days ?? 28
  const owners = input.owners ?? (['С', 'А'] as [OwnerId, OwnerId])
  const start = new Date(input.from.getFullYear(), input.from.getMonth(), input.from.getDate())
  const nowMinutes = input.from.getHours() * 60 + input.from.getMinutes()
  const slots: SlotSuggestion[] = []

  for (let offset = 0; offset < horizon; offset += 1) {
    const date = addDays(start, offset)
    const week = weekNumber(date, input.weekOneStartDate)
    if (!week) continue
    const dayIndex = dayIndexMonday(date)
    const free = owners.map((owner) =>
      freeRanges(input.schedule, dayIndex, week, owner, windowStart, windowEnd, input.treatMaybeAsFree),
    )
    let shared = intersectRanges(free[0] ?? [], free[1] ?? [])
    if (offset === 0) {
      shared = shared
        .map((range) => ({ start: Math.max(range.start, nowMinutes), end: range.end }))
        .filter((range) => range.end - range.start >= input.minMeetingMinutes)
    }
    for (const range of shared) {
      if (range.end - range.start < input.minMeetingMinutes) continue
      slots.push({
        date: isoDate(date),
        dayIndex,
        week,
        startMin: range.start,
        endMin: range.end,
      })
    }
  }
  return slots
}

function freeRanges(
  doc: ScheduleDocument,
  dayIndex: number,
  week: 1 | 2,
  owner: OwnerId,
  windowStart: number,
  windowEnd: number,
  treatMaybeAsFree: boolean,
): Range[] {
  const column = findColumn(doc, dayIndex, week, owner)
  if (!column) return complement([], windowStart, windowEnd)
  const busy = columnIntervals(doc, column.index)
    .filter((interval) => (treatMaybeAsFree ? interval.status === 'busy' : true))
    .map((interval) => ({ start: interval.startMin, end: interval.endMin }))
  return complement(busy, windowStart, windowEnd)
}

export function slotKey(slot: SlotSuggestion): string {
  return `${slot.date}|${slot.startMin}|${slot.endMin}`
}

export function formatSlotClock(slot: SlotSuggestion): string {
  return `${formatMinutes(slot.startMin)}–${formatMinutes(slot.endMin)}`
}

export function isValidWindow(start: string, end: string): boolean {
  const a = parseClock(start)
  const b = parseClock(end)
  return a !== null && b !== null && b > a
}

export function isIsoMonday(iso: string): boolean {
  const date = parseIsoDate(iso)
  return !!date && date.getDay() === 1
}
