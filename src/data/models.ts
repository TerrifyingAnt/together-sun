import { normalizeOwner } from '@/domain/schedule/labels'
import { isValidWindow } from '@/domain/slots/suggest'
import type { OwnerId, ScheduleDocument, ScheduleMeta } from '@/domain/schedule/types'
import type { MatchStatus, SwipeValue } from '@/domain/match/logic'
import type { PlaceVisit } from '@/domain/places/visits'

export interface AppConfig {
  weekOneStartDate: string
  columnOwners: Record<string, OwnerId>
  displayNames: Record<string, string>
  dayWindow: { start: string; end: string }
  minMeetingMinutes: number
  placesFoundOn: string
}

export interface Place {
  id: string
  title: string
  description: string
  category: string
  address: string
  lat: number | null
  lng: number | null
  photoUrl: string
  priceLevel: number
  tags: string[]
  visits: PlaceVisit[]
  createdAt: number | null
}

export interface MatchDoc {
  placeId: string
  userIds: string[]
  createdAt: number | null
  status: MatchStatus
  plannedSlot?: { date: string; start: string; end: string }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function asMillis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis
    if (typeof fn === 'function') return fn.call(value) as number
  }
  return asNumber(value)
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function asVisits(value: unknown): PlaceVisit[] {
  if (!Array.isArray(value)) return []
  const visits: PlaceVisit[] = []
  for (const item of value) {
    const data = asRecord(item)
    const date = asString(data.date)
    const start = asString(data.start)
    const end = asString(data.end)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) continue
    visits.push({ date, start, end })
  }
  return visits
}

export function mapConfig(raw: unknown): AppConfig {
  const data = asRecord(raw)
  const ownersRaw = asRecord(data.columnOwners)
  const namesRaw = asRecord(data.displayNames)
  const windowRaw = asRecord(data.dayWindow)
  const columnOwners: Record<string, OwnerId> = {}
  for (const [uid, letter] of Object.entries(ownersRaw)) {
    const owner = normalizeOwner(asString(letter))
    if (owner) columnOwners[uid] = owner
  }
  const displayNames: Record<string, string> = {}
  for (const [uid, name] of Object.entries(namesRaw)) {
    if (typeof name === 'string' && name.trim()) displayNames[uid] = name.trim()
  }
  const start = asString(windowRaw.start, '09:00')
  const end = asString(windowRaw.end, '23:00')
  const minutes = asNumber(data.minMeetingMinutes)
  return {
    weekOneStartDate: asString(data.weekOneStartDate),
    columnOwners,
    displayNames,
    dayWindow: isValidWindow(start, end) ? { start, end } : { start: '09:00', end: '23:00' },
    minMeetingMinutes: minutes && minutes > 0 ? minutes : 90,
    placesFoundOn: asString(data.placesFoundOn),
  }
}

export function mapPlace(id: string, raw: unknown): Place {
  const data = asRecord(raw)
  return {
    id,
    title: asString(data.title, 'Без названия'),
    description: asString(data.description),
    category: asString(data.category),
    address: asString(data.address),
    lat: asNumber(data.lat),
    lng: asNumber(data.lng),
    photoUrl: asString(data.photoUrl),
    priceLevel: asNumber(data.priceLevel) ?? 0,
    tags: asStringList(data.tags),
    visits: asVisits(data.visits),
    createdAt: asMillis(data.createdAt),
  }
}

export function mapMatch(id: string, raw: unknown): MatchDoc {
  const data = asRecord(raw)
  const statusRaw = asString(data.status, 'proposed')
  const status: MatchStatus =
    statusRaw === 'planned' || statusRaw === 'visited' || statusRaw === 'declined' || statusRaw === 'proposed'
      ? statusRaw
      : 'proposed'
  const slotRaw = asRecord(data.plannedSlot)
  const plannedSlot =
    asString(slotRaw.date) && asString(slotRaw.start) && asString(slotRaw.end)
      ? { date: asString(slotRaw.date), start: asString(slotRaw.start), end: asString(slotRaw.end) }
      : undefined
  return {
    placeId: asString(data.placeId, id),
    userIds: asStringList(data.userIds),
    createdAt: asMillis(data.createdAt),
    status,
    ...(plannedSlot ? { plannedSlot } : {}),
  }
}

export function mapSchedule(raw: unknown): ScheduleDocument | null {
  const data = asRecord(raw)
  const metaRaw = asRecord(data.meta)
  const cellsRaw = asRecord(data.cells)
  const times = asStringList(metaRaw.times)
  if (times.length === 0) return null
  const cells: Record<string, string> = {}
  for (const [key, value] of Object.entries(cellsRaw)) {
    if (typeof value === 'string' && value.trim()) cells[key] = value
  }
  const dayHeaders = asStringList(metaRaw.dayHeaders)
  const colLabels = asStringList(metaRaw.colLabels)
  const columnDayIndexes = Array.isArray(metaRaw.columnDayIndexes)
    ? metaRaw.columnDayIndexes.filter((item): item is number => typeof item === 'number')
    : colLabels.map((_, index) => Math.floor(index / 4))
  const meta: ScheduleMeta = {
    title: asString(metaRaw.title, 'Расписание'),
    dayHeaders: dayHeaders.length === 7 ? dayHeaders : ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
    colLabels,
    columnDayIndexes,
    times,
    updatedAt: asMillis(metaRaw.updatedAt),
    updatedBy: asString(metaRaw.updatedBy),
  }
  return { meta, cells }
}

export function isSwipeValue(value: unknown): value is SwipeValue {
  return value === 'like' || value === 'dislike'
}

export function partnerOf(config: AppConfig, uid: string): string | null {
  return Object.keys(config.columnOwners).find((id) => id !== uid) ?? null
}

export function myOwner(config: AppConfig | null, uid: string): OwnerId | null {
  return config?.columnOwners[uid] ?? null
}
