import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, HashRouter as Router, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './ui/AuthProvider'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { Shell } from './ui/Shell'
import { Toasts } from './ui/Toasts'
import { resolveTheme, usePrefs } from './ui/prefsStore'
import { useSession } from './ui/sessionStore'
import { ImportScreen } from './ui/screens/ImportScreen'

const DevSeedScreen = import.meta.env.DEV
  ? lazy(() => import('./ui/screens/DevSeedScreen').then((mod) => ({ default: mod.DevSeedScreen })))
  : null
import { LoginScreen } from './ui/screens/LoginScreen'
import { MatchDetailScreen, MatchesScreen } from './ui/screens/MatchesScreen'
import { ScheduleScreen } from './ui/screens/ScheduleScreen'
import { SettingsScreen } from './ui/screens/SettingsScreen'
import { SwipeScreen } from './ui/screens/SwipeScreen'
import { Spinner } from './ui/primitives'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000 } },
})

function ThemeSync() {
  const theme = usePrefs((state) => state.theme)
  useEffect(() => {
    const apply = () => document.documentElement.classList.toggle('dark', resolveTheme(theme) === 'dark')
    apply()
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  return null
}

function RequireAuth() {
  const phase = useSession((state) => state.phase)
  if (phase === 'loading') return <Spinner />
  if (phase !== 'ready') return <Navigate to="/login" replace />
  return <Shell />
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeSync />
        <Toasts />
        <Router>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginScreen />} />
              <Route element={<RequireAuth />}>
                <Route index element={<Navigate to="/schedule" replace />} />
                <Route path="/schedule" element={<ScheduleScreen />} />
                <Route path="/swipe" element={<SwipeScreen />} />
                <Route path="/matches" element={<MatchesScreen />} />
                <Route path="/matches/:placeId" element={<MatchDetailScreen />} />
                <Route path="/settings" element={<SettingsScreen />} />
                <Route path="/import" element={<ImportScreen />} />
                {DevSeedScreen ? (
                  <Route
                    path="/dev/places"
                    element={
                      <Suspense fallback={null}>
                        <DevSeedScreen />
                      </Suspense>
                    }
                  />
                ) : null}
              </Route>
              <Route path="*" element={<Navigate to="/schedule" replace />} />
            </Routes>
          </AuthProvider>
        </Router>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
