import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { onSnapshot } from 'firebase/firestore'
import { fetchPlace, matchesQuery, reconcileLikes } from '@/data/places'
import { mapMatch, partnerOf } from '@/data/models'
import { fill, ru } from '@/i18n/ru'
import { listenHardwareBack, notifier, scheduleStorage } from '@/platform'
import { Confetti } from './components/Confetti'
import { useMatchFeed } from './matchStore'
import { readSeenMatches, rememberMatches, unseenCount } from './seenMatches'
import { useSchedule } from './scheduleStore'
import { useSession } from './sessionStore'

const links = [
  ['/schedule', ru.nav.schedule],
  ['/swipe', ru.nav.swipe],
  ['/matches', ru.nav.matches],
  ['/settings', ru.nav.profile],
] as const

export function Shell() {
  const user = useSession((state) => state.user)
  const config = useSession((state) => state.config)
  const offline = useSession((state) => state.offline)
  const pending = useSchedule((state) => state.pending)
  const fromCache = useSchedule((state) => state.fromCache)
  const navigate = useNavigate()
  const location = useLocation()
  const matches = useMatchFeed((state) => state.items)
  const [seen, setSeen] = useState<string[]>(() => readSeenMatches(user?.uid ?? ''))
  const [online, setOnline] = useState(navigator.onLine)
  const unseen = unseenCount(
    matches.map((item) => item.placeId),
    seen,
  )

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    return scheduleStorage().subscribe((doc, meta) => useSchedule.getState().applyRemote(doc, meta))
  }, [user])

  useEffect(() => {
    if (!user || !config) return
    const partner = partnerOf(config, user.uid)
    if (!partner) return
    let first = true
    const unsubscribe = onSnapshot(matchesQuery(user.uid), (snap) => {
      useMatchFeed.getState().setItems(snap.docs.map((item) => mapMatch(item.id, item.data())))
      if (first) {
        first = false
        return
      }
      for (const change of snap.docChanges()) {
        if (change.type !== 'added') continue
        void fetchPlace(change.doc.id).then((place) => {
          const title = place?.title ?? ru.matches.removed
          useMatchFeed.getState().openAlert({ placeId: change.doc.id, title })
          void notifier.notify(ru.appName, fill(ru.matches.bothWant, { place: title }))
        })
      }
    })
    const reconcile = () => {
      void reconcileLikes(user.uid, partner).catch(() => undefined)
    }
    reconcile()
    window.addEventListener('online', reconcile)
    return () => {
      unsubscribe()
      window.removeEventListener('online', reconcile)
    }
  }, [user, config])

  useEffect(() => {
    setSeen(readSeenMatches(user?.uid ?? ''))
  }, [user?.uid])

  useEffect(() => {
    if (!user || !location.pathname.startsWith('/matches')) return
    const ids = matches.map((item) => item.placeId)
    rememberMatches(user.uid, ids)
    setSeen(readSeenMatches(user.uid))
  }, [user, location.pathname, matches])

  useEffect(() => {
    return listenHardwareBack(() => {
      if (location.pathname !== '/schedule') {
        navigate(-1)
        return true
      }
      return false
    })
  }, [location.pathname, navigate])

  const sync = !online || offline || (fromCache && !online) ? ru.offline : pending ? ru.queued : ru.saved

  return (
    <div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <p className="font-display text-lg">{ru.appName}</p>
        <div className="flex flex-wrap items-center gap-1">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              aria-label={to === '/matches' && unseen > 0 ? `${label}, ${fill(ru.nav.newMatches, { count: unseen })}` : undefined}
              className={({ isActive }) =>
                `relative rounded-full px-3 py-2 text-sm font-semibold ${isActive ? 'bg-ink text-paper' : 'text-muted'}`
              }
            >
              {label}
              {to === '/matches' ? <MatchBadge count={unseen} /> : null}
            </NavLink>
          ))}
        </div>
        <p className="text-xs text-muted" aria-live="polite">
          {sync}
        </p>
      </div>
      <Outlet />
      <MatchDialog />
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              aria-label={to === '/matches' && unseen > 0 ? `${label}, ${fill(ru.nav.newMatches, { count: unseen })}` : undefined}
              className={({ isActive }) =>
                `relative px-2 py-3 text-center text-xs font-semibold ${isActive ? 'text-sun' : 'text-muted'}`
              }
            >
              {label}
              {to === '/matches' ? <MatchBadge count={unseen} /> : null}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

function MatchBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-sun px-1 text-[10px] font-bold leading-none text-sunink">
      {count > 9 ? '9+' : count}
    </span>
  )
}

function MatchDialog() {
  const alert = useMatchFeed((state) => state.alert)
  const navigate = useNavigate()
  if (!alert) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/40 p-4 sm:place-items-center" role="presentation">
      <Confetti burstKey={alert.placeId} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-title"
        className="w-full max-w-md rounded-3xl bg-card p-5 shadow-card"
      >
        <p id="match-title" className="font-display text-2xl leading-tight">
          {fill(ru.matches.bothWant, { place: alert.title })}
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            className="flex-1 rounded-full bg-sun px-4 py-3 text-sm font-semibold text-sunink"
            onClick={() => {
              const placeId = alert.placeId
              useMatchFeed.getState().closeAlert()
              navigate(`/matches/${placeId}`)
            }}
          >
            {ru.matches.pickTime}
          </button>
          <button
            type="button"
            className="rounded-full px-4 py-3 text-sm font-semibold ring-1 ring-line"
            onClick={() => useMatchFeed.getState().closeAlert()}
          >
            {ru.matches.later}
          </button>
        </div>
      </div>
    </div>
  )
}
