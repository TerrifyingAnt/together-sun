import { useEffect } from 'react'
import { missingFirebaseEnv } from '@/env'
import { ensureUserDoc, fetchConfig, subscribeConfig } from '@/data/social'
import { isPermissionDenied } from '@/data/firebase'
import { authService } from '@/platform'
import { useSchedule } from './scheduleStore'
import { useSession } from './sessionStore'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const patch = useSession((state) => state.patch)
  const phase = useSession((state) => state.phase)
  const uid = useSession((state) => state.user?.uid)

  useEffect(() => {
    if (missingFirebaseEnv().length > 0) {
      patch({ phase: 'unconfigured' })
      return
    }
    let denyNext = false
    return authService.onAuthChanged((user) => {
      if (!user) {
        useSchedule.getState().reset()
        const denied = denyNext || useSession.getState().denied
        denyNext = false
        patch({
          phase: 'signedOut',
          user: null,
          config: null,
          offline: false,
          denied,
        })
        return
      }
      void (async () => {
        try {
          const config = await fetchConfig()
          patch({ phase: 'ready', user, config, denied: false, offline: false })
          await ensureUserDoc(user.uid, config?.displayNames[user.uid] ?? '')
        } catch (error) {
          if (isPermissionDenied(error)) {
            denyNext = true
            await authService.signOut()
            patch({ phase: 'signedOut', user: null, config: null, denied: true, offline: false })
            return
          }
          patch({ phase: 'ready', user, config: null, denied: false, offline: true })
        }
      })()
    })
  }, [patch])

  useEffect(() => {
    if (phase !== 'ready' || !uid) return
    return subscribeConfig((config) => patch({ config, offline: false }))
  }, [phase, uid, patch])

  return children
}
