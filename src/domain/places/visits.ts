import { addDays, dayIndexMonday, formatMinutes, isoDate, parseClock } from '../time'
import { weekNumber } from '../week'

export interface PlaceVisit {
  date: string
  start: string
  end: string
}

interface Window {
  start: number
  end: number
}

interface Hours {
  /** 0 = понедельник. Пустой список — открыто каждый день. */
  closedDays: number[]
  open: number
  close: number
  minMinutes: number
}

/** Общие свободные окна из «жееесть расписание чилла», оба человека свободны не меньше 90 минут. */
const SHARED: Record<1 | 2, Window[][]> = {
  1: [
    [{ start: 12 * 60 + 30, end: 16 * 60 }, { start: 21 * 60, end: 23 * 60 }],
    [{ start: 20 * 60 + 30, end: 23 * 60 }],
    [{ start: 16 * 60, end: 18 * 60 }],
    [{ start: 9 * 60, end: 16 * 60 }, { start: 19 * 60 + 30, end: 23 * 60 }],
    [{ start: 17 * 60, end: 23 * 60 }],
    [{ start: 9 * 60, end: 14 * 60 + 20 }, { start: 19 * 60 + 40, end: 23 * 60 }],
    [{ start: 9 * 60, end: 12 * 60 }, { start: 13 * 60, end: 23 * 60 }],
  ],
  2: [
    [{ start: 12 * 60 + 30, end: 16 * 60 }, { start: 21 * 60, end: 23 * 60 }],
    [{ start: 20 * 60 + 30, end: 23 * 60 }],
    [{ start: 16 * 60, end: 18 * 60 + 30 }, { start: 21 * 60, end: 23 * 60 }],
    [{ start: 9 * 60, end: 16 * 60 }, { start: 19 * 60 + 30, end: 23 * 60 }],
    [{ start: 12 * 60 + 30, end: 17 * 60 }, { start: 20 * 60 + 30, end: 23 * 60 }],
    [{ start: 9 * 60, end: 14 * 60 + 20 }, { start: 19 * 60 + 40, end: 23 * 60 }],
    [{ start: 9 * 60, end: 12 * 60 }, { start: 13 * 60, end: 15 * 60 }, { start: 16 * 60, end: 23 * 60 }],
  ],
}

const ALWAYS: Hours = { closedDays: [], open: 9 * 60, close: 23 * 60, minMinutes: 90 }
const MUSEUM_10: Hours = { closedDays: [0], open: 10 * 60, close: 21 * 60, minMinutes: 90 }
const MUSEUM_11: Hours = { closedDays: [0], open: 11 * 60, close: 21 * 60, minMinutes: 90 }
const CAFE: Hours = { closedDays: [], open: 11 * 60, close: 23 * 60, minMinutes: 90 }
const CINEMA: Hours = { closedDays: [], open: 10 * 60, close: 23 * 60, minMinutes: 150 }

const HOURS: Record<string, Hours> = {
  'home-chill': ALWAYS,
  'gorky-park': ALWAYS,
  muzeon: ALWAYS,
  'novaya-tretyakovka': MUSEUM_10,
  'museum-moscow': MUSEUM_11,
  kaffebrad: CAFE,
  pioner: CINEMA,
}

function clock(minutes: number): string {
  return formatMinutes(minutes).padStart(5, '0')
}

export function upcomingVisits(placeId: string, weekOneStartDate: string, from: Date, days = 14): PlaceVisit[] {
  const hours = HOURS[placeId]
  if (!hours || !weekNumber(from, weekOneStartDate)) return []
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const nowMin = from.getHours() * 60 + from.getMinutes()
  const visits: PlaceVisit[] = []
  for (let offset = 0; offset < days; offset += 1) {
    const date = addDays(start, offset)
    const week = weekNumber(date, weekOneStartDate)
    if (!week) continue
    const day = dayIndexMonday(date)
    if (hours.closedDays.includes(day)) continue
    for (const window of SHARED[week][day] ?? []) {
      const fromMin = Math.max(window.start, hours.open)
      const toMin = Math.min(window.end, hours.close)
      if (toMin - fromMin < hours.minMinutes) continue
      if (offset === 0 && toMin <= nowMin) continue
      const startMin = offset === 0 ? Math.max(fromMin, nowMin) : fromMin
      if (toMin - startMin < hours.minMinutes) continue
      visits.push({ date: isoDate(date), start: clock(startMin), end: clock(toMin) })
    }
  }
  return visits
}

export function nextVisit(visits: PlaceVisit[], now: Date): PlaceVisit | null {
  const today = isoDate(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  return (
    visits.find((visit) => {
      if (visit.date > today) return true
      if (visit.date < today) return false
      const end = parseClock(visit.end)
      return end !== null && end > nowMin
    }) ?? null
  )
}
