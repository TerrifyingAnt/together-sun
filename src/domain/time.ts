export function parseClock(value: string): number | null {
  const trimmed = value.trim()
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?$/)
  if (!match) return null
  let hours = Number(match[1])
  const minutes = Number(match[2])
  const ampm = match[4]?.toLowerCase()
  if (minutes > 59 || hours > 23) return null
  if (ampm) {
    if (hours > 12) return null
    if (ampm === 'pm' && hours < 12) hours += 12
    if (ampm === 'am' && hours === 12) hours = 0
  }
  return hours * 60 + minutes
}

export function formatMinutes(total: number): string {
  const normalized = ((total % (24 * 60)) + 24 * 60) % (24 * 60)
  const hours = Math.floor(normalized / 60)
  const minutes = normalized % 60
  return `${hours}:${String(minutes).padStart(2, '0')}`
}

export function formatClockLabel(value: string): string {
  const minutes = parseClock(value)
  return minutes === null ? value.trim() : formatMinutes(minutes)
}

/** Excel serial time (fraction of a day) or a Date produced by SheetJS. */
export function coerceTimeCell(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatMinutes(value.getHours() * 60 + value.getMinutes())
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const fraction = ((value % 1) + 1) % 1
    const minutes = Math.round(fraction * 24 * 60)
    return formatMinutes(minutes)
  }
  if (typeof value === 'string') {
    const parsed = parseClock(value)
    if (parsed !== null) return formatMinutes(parsed)
    return value.trim()
  }
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

export function coerceGrid(rows: unknown[][]): string[][] {
  return rows.map((row) => (row ?? []).map((cell) => coerceTimeCell(cell)))
}

export function isoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseIsoDate(iso: string): Date | null {
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + days)
  return next
}

export function dayIndexMonday(date: Date): number {
  return (date.getDay() + 6) % 7
}
