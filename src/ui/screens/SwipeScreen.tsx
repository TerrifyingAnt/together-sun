import { useEffect, useMemo, useState } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion'
import { deleteProposedMatch, deleteSwipe, ensureMatch, readMatch, setMatchStatus, writeSwipe } from '@/data/social'
import { HOME_CHILL, HOME_CHILL_ID } from '@/data/homeChill'
import { fetchPlacesPage, fetchSwipeValues } from '@/data/places'
import { saveConfig } from '@/data/social'
import { partnerOf, type Place } from '@/data/models'
import type { MatchStatus, SwipeValue } from '@/domain/match/logic'
import { errorCode } from '@/data/firebase'
import { fill, ru } from '@/i18n/ru'
import { nextVisit, upcomingVisits } from '@/domain/places/visits'
import { isoDate, parseIsoDate } from '@/domain/time'
import { notifier } from '@/platform'
import { useSession } from '../sessionStore'
import { Button, Screen } from '../primitives'

interface Undo {
  placeId: string
  previous: SwipeValue | null
  created: boolean
  status: MatchStatus | null
}

export function SwipeScreen() {
  const user = useSession((state) => state.user)
  const config = useSession((state) => state.config)
  const client = useQueryClient()
  const uid = user?.uid ?? ''
  const [undo, setUndo] = useState<Undo | null>(null)

  const swipes = useQuery({
    queryKey: ['swipes', uid],
    enabled: Boolean(uid),
    queryFn: () => fetchSwipeValues(uid),
  })
  const pages = useInfiniteQuery({
    queryKey: ['places'],
    initialPageParam: null as Awaited<ReturnType<typeof fetchPlacesPage>>['cursor'],
    queryFn: ({ pageParam }) => fetchPlacesPage(pageParam),
    getNextPageParam: (last) => (last.hasMore ? last.cursor : undefined),
  })

  const deck = useMemo(() => {
    const seen = swipes.data ?? {}
    const all = pages.data?.pages.flatMap((page) => page.places) ?? []
    const home = all.find((place) => place.id === HOME_CHILL_ID) ?? HOME_CHILL
    const rest = all.filter((place) => place.id !== HOME_CHILL_ID && !seen[place.id])
    return seen[HOME_CHILL_ID] ? [...rest, home] : [home, ...rest]
  }, [pages.data, swipes.data])

  const hasNextPage = pages.hasNextPage
  const isFetchingNextPage = pages.isFetchingNextPage
  const fetchNextPage = pages.fetchNextPage
  const placesFailed = pages.isError
  useEffect(() => {
    if (deck.length < 3 && hasNextPage && !isFetchingNextPage && !placesFailed) void fetchNextPage()
  }, [deck.length, hasNextPage, isFetchingNextPage, fetchNextPage, placesFailed])

  useEffect(() => {
    const next = deck[1]
    if (!next?.photoUrl) return
    const image = new Image()
    image.src = next.photoUrl
  }, [deck])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      if (event.key === 'ArrowRight') void decide('like')
      if (event.key === 'ArrowLeft') void decide('dislike')
      if (event.key === 'Backspace') void revert()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const place = deck[0]

  async function refreshFound() {
    await pages.refetch()
    if (!config) return
    const placesFoundOn = isoDate(new Date())
    try {
      await saveConfig({ ...config, placesFoundOn })
    } catch {
      notifier.toast(ru.auth.offline)
    }
  }

  const foundIso = config?.placesFoundOn || '2026-12-06'
  const foundDate = parseIsoDate(foundIso)
  const foundLabel = foundDate
    ? fill(ru.swipe.foundOn, {
        date: `${foundDate.getDate()} ${ru.schedule.months[foundDate.getMonth()]} ${foundDate.getFullYear()}`,
      })
    : foundIso

  async function decide(value: SwipeValue) {
    if (!place || !user) return
    const previous = swipes.data?.[place.id] ?? null
    const existing = await readMatch(place.id).catch(() => null)
    client.setQueryData<Record<string, SwipeValue>>(['swipes', uid], (current) => ({
      ...(current ?? {}),
      [place.id]: value,
    }))
    try {
      await writeSwipe(uid, place.id, value)
      const partner = config ? partnerOf(config, uid) : null
      let created = false
      if (value === 'like' && partner) {
        try {
          created = (await ensureMatch(uid, partner, place.id)) === 'created'
        } catch (error) {
          if (errorCode(error) === 'unavailable' || !navigator.onLine) notifier.toast(ru.swipe.matchLater)
        }
      }
      if (value === 'dislike' && existing && existing.status !== 'visited') {
        await setMatchStatus(place.id, 'declined')
      }
      setUndo({ placeId: place.id, previous, created, status: existing?.status ?? null })
    } catch {
      client.setQueryData(['swipes', uid], swipes.data)
      notifier.toast(ru.swipe.offlineQueued)
    }
  }

  async function revert() {
    if (!undo || !user) return
    const snapshot = undo
    setUndo(null)
    client.setQueryData<Record<string, SwipeValue>>(['swipes', uid], (current) => {
      const next = { ...(current ?? {}) }
      if (snapshot.previous) next[snapshot.placeId] = snapshot.previous
      else delete next[snapshot.placeId]
      return next
    })
    if (snapshot.previous) await writeSwipe(uid, snapshot.placeId, snapshot.previous)
    else await deleteSwipe(uid, snapshot.placeId)
    if (snapshot.created) await deleteProposedMatch(snapshot.placeId)
    else if (snapshot.status) await setMatchStatus(snapshot.placeId, snapshot.status)
  }

  return (
    <Screen>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-display text-3xl">{ru.nav.swipe}</h1>
        <button type="button" className="text-sm font-semibold text-muted" onClick={() => void refreshFound()}>
          {foundLabel}
        </button>
      </div>
      {pages.isLoading || swipes.isLoading ? <p className="text-muted">{ru.loading}</p> : null}
      {pages.isError ? <p className="text-sm">{ru.errors.noNetwork}</p> : null}
      {place ? (
        <div className="relative mx-auto h-[32rem] max-w-md [perspective:1400px]">
          <AnimatePresence>
            {deck.slice(0, 3).map((card, index) => (
              <Card
                key={card.id}
                place={card}
                weekOneStartDate={config?.weekOneStartDate ?? ''}
                active={index === 0}
                depth={index}
                onSwipe={(value) => void decide(value)}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : pages.isLoading ? null : (
        <div className="rounded-3xl bg-card p-6 shadow-card">
          <h2 className="font-display text-2xl">{ru.swipe.empty}</h2>
          <p className="mt-2 text-sm text-muted">{ru.swipe.emptyHint}</p>
          {pages.hasNextPage ? (
            <Button className="mt-4" onClick={() => void pages.fetchNextPage()}>
              {ru.swipe.loadMore}
            </Button>
          ) : null}
        </div>
      )}
      <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-4">
        <button
          type="button"
          aria-label={ru.swipe.nope}
          className="grid h-16 w-16 place-items-center rounded-full bg-card text-2xl shadow-card ring-1 ring-line"
          onClick={() => void decide('dislike')}
        >
          ✕
        </button>
        <button type="button" className="text-sm font-semibold text-muted" disabled={!undo} onClick={() => void revert()}>
          {ru.swipe.undo}
        </button>
        <button
          type="button"
          aria-label={ru.swipe.like}
          className="grid h-16 w-16 place-items-center rounded-full bg-sun text-2xl text-sunink shadow-card"
          onClick={() => void decide('like')}
        >
          ♥
        </button>
      </div>
    </Screen>
  )
}

function visitBadge(place: Place, weekOneStartDate: string): string | null {
  const from = new Date()
  from.setHours(0, 0, 0, 0)
  const computed = weekOneStartDate ? upcomingVisits(place.id, weekOneStartDate, from, 14) : []
  const next = nextVisit(computed.length ? computed : place.visits, new Date())
  if (!next) return null
  const date = parseIsoDate(next.date)
  const label = date ? `${date.getDate()} ${ru.schedule.months[date.getMonth()]}` : next.date
  return fill(ru.swipe.visit, { date: label, start: next.start, end: next.end })
}

const FOOD: Record<string, string> = {
  'home-chill': '🍵',
  'gorky-park': '🍦',
  muzeon: '🥐',
  'novaya-tretyakovka': '🍰',
  'museum-moscow': '🥐',
  kaffebrad: '🥐',
  pioner: '☕',
}

function priceMark(level: number): string {
  const clamped = Math.max(0, Math.min(3, Math.round(level)))
  return clamped === 0 ? '🆓' : '🪙'.repeat(clamped)
}

function Card({
  place,
  weekOneStartDate,
  active,
  depth,
  onSwipe,
}: {
  place: Place
  weekOneStartDate: string
  active: boolean
  depth: number
  onSwipe: (value: SwipeValue) => void
}) {
  const when = visitBadge(place, weekOneStartDate)
  const food = FOOD[place.id] ?? ''
  const price = priceMark(place.priceLevel)
  const priceLabel = ru.swipe.price[Math.max(0, Math.min(3, place.priceLevel))] ?? ''
  const [flipped, setFlipped] = useState(false)
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-220, 0, 220], [-16, 0, 16])
  const like = useTransform(x, [30, 140], [0, 1])
  const nope = useTransform(x, [-140, -30], [1, 0])

  useEffect(() => {
    setFlipped(false)
  }, [place.id])

  return (
    <motion.article
      style={{ x, rotate, zIndex: 30 - depth, transformStyle: 'preserve-3d' }}
      drag={active ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={(_, info) => {
        if (!active) return
        if (info.offset.x > 110) onSwipe('like')
        else if (info.offset.x < -110) onSwipe('dislike')
      }}
      onTap={() => {
        if (active) setFlipped((value) => !value)
      }}
      initial={{ scale: 0.96, y: depth * 12, rotateY: 0 }}
      animate={{ scale: 1 - depth * 0.04, y: depth * 14, rotateY: flipped ? 180 : 0 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ rotateY: { duration: 0.55, ease: [0.2, 0.8, 0.2, 1] } }}
      tabIndex={active ? 0 : -1}
      aria-label={flipped ? ru.swipe.flipBack : ru.swipe.flip}
      onKeyDown={(event) => {
        if (!active) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setFlipped((value) => !value)
        }
      }}
      className="absolute inset-0 cursor-pointer outline-none"
    >
      <div className="absolute inset-0 overflow-hidden rounded-[2rem] bg-card shadow-card [backface-visibility:hidden]">
        <div className="relative h-64 bg-amber-100">
          {place.photoUrl ? (
            <img src={place.photoUrl} alt="" className="h-full w-full object-cover" draggable={false} />
          ) : null}
          <motion.span style={{ opacity: like }} className="absolute left-4 top-4 rounded-xl border-4 border-emerald-500 px-3 py-1 font-display text-emerald-600">
            {ru.swipe.like}
          </motion.span>
          <motion.span style={{ opacity: nope }} className="absolute right-4 top-4 rounded-xl border-4 border-rose-500 px-3 py-1 font-display text-rose-600">
            {ru.swipe.nope}
          </motion.span>
          {when ? (
            <span className="absolute bottom-3 left-3 rounded-full bg-ink/90 px-3 py-1 text-xs font-semibold text-paper">
              {when}
            </span>
          ) : null}
        </div>
        <div className="space-y-2 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-sun">{place.category}</p>
          <h2 className="font-display text-3xl leading-none">{place.title}</h2>
          <p className="text-sm text-muted">{place.address}</p>
          <p className="text-lg leading-none" aria-label={[priceLabel, food ? ru.swipe.food : ''].filter(Boolean).join(', ')}>
            {price}
            {food ? ` ${food}` : ''}
          </p>
          <p className="text-xs font-semibold text-muted">{ru.swipe.flip}</p>
        </div>
      </div>
      <div className="absolute inset-0 flex flex-col overflow-hidden rounded-[2rem] bg-card p-5 shadow-card [backface-visibility:hidden] [transform:rotateY(180deg)]">
        <p className="text-xs font-semibold uppercase tracking-wider text-sun">{place.category}</p>
        <h2 className="mt-2 font-display text-3xl leading-none">{place.title}</h2>
        <p className="mt-4 flex-1 overflow-y-auto text-sm leading-relaxed">{place.description}</p>
        <p className="mt-3 text-xs font-semibold text-muted">{ru.swipe.flipBack}</p>
      </div>
    </motion.article>
  )
}
