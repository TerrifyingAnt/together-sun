import { cellKey, isEndMarker, visualStatus } from './labels'
import type { ScheduleDocument } from './types'

export interface CellChange {
  key: string
  value: string | null
}

export function editsForTap(row: number, col: number, current: string, label: string): CellChange[] {
  if (visualStatus(current) === 'free') return [{ key: cellKey(row, col), value: label || 'занято' }]
  return [{ key: cellKey(row, col), value: null }]
}

export function editsForRange(
  doc: ScheduleDocument,
  col: number,
  from: number,
  to: number,
  mode: 'busy' | 'free' | 'block',
  label: string,
  autoEndMarker: boolean,
): { changes: CellChange[]; notice: 'no-next' | 'next-busy' | null } {
  const start = Math.min(from, to)
  const end = Math.max(from, to)
  const text = label.trim() || 'занято'
  const changes: CellChange[] = []
  const nextKey = cellKey(end + 1, col)
  const nextValue = doc.cells[nextKey] ?? ''
  const hasNext = end + 1 < doc.meta.times.length

  if (mode === 'free') {
    for (let row = start; row <= end; row += 1) changes.push({ key: cellKey(row, col), value: null })
    if (hasNext && isEndMarker(nextValue)) changes.push({ key: nextKey, value: null })
    return { changes, notice: null }
  }

  if (mode === 'block') {
    for (let row = start; row <= end; row += 1) {
      changes.push({ key: cellKey(row, col), value: row === start ? text : null })
    }
    if (!hasNext) return { changes, notice: 'no-next' }
    changes.push({ key: nextKey, value: `${text} конец` })
    return { changes, notice: null }
  }

  for (let row = start; row <= end; row += 1) changes.push({ key: cellKey(row, col), value: text })
  if (!autoEndMarker) return { changes, notice: null }
  if (!hasNext) return { changes, notice: 'no-next' }
  if (nextValue.trim() && !isEndMarker(nextValue)) return { changes, notice: 'next-busy' }
  changes.push({ key: nextKey, value: `${text} конец` })
  return { changes, notice: null }
}
