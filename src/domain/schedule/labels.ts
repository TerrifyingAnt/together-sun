import type { OwnerId, WeekId } from './types'

const DAY_NAMES: { index: number; names: string[] }[] = [
  { index: 0, names: ['понедельник', 'пн'] },
  { index: 1, names: ['вторник', 'вт'] },
  { index: 2, names: ['среда', 'ср'] },
  { index: 3, names: ['четверг', 'чт'] },
  { index: 4, names: ['пятница', 'пт'] },
  { index: 5, names: ['суббота', 'сб'] },
  { index: 6, names: ['воскресенье', 'вс'] },
]

function fold(value: string): string {
  return value.trim().toLowerCase().replaceAll('ё', 'е')
}

export function dayIndexFromName(value: string): number | null {
  const name = fold(value)
  if (!name) return null
  for (const day of DAY_NAMES) {
    if (day.names.includes(name)) return day.index
  }
  return null
}

export function normalizeOwner(value: string): OwnerId | null {
  const folded = value.trim().toUpperCase().replace(/A/g, 'А').replace(/C/g, 'С')
  if (folded === 'А' || folded === 'С') return folded
  return null
}

export interface ParsedLabel {
  week: WeekId
  owner: OwnerId
  label: string
}

export function parseColumnLabel(raw: string): ParsedLabel | null {
  let text = raw.normalize('NFKC').trim().replace(/[іІ]/g, 'I')
  text = text.toUpperCase()
  text = text.replace(/C/g, 'С').replace(/A/g, 'А')
  text = text.replace(/\s+/g, ' ')
  const match = text.match(/^(II|I)\s*([СА])$/)
  if (!match) return null
  const week: WeekId = match[1] === 'II' ? 2 : 1
  const owner = match[2] as OwnerId
  return { week, owner, label: `${match[1]} ${owner}` }
}

export function isEndMarker(value: string): boolean {
  return /(?:^|[\s,.;:–—-])конец(?:$|[\s,.;:–—-])/i.test(value.trim())
}

export function isMaybe(value: string): boolean {
  const text = value.trim()
  if (!text || isEndMarker(text)) return false
  return /^вообще(?:\s|$)/i.test(text)
}

export type CellVisual = 'free' | 'busy' | 'maybe' | 'end'

export function visualStatus(value: string | undefined): CellVisual {
  const text = value?.trim() ?? ''
  if (!text) return 'free'
  if (isEndMarker(text)) return 'end'
  if (isMaybe(text)) return 'maybe'
  return 'busy'
}

export function cellKey(row: number, col: number): string {
  return `r${row}c${col}`
}

export function parseCellKey(key: string): { row: number; col: number } | null {
  const match = key.match(/^r(\d+)c(\d+)$/)
  if (!match) return null
  return { row: Number(match[1]), col: Number(match[2]) }
}
