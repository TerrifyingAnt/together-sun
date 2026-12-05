import { describe, expect, it } from 'vitest'
import { nextVisit, upcomingVisits } from '../src/domain/places/visits'

describe('когда можно пойти', () => {
  const from = new Date(2026, 11, 6, 2, 24)

  it('домашний чилл в воскресенье недели II держит три окна', () => {
    const visits = upcomingVisits('home-chill', '2026-01-05', from, 1)
    expect(visits).toEqual([
      { date: '2026-12-06', start: '09:00', end: '12:00' },
      { date: '2026-12-06', start: '13:00', end: '15:00' },
      { date: '2026-12-06', start: '16:00', end: '23:00' },
    ])
  })

  it('Третьяковка в понедельник закрыта и режет окно до 21:00', () => {
    const visits = upcomingVisits('novaya-tretyakovka', '2026-01-05', from, 2)
    expect(visits.map((visit) => visit.date)).not.toContain('2026-12-07')
    expect(visits.slice(0, 3)).toEqual([
      { date: '2026-12-06', start: '10:00', end: '12:00' },
      { date: '2026-12-06', start: '13:00', end: '15:00' },
      { date: '2026-12-06', start: '16:00', end: '21:00' },
    ])
  })

  it('кино берёт только окно длиннее сеанса', () => {
    const visits = upcomingVisits('pioner', '2026-01-05', from, 1)
    expect(visits).toEqual([{ date: '2026-12-06', start: '16:00', end: '23:00' }])
  })

  it('ближайший визит пропускает уже прошедшее время', () => {
    const next = nextVisit(
      [
        { date: '2026-12-06', start: '09:00', end: '12:00' },
        { date: '2026-12-06', start: '13:00', end: '21:00' },
      ],
      new Date(2026, 11, 6, 12, 30),
    )
    expect(next).toEqual({ date: '2026-12-06', start: '13:00', end: '21:00' })
  })
})
