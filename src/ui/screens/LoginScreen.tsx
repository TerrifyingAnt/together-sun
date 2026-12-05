import { FormEvent, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { missingFirebaseEnv } from '@/env'
import { ru } from '@/i18n/ru'
import { authService, mapAuthError } from '@/platform/authService'
import { useSession } from '../sessionStore'
import { Button, PasswordField, Screen, Field, Spinner } from '../primitives'

export function LoginScreen() {
  const phase = useSession((state) => state.phase)
  const denied = useSession((state) => state.denied)
  const patch = useSession((state) => state.patch)
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (phase === 'loading') return <Spinner />
  if (phase === 'ready') return <Navigate to="/schedule" replace />

  const missing = missingFirebaseEnv()
  if (phase === 'unconfigured') {
    return (
      <Screen>
        <h1 className="font-display text-4xl">{ru.auth.missingConfig}</h1>
        <p className="mt-3 text-muted">{ru.auth.missingConfigHint}</p>
        <ul className="mt-4 space-y-1 text-sm">
          {missing.map((key) => (
            <li key={key}>{key}</li>
          ))}
        </ul>
      </Screen>
    )
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    patch({ denied: false })
    setBusy(true)
    try {
      await authService.signIn(login, password)
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'missing-domain' ? ru.auth.missingDomain : mapAuthError(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sun">{ru.appName}</p>
      <h1 className="mt-3 font-display text-4xl leading-tight">{ru.tagline}</h1>
      {import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' ? (
        <p className="mt-4 rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-950">
          Локальный эмулятор. Логины s и a, пароль vdvoem-local-pass.
        </p>
      ) : null}
      <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-3xl bg-card p-5 shadow-card">
        {denied ? (
          <p className="rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-950" role="alert">
            <strong>{ru.auth.denied}.</strong> {ru.auth.deniedHint}
          </p>
        ) : null}
        <Field
          label={ru.auth.login}
          value={login}
          onChange={(event) => setLogin(event.target.value)}
          autoComplete="username"
          required
        />
        <PasswordField label={ru.auth.password} value={password} onChange={setPassword} autoComplete="current-password" />
        {error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={busy || !login || !password} className="w-full">
          {ru.auth.submit}
        </Button>
      </form>
    </Screen>
  )
}
