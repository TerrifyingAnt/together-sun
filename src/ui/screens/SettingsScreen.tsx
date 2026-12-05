import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { saveConfig, updateDisplayName } from '@/data/social'
import type { AppConfig } from '@/data/models'
import { isTechnicalEmail } from '@/domain/authEmail'
import { isIsoMonday, isValidWindow } from '@/domain/slots/suggest'
import { weekNumber, weekOneStartForToday } from '@/domain/week'
import { authEmailDomain } from '@/env'
import { ru } from '@/i18n/ru'
import { authService, notifier, passwordError } from '@/platform'
import { usePrefs, type ThemeMode } from '../prefsStore'
import { Button, Field, PasswordField, Screen } from '../primitives'
import { useSession } from '../sessionStore'

export function SettingsScreen() {
  const user = useSession((state) => state.user)
  const config = useSession((state) => state.config)
  const prefs = usePrefs()
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<AppConfig | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [notifyOn, setNotifyOn] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted',
  )
  const seededConfig = useRef(false)

  useEffect(() => {
    if (!user) return
    if (config && !seededConfig.current) {
      seededConfig.current = true
      setDraft(config)
      setName(config.displayNames[user.uid] ?? '')
      return
    }
    if (!config) {
      setDraft(
        (current) =>
          current ?? {
            weekOneStartDate: '',
            columnOwners: { [user.uid]: 'С' },
            displayNames: { [user.uid]: '' },
            dayWindow: { start: '09:00', end: '23:00' },
            minMeetingMinutes: 90,
            placesFoundOn: '',
          },
      )
    }
  }, [config, user])

  const technical = user ? isTechnicalEmail(user.email, authEmailDomain()) : true
  const partnerUid = draft && user ? Object.keys(draft.columnOwners).find((id) => id !== user.uid) ?? '' : ''

  async function saveName(event: FormEvent) {
    event.preventDefault()
    if (!user || !draft) return
    const next = {
      ...draft,
      displayNames: { ...draft.displayNames, [user.uid]: name.trim() },
    }
    await updateDisplayName(user.uid, name.trim())
    await saveConfig(next)
    setDraft(next)
    notifier.toast(ru.settings.configSaved)
  }

  async function saveScheduleConfig(event: FormEvent) {
    event.preventDefault()
    if (!draft || !user) return
    if (!isIsoMonday(draft.weekOneStartDate)) {
      notifier.toast(ru.settings.notMonday)
      return
    }
    if (!isValidWindow(draft.dayWindow.start, draft.dayWindow.end)) {
      notifier.toast(ru.settings.badWindow)
      return
    }
    const letters = Object.values(draft.columnOwners)
    if (letters.length < 2) {
      notifier.toast(ru.settings.needPartner)
      return
    }
    if (new Set(letters).size < 2) {
      notifier.toast(ru.settings.sameLetter)
      return
    }
    await saveConfig({ ...draft, minMeetingMinutes: Math.round(draft.minMeetingMinutes) })
    notifier.toast(ru.settings.configSaved)
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    setPasswordMessage('')
    if (nextPassword.length < 12) {
      setPasswordMessage(ru.settings.passwordShort)
      return
    }
    if (nextPassword !== repeatPassword) {
      setPasswordMessage(ru.settings.passwordMismatch)
      return
    }
    try {
      await authService.changePassword(currentPassword, nextPassword)
      setCurrentPassword('')
      setNextPassword('')
      setRepeatPassword('')
      setPasswordMessage(ru.settings.passwordSaved)
    } catch (error) {
      setPasswordMessage(passwordError(error))
    }
  }

  async function chooseTodayWeek(week: 1 | 2) {
    if (!draft || !user) return
    const next = { ...draft, weekOneStartDate: weekOneStartForToday(new Date(), week) }
    setDraft(next)
    const letters = Object.values(next.columnOwners)
    if (letters.length < 2) {
      notifier.toast(ru.settings.needPartner)
      return
    }
    if (new Set(letters).size < 2) {
      notifier.toast(ru.settings.sameLetter)
      return
    }
    try {
      await saveConfig({ ...next, minMeetingMinutes: Math.round(next.minMeetingMinutes) })
      notifier.toast(ru.settings.configSaved)
    } catch {
      notifier.toast(ru.auth.offline)
    }
  }

  function setPartner(uid: string, letter: 'С' | 'А', partnerName: string) {
    if (!draft || !user) return
    const owners = { [user.uid]: draft.columnOwners[user.uid] ?? 'С' }
    if (uid.trim()) owners[uid.trim()] = letter
    const names = { ...draft.displayNames }
    if (uid.trim()) names[uid.trim()] = partnerName
    setDraft({ ...draft, columnOwners: owners, displayNames: names })
  }

  return (
    <Screen>
      <h1 className="font-display text-3xl">{ru.settings.title}</h1>
      <form onSubmit={saveName} className="mt-5 space-y-3 rounded-3xl bg-card p-5 shadow-card">
        <Field label={ru.settings.name} value={name} onChange={(event) => setName(event.target.value)} />
        <Button type="submit">{ru.settings.saveName}</Button>
      </form>

      <section className="mt-4 rounded-3xl bg-card p-5 shadow-card">
        <h2 className="font-semibold">{ru.settings.theme}</h2>
        <div className="mt-3 flex gap-2">
          {(
            [
              ['light', ru.settings.themeLight],
              ['dark', ru.settings.themeDark],
              ['system', ru.settings.themeSystem],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`rounded-full px-3 py-2 text-sm ${prefs.theme === mode ? 'bg-ink text-paper' : 'ring-1 ring-line'}`}
              onClick={() => prefs.setTheme(mode as ThemeMode)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.treatMaybeAsFree}
            onChange={(event) => prefs.setTreatMaybeAsFree(event.target.checked)}
          />
          {ru.settings.maybeFree}
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.allowEditPartner}
            onChange={(event) => prefs.setAllowEditPartner(event.target.checked)}
          />
          {ru.settings.editPartner}
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.autoEndMarker}
            onChange={(event) => prefs.setAutoEndMarker(event.target.checked)}
          />
          {ru.settings.autoEnd}
        </label>
        <button
          type="button"
          className="mt-4 text-sm font-semibold text-sun"
          onClick={() => void notifier.requestPermission().then(setNotifyOn)}
        >
          {notifyOn ? ru.settings.notificationsOn : ru.settings.notifications}
        </button>
      </section>

      {draft && user ? (
        <form onSubmit={saveScheduleConfig} className="mt-4 space-y-3 rounded-3xl bg-card p-5 shadow-card">
          <h2 className="font-semibold">{ru.settings.owners}</h2>
          <div>
            <p className="mb-2 text-sm text-muted">{ru.settings.todayWeek}</p>
            <div className="flex gap-2">
              {([1, 2] as const).map((week) => {
                const active = weekNumber(new Date(), draft.weekOneStartDate) === week
                return (
                  <button
                    key={week}
                    type="button"
                    className={`rounded-full px-4 py-2 text-sm font-semibold ${active ? 'bg-ink text-paper' : 'bg-card ring-1 ring-line'}`}
                    onClick={() => void chooseTodayWeek(week)}
                  >
                    {week === 1 ? ru.settings.weekOne : ru.settings.weekTwo}
                  </button>
                )
              })}
            </div>
          </div>
          <Field
            label={ru.settings.weekStart}
            type="date"
            value={draft.weekOneStartDate}
            onChange={(event) => setDraft({ ...draft, weekOneStartDate: event.target.value })}
          />
          <p className="text-xs text-muted">{ru.settings.weekStartHint}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={ru.settings.dayStart}
              value={draft.dayWindow.start}
              onChange={(event) => setDraft({ ...draft, dayWindow: { ...draft.dayWindow, start: event.target.value } })}
            />
            <Field
              label={ru.settings.dayEnd}
              value={draft.dayWindow.end}
              onChange={(event) => setDraft({ ...draft, dayWindow: { ...draft.dayWindow, end: event.target.value } })}
            />
          </div>
          <Field
            label={ru.settings.minMeeting}
            type="number"
            min={30}
            value={draft.minMeetingMinutes}
            onChange={(event) => setDraft({ ...draft, minMeetingMinutes: Number(event.target.value) })}
          />
          <label className="block text-sm">
            <span className="mb-1 block text-muted">{ru.settings.myLetter}</span>
            <select
              className="w-full rounded-2xl border border-line bg-card px-4 py-3"
              value={draft.columnOwners[user.uid] ?? 'С'}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  columnOwners: { ...draft.columnOwners, [user.uid]: event.target.value as 'С' | 'А' },
                })
              }
            >
              <option value="С">С</option>
              <option value="А">А</option>
            </select>
          </label>
          <Field
            label={ru.settings.partnerUid}
            value={partnerUid}
            onChange={(event) =>
              setPartner(
                event.target.value,
                draft.columnOwners[partnerUid] ?? (draft.columnOwners[user.uid] === 'С' ? 'А' : 'С'),
                draft.displayNames[partnerUid] ?? '',
              )
            }
          />
          <label className="block text-sm">
            <span className="mb-1 block text-muted">{ru.settings.partnerLetter}</span>
            <select
              className="w-full rounded-2xl border border-line bg-card px-4 py-3"
              value={draft.columnOwners[partnerUid] ?? 'А'}
              onChange={(event) =>
                setPartner(partnerUid, event.target.value as 'С' | 'А', draft.displayNames[partnerUid] ?? '')
              }
            >
              <option value="С">С</option>
              <option value="А">А</option>
            </select>
          </label>
          <Field
            label={ru.settings.partnerName}
            value={draft.displayNames[partnerUid] ?? ''}
            onChange={(event) =>
              setPartner(partnerUid, draft.columnOwners[partnerUid] ?? 'А', event.target.value)
            }
          />
          <Button type="submit">{ru.settings.saveConfig}</Button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted">{ru.errors.noNetwork}</p>
      )}

      <form onSubmit={changePassword} className="mt-4 space-y-3 rounded-3xl bg-card p-5 shadow-card">
        <h2 className="font-semibold">{ru.settings.password}</h2>
        <PasswordField label={ru.settings.currentPassword} value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
        <PasswordField label={ru.settings.newPassword} value={nextPassword} onChange={setNextPassword} autoComplete="new-password" />
        <PasswordField label={ru.settings.repeatPassword} value={repeatPassword} onChange={setRepeatPassword} autoComplete="new-password" />
        {passwordMessage ? <p className="text-sm">{passwordMessage}</p> : null}
        <Button type="submit">{ru.settings.changePassword}</Button>
        {technical ? (
          <p className="text-sm text-muted">{ru.settings.resetTechnical}</p>
        ) : (
          <button
            type="button"
            className="text-sm font-semibold text-sun"
            onClick={() => void authService.sendReset().then(() => notifier.toast(ru.settings.resetSent))}
          >
            {ru.settings.reset}
          </button>
        )}
      </form>

      {import.meta.env.DEV ? (
        <Link to="/dev/places" className="mt-4 block text-sm font-semibold text-sun">
          {ru.settings.devPlaces}
        </Link>
      ) : null}
      <Button
        tone="ink"
        className="mt-6"
        onClick={() => {
          useSession.getState().patch({ denied: false })
          void authService.signOut()
        }}
      >
        {ru.settings.signOut}
      </Button>
    </Screen>
  )
}
