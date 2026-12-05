import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { columnsOf } from '@/domain/schedule/grid'
import { displayedDocument } from '@/data/scheduleFiles'
import { scheduleToCsv, scheduleToXlsx } from '@/data/scheduleFiles'
import { myOwner } from '@/data/models'
import { weekNumber } from '@/domain/week'
import { dayIndexMonday } from '@/domain/time'
import { ru } from '@/i18n/ru'
import { fileIO, notifier, scheduleStorage } from '@/platform'
import { ScheduleGrid } from '../components/ScheduleGrid'
import { TodayCard } from '../components/TodayCard'
import { usePrefs } from '../prefsStore'
import { Button, Screen } from '../primitives'
import { useSchedule } from '../scheduleStore'
import { useSession } from '../sessionStore'

export function ScheduleScreen() {
  const user = useSession((state) => state.user)
  const config = useSession((state) => state.config)
  const doc = useSchedule((state) => state.doc)
  const overlay = useSchedule((state) => state.overlay)
  const ready = useSchedule((state) => state.ready)
  const notice = useSchedule((state) => state.notice)
  const selection = useSchedule((state) => state.selection)
  const prefs = usePrefs()
  const [custom, setCustom] = useState('')
  const [confirmRollback, setConfirmRollback] = useState(false)
  const view = useMemo(() => (doc ? displayedDocument(doc, overlay) : null), [doc, overlay])
  const currentWeek = config?.weekOneStartDate ? weekNumber(new Date(), config.weekOneStartDate) : null
  const [pickedWeek, setPickedWeek] = useState<1 | 2 | null>(null)
  const week = pickedWeek ?? currentWeek ?? 1
  const columns = view ? columnsOf(view).filter((column) => column.week === week) : []
  const owner = user && config ? myOwner(config, user.uid) : null
  const names: Record<string, string> = {}
  if (config && user) {
    for (const [uid, letter] of Object.entries(config.columnOwners)) {
      names[letter] = uid === user.uid ? config.displayNames[uid] || ru.you : config.displayNames[uid] || ru.partner
    }
  }

  async function exportFile(kind: 'xlsx' | 'csv') {
    if (!view) return
    await scheduleStorage().flush()
    const bytes = kind === 'xlsx' ? await scheduleToXlsx(view) : await scheduleToCsv(view)
    await fileIO.save(
      kind === 'xlsx' ? 'raspisanie.xlsx' : 'raspisanie.csv',
      bytes,
      kind === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv',
    )
  }

  async function rollback() {
    try {
      await scheduleStorage().restoreBackup()
      notifier.toast(ru.schedule.rollbackDone)
    } catch {
      notifier.toast(ru.schedule.noBackup)
    } finally {
      setConfirmRollback(false)
    }
  }

  return (
    <Screen wide>
      {view && config ? (
        <TodayCard
          doc={view}
          config={config}
          names={names}
          treatMaybeAsFree={prefs.treatMaybeAsFree}
          now={new Date()}
        />
      ) : null}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">{view?.meta.title || ru.schedule.title}</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">{ru.schedule.tapHint}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/import" className="rounded-full bg-sun px-4 py-3 text-sm font-semibold text-sunink">
            {ru.schedule.import}
          </Link>
          <Button tone="ghost" onClick={() => void exportFile('xlsx')} disabled={!view}>
            {ru.schedule.exportXlsx}
          </Button>
          <Button tone="ghost" onClick={() => void exportFile('csv')} disabled={!view}>
            {ru.schedule.exportCsv}
          </Button>
          <Button tone="ghost" onClick={() => setConfirmRollback(true)} disabled={!view}>
            {ru.schedule.rollback}
          </Button>
        </div>
      </div>
      {notice ? (
        <button type="button" className="mb-3 w-full rounded-2xl bg-amber-100 px-4 py-3 text-left text-sm text-amber-950" onClick={() => useSchedule.getState().clearNotice()}>
          {notice}
        </button>
      ) : null}
      {confirmRollback ? (
        <div className="mb-3 flex gap-2">
          <Button onClick={() => void rollback()}>{ru.confirm}</Button>
          <Button tone="ghost" onClick={() => setConfirmRollback(false)}>
            {ru.cancel}
          </Button>
        </div>
      ) : null}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {([1, 2] as const).map((item) => (
          <button
            key={item}
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-semibold ${week === item ? 'bg-ink text-paper' : 'bg-card ring-1 ring-line'}`}
            onClick={() => {
              setPickedWeek(item)
              useSchedule.getState().setSelection(null)
            }}
          >
            {ru.week} {item === 1 ? 'I' : 'II'}
            {currentWeek === item ? ` · ${ru.weekCurrent}` : ''}
          </button>
        ))}
        {currentWeek ? (
          <button type="button" className="text-sm font-semibold text-muted" onClick={() => setPickedWeek(currentWeek)}>
            {ru.schedule.toCurrent}
          </button>
        ) : null}
        <label className="ml-auto text-sm">
          <span className="mr-2 text-muted">{ru.schedule.preset}</span>
          <select
            className="rounded-full bg-card px-3 py-2 ring-1 ring-line"
            value={prefs.activePreset}
            onChange={(event) => prefs.setActivePreset(event.target.value)}
          >
            {prefs.presets.map((preset) => (
              <option key={preset} value={preset}>
                {preset}
              </option>
            ))}
          </select>
        </label>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            prefs.addPreset(custom)
            setCustom('')
          }}
        >
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder={ru.schedule.customPreset}
            aria-label={ru.schedule.customPreset}
            className="w-36 rounded-full bg-card px-3 py-2 ring-1 ring-line"
          />
          <Button type="submit" tone="ghost">
            {ru.schedule.addPreset}
          </Button>
        </form>
      </div>
      {view ? <h2 className="mb-3 font-display text-2xl">{ru.schedule.table}</h2> : null}
      <div className="mb-3 flex gap-3 text-xs text-muted">
        <span>{ru.free}</span>
        <span>{ru.busy}</span>
        <span>{ru.maybe}</span>
        <span>{ru.end}</span>
      </div>
      {!ready ? <p className="text-muted">{ru.loading}</p> : null}
      {ready && !view ? (
        <div className="rounded-3xl bg-card p-6 shadow-card">
          <h2 className="font-display text-2xl">{ru.schedule.empty}</h2>
          <p className="mt-2 text-sm text-muted">{ru.schedule.emptyHint}</p>
        </div>
      ) : null}
      {view ? (
        <ScheduleGrid
          doc={view}
          columns={columns}
          names={names}
          mine={owner}
          canEdit={(column) => column.owner === owner || prefs.allowEditPartner}
          label={prefs.activePreset}
          autoEndMarker={prefs.autoEndMarker}
          todayIndex={currentWeek === week ? dayIndexMonday(new Date()) : null}
          selection={selection}
          onSelection={(next) => useSchedule.getState().setSelection(next)}
          onEdit={(changes) => useSchedule.getState().edit(changes)}
        />
      ) : null}
    </Screen>
  )
}
