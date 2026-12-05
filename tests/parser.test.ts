import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { loginToEmail } from '../src/domain/authEmail'
import { parseColumnLabel } from '../src/domain/schedule/labels'
import { documentFromParse, gridFromDocument } from '../src/domain/schedule/grid'
import { parseSchedule } from '../src/domain/schedule/parse'
import { weekNumber } from '../src/domain/week'

function column(parsed: ReturnType<typeof parseSchedule>, day: string, label: string) {
  const found = parsed.columns.find((item) => item.dayName === day && item.label === label)
  if (!found) throw new Error(`нет колонки ${day} ${label}`)
  return found
}

describe('parseSchedule fixture', () => {
  const text = readFileSync(new URL('./fixtures/schedule.tsv', import.meta.url), 'utf8')
  const grid = text
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split(/\r?\n/)
    .map((line) => line.split('\t'))
  const parsed = parseSchedule(grid)

  it('сохраняет нерегулярные строки времени', () => {
    expect(parsed.times.slice(0, 5)).toEqual(['9:00', '9:30', '9:40', '10:00', '10:30'])
    expect(parsed.rowCount).toBe(18)
    expect(parsed.colCount).toBe(28)
  })

  it('читает блок до маркера «конец», имена и «вообще»', () => {
    const mine = column(parsed, 'Понедельник', 'I С')
    expect(mine.intervals).toEqual([
      { startMin: 9 * 60, endMin: 10 * 60 + 30, status: 'busy', label: 'пары' },
      { startMin: 11 * 60 + 30, endMin: 12 * 60, status: 'maybe', label: 'вообще можно' },
      { startMin: 12 * 60, endMin: 12 * 60 + 40, status: 'busy', label: 'Маша' },
      { startMin: 17 * 60, endMin: 18 * 60, status: 'busy', label: 'пары' },
    ])
  })

  it('занятая ячейка длится до следующей строки, последняя — 30 минут', () => {
    const partner = column(parsed, 'Понедельник', 'I А')
    expect(partner.intervals).toEqual([
      { startMin: 9 * 60 + 30, endMin: 9 * 60 + 40, status: 'busy', label: 'звонок' },
      { startMin: 14 * 60, endMin: 15 * 60 + 30, status: 'busy', label: 'занято' },
    ])
    const sunday = column(parsed, 'Воскресенье', 'II А')
    expect(sunday.intervals).toEqual([
      { startMin: 23 * 60, endMin: 23 * 60 + 30, status: 'busy', label: 'занято' },
    ])
  })

  it('пустой день не даёт интервалов, сирота «конец» не занимает время', () => {
    expect(column(parsed, 'Среда', 'I С').intervals).toEqual([])
    expect(column(parsed, 'Понедельник', 'II С').intervals).toEqual([])
    expect(parsed.warnings.some((warning) => warning.code === 'orphan-end')).toBe(true)
  })

  it('закрывает короткий блок и помечает «под вопросом» без учёта регистра', () => {
    expect(column(parsed, 'Вторник', 'I С').intervals).toEqual([
      { startMin: 9 * 60, endMin: 9 * 60 + 30, status: 'busy', label: 'Майя' },
    ])
    expect(column(parsed, 'Четверг', 'I С').intervals).toEqual([
      { startMin: 10 * 60, endMin: 10 * 60 + 30, status: 'maybe', label: 'Вообще свободен' },
    ])
  })

  it('обрезает пробелы в метке и переживает повторный экспорт', () => {
    expect(column(parsed, 'Пятница', 'I А').intervals[0]?.label).toBe('пары')
    const again = parseSchedule(gridFromDocument(documentFromParse(parsed)))
    expect(again.columns.map((item) => item.intervals)).toEqual(parsed.columns.map((item) => item.intervals))
    expect(again.times).toEqual(parsed.times)
  })
})

describe('метки колонок', () => {
  it('нормализует латиницу, регистр и пробелы', () => {
    expect(parseColumnLabel('i c')).toEqual({ week: 1, owner: 'С', label: 'I С' })
    expect(parseColumnLabel('II A')).toEqual({ week: 2, owner: 'А', label: 'II А' })
    expect(parseColumnLabel('  і   а ')).toEqual({ week: 1, owner: 'А', label: 'I А' })
    expect(parseColumnLabel('III Х')).toBeNull()
  })
})

describe('неделя I/II', () => {
  it('чередует недели от понедельника старта', () => {
    expect(weekNumber(new Date(2026, 0, 5), '2026-01-05')).toBe(1)
    expect(weekNumber(new Date(2026, 0, 11), '2026-01-05')).toBe(1)
    expect(weekNumber(new Date(2026, 0, 12), '2026-01-05')).toBe(2)
    expect(weekNumber(new Date(2026, 0, 19), '2026-01-05')).toBe(1)
    expect(weekNumber(new Date(2025, 11, 29), '2026-01-05')).toBe(2)
  })
})

describe('логин', () => {
  it('добавляет домен и уважает уже готовый email', () => {
    expect(loginToEmail('  s ', 'app.local')).toBe('s@app.local')
    expect(loginToEmail('a@mail.test', 'app.local')).toBe('a@mail.test')
  })
})
