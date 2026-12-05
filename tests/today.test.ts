import { describe, expect, it } from 'vitest'
import { documentFromParse } from '../src/domain/schedule/grid'
import { parseSchedule } from '../src/domain/schedule/parse'
import { ownerDay } from '../src/domain/schedule/today'

describe('день сегодня', () => {
  const schedule = documentFromParse(
    parseSchedule([
      ['Таблица', 'Понедельник', '', '', ''],
      ['', 'I С', 'I А', 'II С', 'II А'],
      ['9:00', 'пары', '', '', ''],
      ['9:30', '', 'звонок', '', ''],
      ['9:40', '', '', '', ''],
      ['10:30', 'пары конец', '', '', ''],
      ['16:00', 'вообще кино', '', '', ''],
      ['18:00', '', '', '', ''],
    ]),
  )

  it('собирает занятые интервалы понедельника недели I', () => {
    const sergey = ownerDay(schedule, 0, 1, 'С', 9 * 60, 23 * 60)
    expect(sergey.occupied).toEqual([
      { startMin: 9 * 60, endMin: 10 * 60 + 30, kind: 'busy', label: 'пары' },
      { startMin: 16 * 60, endMin: 18 * 60, kind: 'maybe', label: 'вообще кино' },
    ])
    const anya = ownerDay(schedule, 0, 1, 'А', 9 * 60, 23 * 60)
    expect(anya.occupied).toEqual([
      { startMin: 9 * 60 + 30, endMin: 9 * 60 + 40, kind: 'busy', label: 'звонок' },
    ])
  })

  it('рисует свободные промежутки между занятиями', () => {
    const sergey = ownerDay(schedule, 0, 1, 'С', 9 * 60, 23 * 60)
    expect(sergey.segments.map((item) => [item.kind, item.startMin, item.endMin])).toEqual([
      ['busy', 9 * 60, 10 * 60 + 30],
      ['free', 10 * 60 + 30, 16 * 60],
      ['maybe', 16 * 60, 18 * 60],
      ['free', 18 * 60, 23 * 60],
    ])
  })

  it('склеивает подряд идущие слоты с одним тэгом до конца последнего', () => {
    const repeated = documentFromParse(
      parseSchedule([
        ['Таблица', 'Понедельник'],
        ['', 'I С'],
        ['9:00', 'пары'],
        ['10:00', 'пары'],
        ['11:00', 'пары'],
        ['12:00', ''],
        ['14:00', 'пары'],
        ['15:00', 'конец'],
      ]),
    )
    const day = ownerDay(repeated, 0, 1, 'С', 9 * 60, 23 * 60)
    expect(day.occupied).toEqual([
      { startMin: 9 * 60, endMin: 12 * 60, kind: 'busy', label: 'пары' },
      { startMin: 14 * 60, endMin: 15 * 60, kind: 'busy', label: 'пары' },
    ])
  })

  it('пустой день остаётся свободным на всё окно', () => {
    const tuesday = ownerDay(schedule, 1, 1, 'С', 9 * 60, 23 * 60)
    expect(tuesday.occupied).toEqual([])
    expect(tuesday.segments).toEqual([{ startMin: 9 * 60, endMin: 23 * 60, kind: 'free', label: '' }])
  })
})
