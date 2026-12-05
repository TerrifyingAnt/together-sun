import { create } from 'zustand'
import type { CellChange } from '@/domain/schedule/edit'
import { cellKey } from '@/domain/schedule/labels'
import type { ScheduleDocument } from '@/domain/schedule/types'
import { displayedDocument } from '@/data/scheduleFiles'
import type { ScheduleListenMeta } from '@/data/scheduleStorage'
import { ru } from '@/i18n/ru'
import { scheduleStorage } from '@/platform'

export interface CellSelection {
  col: number
  r0: number
  r1: number
}

interface ScheduleState {
  doc: ScheduleDocument | null
  overlay: Record<string, string | null>
  pending: boolean
  fromCache: boolean
  ready: boolean
  notice: string | null
  selection: CellSelection | null
  applyRemote: (doc: ScheduleDocument | null, meta: ScheduleListenMeta) => void
  edit: (changes: CellChange[]) => void
  setSelection: (selection: CellSelection | null) => void
  clearNotice: () => void
  reset: () => void
  view: () => ScheduleDocument | null
}

const empty = {
  doc: null,
  overlay: {},
  pending: false,
  fromCache: false,
  ready: false,
  notice: null as string | null,
  selection: null as CellSelection | null,
}

export const useSchedule = create<ScheduleState>((set, get) => ({
  ...empty,
  applyRemote: (doc, meta) => {
    const prev = get().doc
    const overlay = { ...get().overlay }
    const selection = get().selection
    let notice = get().notice
    if (prev && doc && selection) {
      for (let row = selection.r0; row <= selection.r1; row += 1) {
        const key = cellKey(row, selection.col)
        const before = prev.cells[key] ?? null
        const after = doc.cells[key] ?? null
        const expected = overlay[key] === undefined ? before : overlay[key]
        if (after !== before && after !== expected) notice = ru.schedule.partnerEdit
      }
    }
    if (doc) {
      for (const key of Object.keys(overlay)) {
        const server = doc.cells[key] ?? null
        if ((overlay[key] ?? null) === server) delete overlay[key]
      }
    }
    set({
      doc,
      overlay,
      pending: meta.pending || Object.keys(overlay).length > 0,
      fromCache: meta.fromCache,
      ready: true,
      notice,
    })
  },
  edit: (changes) => {
    if (changes.length === 0) return
    const overlay = { ...get().overlay }
    for (const change of changes) overlay[change.key] = change.value
    set({ overlay, pending: true })
    scheduleStorage().writeCells(changes)
  },
  setSelection: (selection) => set({ selection }),
  clearNotice: () => set({ notice: null }),
  reset: () => set({ ...empty }),
  view: () => {
    const doc = get().doc
    if (!doc) return null
    return displayedDocument(doc, get().overlay)
  },
}))
