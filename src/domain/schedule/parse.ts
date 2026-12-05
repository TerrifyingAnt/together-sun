import { formatMinutes, parseClock } from '../time'
import { isEndMarker, isMaybe, parseColumnLabel, dayIndexFromName, cellKey } from './labels'
import { DAY_HEADERS, type BusyInterval, type ParseResult, type ParseWarning, type ScheduleColumn } from './types'

const DEFAULT_LAST_MINUTES = 30

function trimGrid(rows: string[][]): string[][] {
  const copy = rows.map((row) => [...row])
  while (copy.length > 0 && copy[copy.length - 1]?.every((cell) => !cell.trim())) {
    copy.pop()
  }
  let width = 0
  for (const row of copy) width = Math.max(width, row.length)
  while (width > 1) {
    const empty = copy.every((row) => !(row[width - 1] ?? '').trim())
    if (!empty) break
    width -= 1
  }
  return copy.map((row) => {
    const next = row.slice(0, width).map((cell) => cell.trim())
    while (next.length < width) next.push('')
    return next
  })
}

export function intervalsFromColumn(
  times: string[],
  values: string[],
  warnings?: ParseWarning[],
): BusyInterval[] {
  const minutes = times.map((time) => parseClock(time))
  const result: BusyInterval[] = []
  let index = 0
  while (index < times.length) {
    const raw = (values[index] ?? '').trim()
    const start = minutes[index]
    if (!raw || start === null) {
      index += 1
      continue
    }
    if (isEndMarker(raw)) {
      warnings?.push({ code: 'orphan-end', time: times[index] ?? '', label: raw })
      index += 1
      continue
    }
    const status = isMaybe(raw) ? 'maybe' : 'busy'
    let endAt = -1
    for (let look = index + 1; look < times.length; look += 1) {
      const next = (values[look] ?? '').trim()
      if (!next) continue
      if (isEndMarker(next)) {
        endAt = look
        break
      }
      break
    }
    if (endAt >= 0) {
      const end = minutes[endAt]
      if (end !== null && end > start) {
        result.push({ startMin: start, endMin: end, status, label: raw })
      } else {
        warnings?.push({ code: 'inverted-block', time: times[index] ?? '', label: raw })
      }
      index = endAt + 1
      continue
    }
    const nextMin = index + 1 < times.length ? minutes[index + 1] : null
    const end = nextMin !== null && nextMin !== undefined ? nextMin : start + DEFAULT_LAST_MINUTES
    if (end > start) result.push({ startMin: start, endMin: end, status, label: raw })
    index += 1
  }
  return result
}

export function parseSchedule(values: string[][]): ParseResult {
  const warnings: ParseWarning[] = []
  const grid = trimGrid(values)
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0)
  const title = (grid[0]?.[0] ?? '').trim()
  const headerRow = grid[0] ?? []
  const labelRow = grid[1] ?? []

  const dayByCol: (number | null)[] = []
  const dayNameByCol: string[] = []
  let carriedName = ''
  let carriedIndex: number | null = null
  for (let col = 1; col < width; col += 1) {
    const raw = (headerRow[col] ?? '').trim()
    if (raw) {
      const known = dayIndexFromName(raw)
      if (known === null) {
        warnings.push({ code: 'unknown-day', col, value: raw })
        carriedName = raw
        carriedIndex = null
      } else {
        carriedName = DAY_HEADERS[known] ?? raw
        carriedIndex = known
      }
    }
    dayByCol[col] = carriedIndex
    dayNameByCol[col] = carriedName
  }

  const timeRows: { time: string; minutes: number; source: string[] }[] = []
  const seen = new Set<number>()
  for (let row = 2; row < grid.length; row += 1) {
    const source = grid[row] ?? []
    const rawTime = (source[0] ?? '').trim()
    if (!rawTime && source.every((cell) => !cell.trim())) continue
    const minutes = parseClock(rawTime)
    if (minutes === null) {
      if (source.some((cell) => cell.trim())) warnings.push({ code: 'bad-time', row, value: rawTime })
      continue
    }
    if (seen.has(minutes)) warnings.push({ code: 'duplicate-time', time: formatMinutes(minutes) })
    seen.add(minutes)
    timeRows.push({ time: formatMinutes(minutes), minutes, source })
  }

  const columns: ScheduleColumn[] = []
  const cells: Record<string, string> = {}
  for (let col = 1; col < width; col += 1) {
    const rawLabel = (labelRow[col] ?? '').trim()
    if (!rawLabel && !(dayNameByCol[col] ?? '')) continue
    const parsed = parseColumnLabel(rawLabel)
    const dayIndex = dayByCol[col]
    if (!parsed || dayIndex === null || dayIndex === undefined) {
      if (rawLabel || (headerRow[col] ?? '').trim()) {
        warnings.push({ code: 'bad-label', col, value: rawLabel || '—' })
      }
      continue
    }
    const columnIndex = columns.length
    const values = timeRows.map((row) => row.source[col] ?? '')
    timeRows.forEach((row, rowIndex) => {
      const value = (row.source[col] ?? '').trim()
      if (value) cells[cellKey(rowIndex, columnIndex)] = value
    })
    const intervals = intervalsFromColumn(
      timeRows.map((row) => row.time),
      values,
      warnings,
    )
    columns.push({
      index: columnIndex,
      rawLabel,
      label: parsed.label,
      week: parsed.week,
      owner: parsed.owner,
      dayIndex,
      dayName: dayNameByCol[col] || (DAY_HEADERS[dayIndex] ?? ''),
      intervals,
    })
  }

  if (columns.length % 4 !== 0) warnings.push({ code: 'not-four', count: columns.length })

  const dayHeaders = DAY_HEADERS.map((name, index) => {
    const found = columns.find((column) => column.dayIndex === index)
    return found?.dayName || name
  })

  return {
    title: title || 'Расписание',
    dayHeaders: [...dayHeaders],
    colLabels: columns.map((column) => column.label),
    columnDayIndexes: columns.map((column) => column.dayIndex),
    times: timeRows.map((row) => row.time),
    columns,
    cells,
    warnings,
    rowCount: timeRows.length,
    colCount: columns.length,
  }
}
