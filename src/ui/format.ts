import { fill, ru } from '@/i18n/ru'
import type { ParseWarning } from '@/domain/schedule/types'
import type { SlotSuggestion } from '@/domain/slots/suggest'
import { formatSlotClock } from '@/domain/slots/suggest'
import { parseIsoDate } from '@/domain/time'

export function formatSlot(slot: SlotSuggestion): string {
  const date = parseIsoDate(slot.date)
  const day = ru.weekdays[slot.dayIndex] ?? ''
  const dateLabel = date ? `${date.getDate()} ${ru.months[date.getMonth()] ?? ''}` : slot.date
  return fill(ru.slots.when, { day, date: dateLabel, time: formatSlotClock(slot) })
}

export function warningText(warning: ParseWarning): string {
  switch (warning.code) {
    case 'bad-time':
      return fill(ru.warn.badTime, { row: warning.row + 1, value: warning.value || '—' })
    case 'bad-label':
      return fill(ru.warn.badLabel, { col: warning.col + 1, value: warning.value })
    case 'unknown-day':
      return fill(ru.warn.unknownDay, { col: warning.col + 1, value: warning.value })
    case 'orphan-end':
      return fill(ru.warn.orphanEnd, { time: warning.time, label: warning.label })
    case 'inverted-block':
      return fill(ru.warn.inverted, { time: warning.time, label: warning.label })
    case 'duplicate-time':
      return fill(ru.warn.duplicate, { time: warning.time })
    case 'not-four':
      return fill(ru.warn.notFour, { count: warning.count })
  }
}
