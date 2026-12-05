import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { displayedDocument } from '@/data/scheduleFiles'
import { fetchPlace } from '@/data/places'
import { myOwner, partnerOf } from '@/data/models'
import { setMatchStatus } from '@/data/social'
import { formatMinutes } from '@/domain/time'
import { suggestSlots } from '@/domain/slots/suggest'
import { ru } from '@/i18n/ru'
import { linkOpener, mapsUrl } from '@/platform'
import { formatSlot } from '../format'
import { useMatchFeed } from '../matchStore'
import { usePrefs } from '../prefsStore'
import { Button, Screen } from '../primitives'
import { useSchedule } from '../scheduleStore'
import { useSession } from '../sessionStore'

const statusLabel = {
  proposed: ru.matches.proposed,
  planned: ru.matches.planned,
  visited: ru.matches.visited,
  declined: ru.matches.declined,
} as const

export function MatchesScreen() {
  const items = useMatchFeed((state) => state.items)
  const places = useQuery({
    queryKey: ['match-places', items.map((item) => item.placeId).join('|')],
    enabled: items.length > 0,
    queryFn: async () => {
      const entries = await Promise.all(items.map(async (item) => [item.placeId, await fetchPlace(item.placeId)] as const))
      return Object.fromEntries(entries)
    },
  })
  return (
    <Screen>
      <h1 className="font-display text-3xl">{ru.matches.title}</h1>
      {items.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-card p-6 shadow-card">
          <h2 className="font-display text-2xl">{ru.matches.empty}</h2>
          <p className="mt-2 text-sm text-muted">{ru.matches.emptyHint}</p>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {items
            .slice()
            .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
            .map((item) => {
              const place = places.data?.[item.placeId]
              return (
                <li key={item.placeId}>
                  <Link to={`/matches/${item.placeId}`} className="block rounded-3xl bg-card p-4 shadow-card">
                    <div className="flex items-center gap-3">
                      {place?.photoUrl ? (
                        <img src={place.photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <h2 className="font-display text-xl">{place?.title ?? ru.matches.removed}</h2>
                          <span className="text-xs font-semibold text-muted">{statusLabel[item.status]}</span>
                        </div>
                        {item.plannedSlot ? (
                          <p className="mt-1 text-sm text-muted">
                            {item.plannedSlot.date} {item.plannedSlot.start}–{item.plannedSlot.end}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })}
        </ul>
      )}
    </Screen>
  )
}

export function MatchDetailScreen() {
  const { placeId = '' } = useParams()
  const user = useSession((state) => state.user)
  const config = useSession((state) => state.config)
  const match = useMatchFeed((state) => state.items.find((item) => item.placeId === placeId))
  const treatMaybeAsFree = usePrefs((state) => state.treatMaybeAsFree)
  const place = useQuery({ queryKey: ['place', placeId], queryFn: () => fetchPlace(placeId), enabled: Boolean(placeId) })
  const scheduleDoc = useSchedule((state) => state.doc)
  const overlay = useSchedule((state) => state.overlay)
  const schedule = useMemo(
    () => (scheduleDoc ? displayedDocument(scheduleDoc, overlay) : null),
    [scheduleDoc, overlay],
  )
  const slots =
    schedule && config && user
      ? suggestSlots({
          schedule,
          weekOneStartDate: config.weekOneStartDate,
          dayWindow: config.dayWindow,
          minMeetingMinutes: config.minMeetingMinutes,
          treatMaybeAsFree,
          from: new Date(),
        }).slice(0, 30)
      : []

  async function choose(date: string, startMin: number, endMin: number) {
    await setMatchStatus(placeId, 'planned', {
      date,
      start: formatMinutes(startMin),
      end: formatMinutes(endMin),
    })
  }

  const ready = Boolean(schedule && config?.weekOneStartDate && user && partnerOf(config, user.uid) && myOwner(config, user.uid))

  return (
    <Screen>
      <Link to="/matches" className="text-sm font-semibold text-muted">
        {ru.back}
      </Link>
      <h1 className="mt-2 font-display text-4xl">{place.data?.title ?? ru.matches.removed}</h1>
      <p className="mt-2 text-sm text-muted">{statusLabel[match?.status ?? 'proposed']}</p>
      {place.data?.photoUrl ? (
        <img src={place.data.photoUrl} alt="" className="mt-4 h-52 w-full rounded-3xl object-cover" />
      ) : null}
      <p className="mt-4 text-sm">{place.data?.description}</p>
      <p className="mt-2 text-sm text-muted">
        {ru.matches.address}: {place.data?.address || ru.matches.noAddress}
      </p>
      {place.data ? (
        <Button className="mt-4" onClick={() => void linkOpener.open(mapsUrl(place.data!))}>
          {ru.matches.openMap}
        </Button>
      ) : null}
      {match?.plannedSlot ? (
        <p className="mt-4 rounded-2xl bg-emerald-100 px-4 py-3 text-sm text-emerald-950">
          {match.plannedSlot.date} {match.plannedSlot.start}–{match.plannedSlot.end}
        </p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <Button tone="ghost" onClick={() => void setMatchStatus(placeId, 'visited')}>
          {ru.matches.markVisited}
        </Button>
        <Button tone="ghost" onClick={() => void setMatchStatus(placeId, 'declined', null)}>
          {ru.matches.decline}
        </Button>
      </div>
      <h2 className="mt-8 font-display text-2xl">{ru.matches.slots}</h2>
      {!ready ? <p className="mt-2 text-sm text-muted">{ru.matches.needSchedule}</p> : null}
      {ready && slots.length === 0 ? <p className="mt-2 text-sm text-muted">{ru.matches.noSlots}</p> : null}
      <ul className="mt-3 space-y-2">
        {slots.map((slot) => (
          <li key={`${slot.date}-${slot.startMin}`}>
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-2xl bg-card px-4 py-3 text-left shadow-card"
              onClick={() => void choose(slot.date, slot.startMin, slot.endMin)}
            >
              <span>{formatSlot(slot)}</span>
              <span className="text-xs font-semibold text-sun">{ru.matches.plan}</span>
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
