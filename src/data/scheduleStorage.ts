import {
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import type { CellChange } from '@/domain/schedule/edit'
import { estimateBytes } from '@/domain/schedule/grid'
import { MAX_SCHEDULE_BYTES, type ScheduleDocument } from '@/domain/schedule/types'
import { ru } from '@/i18n/ru'
import { notifier } from '@/platform/notifier'
import { firestore } from './firebase'
import { mapSchedule } from './models'

export class ScheduleTooLargeError extends Error {
  constructor() {
    super('schedule-too-large')
  }
}

export interface ScheduleListenMeta {
  pending: boolean
  fromCache: boolean
}

export interface ScheduleStorage {
  subscribe(onChange: (doc: ScheduleDocument | null, meta: ScheduleListenMeta) => void): Unsubscribe
  writeCells(changes: CellChange[]): void
  flush(): Promise<void>
  replaceAll(schedule: ScheduleDocument, options: { backup: boolean }): Promise<void>
  restoreBackup(): Promise<void>
  hasBackup(): Promise<boolean>
}

const DEBOUNCE_MS = 400

export function createScheduleStorage(uid: () => string): ScheduleStorage {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending = new Map<string, string | null>()
  let chain: Promise<void> = Promise.resolve()

  const mainRef = () => doc(firestore(), 'schedule', 'main')
  const backupRef = () => doc(firestore(), 'schedule', 'backup')

  async function flushNow(): Promise<void> {
    if (timer) clearTimeout(timer)
    timer = null
    const batch = pending
    if (batch.size === 0) return
    pending = new Map()
    const payload: Record<string, unknown> = {
      'meta.updatedAt': serverTimestamp(),
      'meta.updatedBy': uid(),
    }
    for (const [key, value] of batch) {
      payload[`cells.${key}`] = value === null || value === '' ? deleteField() : value
    }
    await updateDoc(mainRef(), payload)
  }

  function enqueueFlush(): void {
    chain = chain.then(() => flushNow()).catch(() => {
      notifier.toast(navigator.onLine ? ru.errors.generic : ru.queued)
    })
  }

  return {
    subscribe(onChange) {
      return onSnapshot(
        mainRef(),
        { includeMetadataChanges: true },
        (snap) => {
          onChange(snap.exists() ? mapSchedule(snap.data()) : null, {
            pending: snap.metadata.hasPendingWrites || pending.size > 0,
            fromCache: snap.metadata.fromCache,
          })
        },
      )
    },
    writeCells(changes) {
      for (const change of changes) pending.set(change.key, change.value)
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => enqueueFlush(), DEBOUNCE_MS)
    },
    async flush() {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      enqueueFlush()
      await chain
    },
    async replaceAll(schedule, options) {
      await this.flush()
      if (options.backup) {
        const current = await getDoc(mainRef())
        if (current.exists()) await setDoc(backupRef(), current.data())
      }
      const payload = {
        meta: {
          title: schedule.meta.title,
          dayHeaders: schedule.meta.dayHeaders,
          colLabels: schedule.meta.colLabels,
          columnDayIndexes: schedule.meta.columnDayIndexes,
          times: schedule.meta.times,
          updatedAt: serverTimestamp(),
          updatedBy: uid(),
        },
        cells: schedule.cells,
      }
      if (estimateBytes({ ...payload, meta: { ...payload.meta, updatedAt: Date.now() } }) > MAX_SCHEDULE_BYTES) {
        throw new ScheduleTooLargeError()
      }
      await setDoc(mainRef(), payload)
    },
    async restoreBackup() {
      const backup = await getDoc(backupRef())
      if (!backup.exists()) throw new Error('no-backup')
      const data = backup.data()
      const meta = (data.meta ?? {}) as Record<string, unknown>
      await setDoc(mainRef(), {
        ...data,
        meta: { ...meta, updatedAt: serverTimestamp(), updatedBy: uid() },
      })
    },
    async hasBackup() {
      const backup = await getDoc(backupRef())
      return backup.exists()
    },
  }
}
