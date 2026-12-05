import { parseClock } from '../time'
import { cellKey, parseColumnLabel } from './labels'
import { intervalsFromColumn } from './parse'
import type { BusyInterval, OwnerId, ScheduleColumn, ScheduleDocument, WeekId } from './types'

export interface ColumnRef {
  index: number
  label: string
  week: WeekId
  owner: OwnerId
  dayIndex: number
}

export function columnsOf(doc: ScheduleDocument): ColumnRef[] {
  return doc.meta.colLabels.flatMap((label, index) => {
    const parsed = parseColumnLabel(label)
    if (!parsed) return []
    const dayIndex = doc.meta.columnDayIndexes[index] ?? Math.floor(index / 4)
    return [{ index, label: parsed.label, week: parsed.week, owner: parsed.owner, dayIndex }]
  })
}

export function columnValues(doc: ScheduleDocument, col: number): string[] {
  return doc.meta.times.map((_, row) => doc.cells[cellKey(row, col)] ?? '')
}

export function columnIntervals(doc: ScheduleDocument, col: number): BusyInterval[] {
  return intervalsFromColumn(doc.meta.times, columnValues(doc, col))
}

export function documentFromParse(parsed: {
  title: string
  dayHeaders: string[]
  colLabels: string[]
  columnDayIndexes: number[]
  times: string[]
  cells: Record<string, string>
}): ScheduleDocument {
  return {
    meta: {
      title: parsed.title,
      dayHeaders: parsed.dayHeaders,
      colLabels: parsed.colLabels,
      columnDayIndexes: parsed.columnDayIndexes,
      times: parsed.times,
      updatedAt: null,
      updatedBy: '',
    },
    cells: parsed.cells,
  }
}

export function gridFromDocument(doc: ScheduleDocument): string[][] {
  const columns = columnsOf(doc)
  const width = columns.length + 1
  const header = Array.from({ length: width }, () => '')
  header[0] = doc.meta.title
  let lastDay = -1
  for (const column of columns) {
    if (column.dayIndex !== lastDay) {
      header[column.index + 1] = doc.meta.dayHeaders[column.dayIndex] ?? ''
      lastDay = column.dayIndex
    }
  }
  const labels = Array.from({ length: width }, () => '')
  for (const column of columns) labels[column.index + 1] = column.label
  const body = doc.meta.times.map((time, row) => {
    const line = Array.from({ length: width }, () => '')
    line[0] = time
    for (const column of columns) line[column.index + 1] = doc.cells[cellKey(row, column.index)] ?? ''
    return line
  })
  return [header, labels, ...body]
}

export function findColumn(
  doc: ScheduleDocument,
  dayIndex: number,
  week: WeekId,
  owner: OwnerId,
): ColumnRef | null {
  return (
    columnsOf(doc).find(
      (column) => column.dayIndex === dayIndex && column.week === week && column.owner === owner,
    ) ?? null
  )
}

export function estimateBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length
}

export function timeMinutes(doc: ScheduleDocument): (number | null)[] {
  return doc.meta.times.map((time) => parseClock(time))
}

export function withCells(
  doc: ScheduleDocument,
  changes: { key: string; value: string | null }[],
): ScheduleDocument {
  const cells = { ...doc.cells }
  for (const change of changes) {
    if (change.value === null || !change.value.trim()) delete cells[change.key]
    else cells[change.key] = change.value.trim()
  }
  return { ...doc, cells }
}

export type { ScheduleColumn }
