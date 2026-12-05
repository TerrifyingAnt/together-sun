import { describe, expect, it } from 'vitest'
import { complement, intersectRanges } from '../src/domain/schedule/intervals'
import { documentFromParse } from '../src/domain/schedule/grid'
import { parseSchedule } from '../src/domain/schedule/parse'
import { suggestSlots } from '../src/domain/slots/suggest'
import type { ScheduleDocument } from '../src/domain/schedule/types'

function docFrom(rows: string[][]): ScheduleDocument {
  return documentFromParse(parseSchedule(rows))
}

describe('пересечения свободных окон', () => {
  const window = { start: '9:00', end: '23:00' }

  it('пересекает дополнения занятых интервалов', () => {
    const shared = intersectRanges(
      complement([{ start: 9 * 60, end: 12 * 60 }], 9 * 60, 23 * 60),
      complement([{ start: 11 * 60, end: 13 * 60 }], 9 * 60, 23 * 60),
    )
    expect(shared).toEqual([{ start: 13 * 60, end: 23 * 60 }])
  })

  it('учитывает границу «конец», нерегулярный шаг и пустой день', () => {
    const schedule = docFrom([
      ['Таблица', 'Понедельник', '', '', ''],
      ['', 'I С', 'I А', 'II С', 'II А'],
      ['9:00', 'пары', '', '', ''],
      ['9:30', '', 'звонок', '', ''],
      ['9:40', '', '', '', ''],
      ['10:30', 'пары конец', '', '', ''],
      ['12:00', '', '', '', ''],
    ])
    const monday = suggestSlots({
      schedule,
      weekOneStartDate: '2026-01-05',
      dayWindow: window,
      minMeetingMinutes: 90,
      treatMaybeAsFree: false,
      from: new Date(2026, 0, 5, 8, 0),
      days: 1,
    })
    expect(monday.map((slot) => [slot.startMin, slot.endMin])).toEqual([[10 * 60 + 30, 23 * 60]])

    const emptyTuesday = suggestSlots({
      schedule,
      weekOneStartDate: '2026-01-05',
      dayWindow: window,
      minMeetingMinutes: 90,
      treatMaybeAsFree: false,
      from: new Date(2026, 0, 6, 8, 0),
      days: 1,
    })
    expect(emptyTuesday).toEqual([
      { date: '2026-01-06', dayIndex: 1, week: 1, startMin: 9 * 60, endMin: 23 * 60 },
    ])
  })

  it('считает «под вопросом» занятым, пока настройка не включена', () => {
    const schedule = docFrom([
      ['Таблица', 'Понедельник', '', '', ''],
      ['', 'I С', 'I А', 'II С', 'II А'],
      ['9:00', 'вообще может', '', '', ''],
      ['12:00', '', '', '', ''],
    ])
    const base = {
      schedule,
      weekOneStartDate: '2026-01-05',
      dayWindow: window,
      minMeetingMinutes: 60,
      from: new Date(2026, 0, 5, 8, 0),
      days: 1,
    }
    const blocked = suggestSlots({ ...base, treatMaybeAsFree: false })
    const open = suggestSlots({ ...base, treatMaybeAsFree: true })
    expect(blocked[0]?.startMin).toBe(12 * 60)
    expect(open[0]?.startMin).toBe(9 * 60)
  })

  it('берёт неделю II на второй семидневке', () => {
    const schedule = docFrom([
      ['Таблица', 'Понедельник', '', '', ''],
      ['', 'I С', 'I А', 'II С', 'II А'],
      ['9:00', 'пары', 'пары', '', ''],
      ['18:00', 'пары конец', 'пары конец', '', ''],
    ])
    const weekTwo = suggestSlots({
      schedule,
      weekOneStartDate: '2026-01-05',
      dayWindow: window,
      minMeetingMinutes: 90,
      treatMaybeAsFree: false,
      from: new Date(2026, 0, 12, 8, 0),
      days: 1,
    })
    expect(weekTwo[0]).toMatchObject({ date: '2026-01-12', week: 2, startMin: 9 * 60 })
    const weekOne = suggestSlots({
      schedule,
      weekOneStartDate: '2026-01-05',
      dayWindow: window,
      minMeetingMinutes: 90,
      treatMaybeAsFree: false,
      from: new Date(2026, 0, 5, 8, 0),
      days: 1,
    })
    expect(weekOne[0]?.startMin).toBe(18 * 60)
  })
})
