import { useMemo } from 'react'
import { suggestSlots } from '@/domain/slots/suggest'
import { ownerDay, ownersOfDay, type DaySegment } from '@/domain/schedule/today'
import type { ScheduleDocument } from '@/domain/schedule/types'
import { dayIndexMonday, formatMinutes, isoDate, parseClock } from '@/domain/time'
import { weekNumber } from '@/domain/week'
import { fill, ru } from '@/i18n/ru'
import type { AppConfig } from '@/data/models'

function clock(total: number): string {
  return formatMinutes(total).padStart(5, '0')
}

function place(min: number, spanStart: number, spanEnd: number): number {
  const span = spanEnd - spanStart
  if (span <= 0) return 0
  return Math.min(100, Math.max(0, ((min - spanStart) / span) * 100))
}

function Track({
  segments,
  spanStart,
  spanEnd,
  nowMin,
}: {
  segments: DaySegment[]
  spanStart: number
  spanEnd: number
  nowMin: number | null
}) {
  const now =
    nowMin !== null && nowMin >= spanStart && nowMin <= spanEnd ? place(nowMin, spanStart, spanEnd) : null
  return (
    <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-line/80">
      {segments
        .filter((segment) => segment.kind !== 'free')
        .map((segment) => (
          <span
            key={`${segment.kind}-${segment.startMin}-${segment.endMin}`}
            className={`absolute inset-y-0 ${segment.kind === 'maybe' ? 'bg-sun/70' : 'bg-ink'}`}
            style={{
              left: `${place(segment.startMin, spanStart, spanEnd)}%`,
              width: `${place(segment.endMin, spanStart, spanEnd) - place(segment.startMin, spanStart, spanEnd)}%`,
            }}
          />
        ))}
      {now !== null ? (
        <span className="absolute inset-y-0 w-0.5 bg-sun" style={{ left: `${now}%` }} aria-hidden />
      ) : null}
    </div>
  )
}

export function TodayCard({
  doc,
  config,
  names,
  treatMaybeAsFree,
  now,
}: {
  doc: ScheduleDocument
  config: AppConfig
  names: Record<string, string>
  treatMaybeAsFree: boolean
  now: Date
}) {
  const dayIndex = dayIndexMonday(now)
  const week = weekNumber(now, config.weekOneStartDate)
  const windowStart = parseClock(config.dayWindow.start) ?? 9 * 60
  const windowEnd = parseClock(config.dayWindow.end) ?? 23 * 60
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const days = useMemo(() => {
    if (!week) return []
    return ownersOfDay().map((owner) => ownerDay(doc, dayIndex, week, owner, windowStart, windowEnd))
  }, [doc, dayIndex, week, windowStart, windowEnd])
  const together = useMemo(() => {
    if (!week) return []
    return suggestSlots({
      schedule: doc,
      weekOneStartDate: config.weekOneStartDate,
      dayWindow: config.dayWindow,
      minMeetingMinutes: config.minMeetingMinutes,
      treatMaybeAsFree,
      from: now,
      days: 1,
    }).filter((slot) => slot.date === isoDate(now))
  }, [doc, config, treatMaybeAsFree, now, week])

  const dateLine = `${ru.schedule.weekdays[dayIndex]}, ${now.getDate()} ${ru.schedule.months[now.getMonth()]}`

  return (
    <section className="mb-6 rounded-[2rem] bg-card p-5 shadow-card" aria-labelledby="today-title">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sun">{ru.schedule.todayTitle}</p>
          <h2 id="today-title" className="font-display text-3xl leading-none">
            {dateLine}
          </h2>
        </div>
        {week ? (
          <p className="text-sm text-muted">
            {fill(ru.schedule.todayWeek, { week: week === 1 ? 'I' : 'II' })}
          </p>
        ) : null}
      </div>
      {!week ? <p className="mt-3 text-sm text-muted">{ru.schedule.todayNoWeek}</p> : null}
      {week ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {days.map((day) => (
            <article key={day.owner} className="rounded-3xl bg-paper p-4 ring-1 ring-line">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl leading-none">{names[day.owner] || day.owner}</h3>
                <p className="text-xs text-muted">
                  {clock(day.spanStart)}–{clock(day.spanEnd)}
                </p>
              </div>
              <Track segments={day.segments} spanStart={day.spanStart} spanEnd={day.spanEnd} nowMin={nowMin} />
              {day.occupied.length === 0 ? (
                <p className="mt-3 text-sm">{ru.schedule.todayFree}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {day.occupied.map((item) => (
                    <li key={`${item.startMin}-${item.endMin}-${item.label}`} className="flex items-start gap-3">
                      <span className="w-[7.5rem] shrink-0 font-semibold tabular-nums">
                        {clock(item.startMin)}–{clock(item.endMin)}
                      </span>
                      <span className="min-w-0">
                        <span className="block">{item.label}</span>
                        <span className="text-xs text-muted">
                          {item.kind === 'maybe' ? ru.maybe : ru.busy}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      ) : null}
      {week ? (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{ru.schedule.todayTogether}</p>
          {together.length === 0 ? (
            <p className="mt-1 text-sm">{ru.schedule.todayTogetherNone}</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {together.map((slot) => (
                <li key={`${slot.startMin}-${slot.endMin}`} className="rounded-full bg-sun/15 px-3 py-1 text-sm font-semibold">
                  {clock(slot.startMin)}–{clock(slot.endMin)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  )
}
