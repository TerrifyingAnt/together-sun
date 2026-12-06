import { useEffect, useMemo, useRef, useState } from 'react'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion'
import { deleteProposedMatch, deleteSwipe, ensureMatch, readMatch, setMatchStatus, writeSwipe } from '@/data/social'
import { HOME_CHILL, HOME_CHILL_ID } from '@/data/homeChill'
import { fetchPlacesPage, fetchSwipeValues, type StoredSwipe } from '@/data/places'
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
  value: SwipeValue
}

export function SwipeScreen() {
  const user = useSession((state) => state.user)
  const config = useSession((state) => state.config)
  const client = useQueryClient()
  const uid = user?.uid ?? ''
  const history = useRef<Undo[]>([])
  const seeded = useRef(false)
  const [undoCount, setUndoCount] = useState(0)
  const [lead, setLead] = useState<string | null>(null)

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
    const byId = new Map(all.map((place) => [place.id, place]))
    byId.set(HOME_CHILL_ID, home)
    const waiting = new Set(all.filter((place) => place.id !== HOME_CHILL_ID && !seen[place.id]).map((place) => place.id))
    if (!seen[HOME_CHILL_ID]) waiting.add(HOME_CHILL_ID)
    const ordered: Place[] = []
    if (lead && waiting.has(lead)) {
      const card = byId.get(lead)
      if (card) {
        ordered.push(card)
        waiting.delete(lead)
      }
    }
    if (waiting.has(HOME_CHILL_ID)) {
      ordered.push(home)
      waiting.delete(HOME_CHILL_ID)
    }
    for (const place of all) {
      if (waiting.has(place.id)) ordered.push(place)
    }
    if (seen[HOME_CHILL_ID] && lead !== HOME_CHILL_ID) ordered.push(home)
    return ordered
  }, [pages.data, swipes.data, lead])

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

  useEffect(() => {
    if (seeded.current || !swipes.data) return
    seeded.current = true
    const known = new Set(history.current.map((item) => item.placeId))
    const older = Object.entries(swipes.data)
      .filter(([placeId]) => !known.has(placeId))
      .sort((left, right) => left[1].ts - right[1].ts || left[0].localeCompare(right[0]))
      .map(([placeId, swipe]) => ({
        placeId,
        previous: null,
        created: false,
        status: null,
        value: swipe.value,
      }))
    history.current = [...older, ...history.current]
    setUndoCount(history.current.length)
  }, [swipes.data])

  const place = deck[0]

  function remember(item: Undo) {
    history.current = [...history.current, item]
    setUndoCount(history.current.length)
  }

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
    const previous = swipes.data?.[place.id]?.value ?? null
    const existing = await readMatch(place.id).catch(() => null)
    const entry: Undo = { placeId: place.id, previous, created: false, status: existing?.status ?? null, value }
    remember(entry)
    client.setQueryData<Record<string, StoredSwipe>>(['swipes', uid], (current) => ({
      ...(current ?? {}),
      [place.id]: { value, ts: Date.now() },
    }))
    try {
      await writeSwipe(uid, place.id, value)
      const partner = config ? partnerOf(config, uid) : null
      if (value === 'like' && partner) {
        try {
          entry.created = (await ensureMatch(uid, partner, place.id)) === 'created'
        } catch (error) {
          if (errorCode(error) === 'unavailable' || !navigator.onLine) notifier.toast(ru.swipe.matchLater)
        }
      }
      if (value === 'dislike' && existing && existing.status !== 'visited') {
        await setMatchStatus(place.id, 'declined')
      }
    } catch {
      history.current = history.current.filter((item) => item !== entry)
      setUndoCount(history.current.length)
      client.setQueryData(['swipes', uid], swipes.data)
      notifier.toast(ru.swipe.offlineQueued)
    }
  }

  async function revert() {
    if (!user || history.current.length === 0) return
    const snapshot = history.current[history.current.length - 1]
    history.current = history.current.slice(0, -1)
    setUndoCount(history.current.length)
    setLead(snapshot.placeId)
    client.setQueryData<Record<string, StoredSwipe>>(['swipes', uid], (current) => {
      const next = { ...(current ?? {}) }
      if (snapshot.previous) next[snapshot.placeId] = { value: snapshot.previous, ts: Date.now() }
      else delete next[snapshot.placeId]
      return next
    })
    try {
      if (snapshot.previous) await writeSwipe(uid, snapshot.placeId, snapshot.previous)
      else await deleteSwipe(uid, snapshot.placeId)
      if (snapshot.created || (snapshot.value === 'like' && !snapshot.previous && !snapshot.status)) {
        await deleteProposedMatch(snapshot.placeId)
      } else if (snapshot.status) {
        await setMatchStatus(snapshot.placeId, snapshot.status)
      }
    } catch {
      remember(snapshot)
      client.setQueryData<Record<string, StoredSwipe>>(['swipes', uid], (current) => ({
        ...(current ?? {}),
        [snapshot.placeId]: { value: snapshot.value, ts: Date.now() },
      }))
      notifier.toast(ru.swipe.offlineQueued)
    }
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
        <div className="relative mx-auto h-[32rem] max-w-md">
          <AnimatePresence>
            {deck
              .slice(0, 3)
              .map((card, index) => ({ card, index }))
              .reverse()
              .map(({ card, index }) => (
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
        <button type="button" className="text-sm font-semibold text-muted" disabled={undoCount === 0} onClick={() => void revert()}>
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
  const dragged = useRef(false)
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-220, 0, 220], [-16, 0, 16])
  const like = useTransform(x, [30, 140], [0, 1])
  const nope = useTransform(x, [-140, -30], [1, 0])

  useEffect(() => {
    setFlipped(false)
  }, [place.id])

  function turn() {
    if (!active || dragged.current) {
      dragged.current = false
      return
    }
    setFlipped((value) => !value)
  }

  return (
    <div
      className={`absolute inset-0 ${active ? '' : 'pointer-events-none'}`}
      style={{ zIndex: active ? 40 : 20 - depth, perspective: '1400px' }}
    >
    <motion.article
      style={{ x, rotate, transformStyle: 'preserve-3d' }}
      drag={active ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={(_, info) => {
        if (!active) return
        if (Math.abs(info.offset.x) > 8) dragged.current = true
        if (info.offset.x > 110) onSwipe('like')
        else if (info.offset.x < -110) onSwipe('dislike')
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
      className={`h-full w-full outline-none ${active ? 'cursor-pointer' : 'pointer-events-none'}`}
    >
      <div
        className={`absolute inset-0 overflow-hidden rounded-[2rem] bg-card shadow-card [backface-visibility:hidden] ${flipped ? 'pointer-events-none' : ''}`}
        onClick={turn}
      >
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
      <div
        className={`absolute inset-0 flex flex-col overflow-hidden rounded-[2rem] bg-card p-5 shadow-card [backface-visibility:hidden] [transform:rotateY(180deg)] ${flipped ? '' : 'pointer-events-none'}`}
        onClick={turn}
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-sun">{place.category}</p>
        <h2 className="mt-2 font-display text-3xl leading-none">{place.title}</h2>
        <p className="mt-4 flex-1 overflow-y-auto text-sm leading-relaxed">{place.description}</p>
        <p className="mt-3 text-xs font-semibold text-muted">{ru.swipe.flipBack}</p>
      </div>
    </motion.article>
    </div>
  )
}
