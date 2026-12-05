import { describe, expect, it } from 'vitest'
import { weekNumber, weekOneStartForToday } from '../src/domain/week'

describe('сдвиг текущей недели', () => {
  const sunday = new Date(2026, 11, 6)
  const monday = new Date(2026, 10, 30)

  it('ставит сегодня на неделю I от понедельника этой недели', () => {
    const start = weekOneStartForToday(sunday, 1)
    expect(start).toBe('2026-11-30')
    expect(weekNumber(sunday, start)).toBe(1)
    expect(weekNumber(monday, start)).toBe(1)
  })

  it('ставит сегодня на неделю II и оставляет чередование', () => {
    const start = weekOneStartForToday(sunday, 2)
    expect(start).toBe('2026-11-23')
    expect(weekNumber(sunday, start)).toBe(2)
    expect(weekNumber(new Date(2026, 11, 7), start)).toBe(1)
  })
})
