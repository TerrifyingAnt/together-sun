import { useEffect, useRef, useState } from 'react'
import { editsForRange, editsForTap } from '@/domain/schedule/edit'
import { visualStatus } from '@/domain/schedule/labels'
import type { ColumnRef } from '@/domain/schedule/grid'
import type { ScheduleDocument } from '@/domain/schedule/types'
import { ru } from '@/i18n/ru'
import { notifier } from '@/platform'
import type { CellSelection } from '../scheduleStore'

const tone = {
  free: 'bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100',
  busy: 'bg-rose-200 text-rose-950 dark:bg-rose-950 dark:text-rose-100',
  maybe: 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-50',
  end: 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-200',
} as const

interface Props {
  doc: ScheduleDocument
  columns: ColumnRef[]
  names: Record<string, string>
  mine: string | null
  canEdit: (column: ColumnRef) => boolean
  label: string
  autoEndMarker: boolean
  todayIndex: number | null
  selection: CellSelection | null
  onSelection: (selection: CellSelection | null) => void
  onEdit: (changes: ReturnType<typeof editsForTap>) => void
}

export function ScheduleGrid(props: Props) {
  const { doc, columns, onEdit, onSelection } = props
  const [focus, setFocus] = useState({ row: 0, col: columns[0]?.index ?? 0 })
  const [rangeMode, setRangeMode] = useState(false)
  const drag = useRef<{ row: number; col: number; moved: boolean } | null>(null)

  useEffect(() => {
    if (!props.selection) setRangeMode(false)
  }, [props.selection])

  const days = groupDays(columns, doc.meta.dayHeaders)

  function valueAt(row: number, col: number): string {
    return doc.cells[`r${row}c${col}`] ?? ''
  }

  function tap(row: number, col: number) {
    const column = columns.find((item) => item.index === col)
    if (!column || !props.canEdit(column)) {
      notifier.toast(props.mine ? ru.schedule.readOnly : ru.schedule.needOwner)
      return
    }
    onEdit(editsForTap(row, col, valueAt(row, col), props.label))
    setRangeMode(false)
    onSelection(null)
  }

  function apply(mode: 'busy' | 'free' | 'block') {
    if (!props.selection) return
    const result = editsForRange(
      doc,
      props.selection.col,
      props.selection.r0,
      props.selection.r1,
      mode,
      props.label,
      props.autoEndMarker,
    )
    onEdit(result.changes)
    if (result.notice === 'no-next') notifier.toast(ru.schedule.noNext)
    if (result.notice === 'next-busy') notifier.toast(ru.schedule.nextBusy)
    setRangeMode(false)
    onSelection(null)
  }

  function onPointerDown(event: React.PointerEvent, row: number, col: number) {
    const column = columns.find((item) => item.index === col)
    if (!column || !props.canEdit(column)) return
    event.preventDefault()
    drag.current = { row, col, moved: false }
    onSelection({ col, r0: row, r1: row })
    setFocus({ row, col })
    const move = (ev: PointerEvent) => {
      const current = drag.current
      if (!current) return
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-cell]')
      if (!(target instanceof HTMLElement)) return
      const nextRow = Number(target.dataset.row)
      const nextCol = Number(target.dataset.col)
      if (nextCol !== current.col || Number.isNaN(nextRow)) return
      if (nextRow !== current.row) current.moved = true
      onSelection({
        col: current.col,
        r0: Math.min(current.row, nextRow),
        r1: Math.max(current.row, nextRow),
      })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      const current = drag.current
      drag.current = null
      if (!current) return
      if (current.moved) setRangeMode(true)
      else tap(current.row, current.col)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const rowCount = doc.meta.times.length
    const colIndexes = columns.map((column) => column.index)
    const colPos = Math.max(0, colIndexes.indexOf(focus.col))
    let row = focus.row
    let pos = colPos
    if (event.key === 'ArrowDown') row = Math.min(rowCount - 1, row + 1)
    else if (event.key === 'ArrowUp') row = Math.max(0, row - 1)
    else if (event.key === 'ArrowRight') pos = Math.min(colIndexes.length - 1, pos + 1)
    else if (event.key === 'ArrowLeft') pos = Math.max(0, pos - 1)
    else if (event.key === 'Enter') {
      tap(focus.row, focus.col)
      return
    } else if (event.key === 'Escape') {
      setRangeMode(false)
      onSelection(null)
      return
    } else return
    event.preventDefault()
    const col = colIndexes[pos] ?? focus.col
    setFocus({ row, col })
    if (event.shiftKey) {
      const anchor = props.selection && props.selection.col === col ? props.selection.r0 : focus.row
      onSelection({ col, r0: Math.min(anchor, row), r1: Math.max(anchor, row) })
      setRangeMode(true)
    }
    document.querySelector<HTMLElement>(`[data-cell][data-row="${row}"][data-col="${col}"]`)?.focus()
  }

  return (
    <div>
      <div
        className="max-h-[70vh] overflow-auto rounded-3xl border border-line bg-card"
        onKeyDown={onKeyDown}
      >
        <table className="border-separate border-spacing-0 text-xs">
          <thead className="sticky top-0 z-20 bg-card" style={{ touchAction: 'pan-x' }}>
            <tr>
              <th className="sticky left-0 z-30 bg-card px-2 py-2" style={{ touchAction: 'pan-y' }} />
              {days.map((day) => (
                <th key={day.name} colSpan={day.columns.length} className="border-b border-l border-line px-2 py-2 text-left">
                  {day.name}
                  {props.todayIndex === day.index ? ' ·' : ''}
                </th>
              ))}
            </tr>
            <tr>
              <th className="sticky left-0 z-30 bg-card" />
              {columns.map((column) => (
                <th key={column.index} className="border-b border-l border-line px-2 py-2 font-semibold">
                  {column.owner}
                  <span className="mt-0.5 block font-normal text-muted">{props.names[column.owner] ?? ''}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {doc.meta.times.map((time, row) => (
              <tr key={time}>
                <th
                  className="sticky left-0 z-10 whitespace-nowrap bg-card px-2 py-2 text-left font-semibold"
                  style={{ touchAction: 'pan-y' }}
                >
                  {time}
                </th>
                {columns.map((column) => {
                  const value = valueAt(row, column.index)
                  const status = visualStatus(value)
                  const selected =
                    props.selection &&
                    props.selection.col === column.index &&
                    row >= props.selection.r0 &&
                    row <= props.selection.r1
                  return (
                    <td key={column.index} className="border-b border-l border-line p-0">
                      <button
                        type="button"
                        data-cell
                        data-row={row}
                        data-col={column.index}
                        aria-label={`${doc.meta.dayHeaders[column.dayIndex] ?? ''} ${column.label} ${time} ${value || ru.free}`}
                        aria-readonly={!props.canEdit(column)}
                        onPointerDown={(event) => onPointerDown(event, row, column.index)}
                        style={{ touchAction: 'none' }}
                        className={`block h-12 w-24 truncate px-1 text-left ${tone[status]} ${selected ? 'outline outline-2 outline-offset-[-2px] outline-ink' : ''} ${props.todayIndex === column.dayIndex ? 'ring-1 ring-inset ring-sun/50' : ''}`}
                      >
                        {status === 'end' ? ru.end : value}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rangeMode && props.selection ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded-full bg-rose-600 px-4 py-2 text-sm text-white" onClick={() => apply('busy')}>
            {ru.schedule.rangeBusy}
          </button>
          <button type="button" className="rounded-full bg-emerald-700 px-4 py-2 text-sm text-white" onClick={() => apply('free')}>
            {ru.schedule.rangeFree}
          </button>
          <button type="button" className="rounded-full bg-ink px-4 py-2 text-sm text-paper" onClick={() => apply('block')}>
            {ru.schedule.rangeBlock}
          </button>
        </div>
      ) : null}
    </div>
  )
}

function groupDays(columns: ColumnRef[], headers: string[]) {
  const groups: { index: number; name: string; columns: ColumnRef[] }[] = []
  for (const column of columns) {
    const last = groups[groups.length - 1]
    if (!last || last.index !== column.dayIndex) {
      groups.push({ index: column.dayIndex, name: headers[column.dayIndex] ?? column.label, columns: [column] })
    } else last.columns.push(column)
  }
  return groups
}
