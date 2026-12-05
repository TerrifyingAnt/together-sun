import { create } from 'zustand'
import type { AppConfig } from '@/data/models'
import type { CurrentUser } from '@/platform/authService'

export type Phase = 'loading' | 'unconfigured' | 'signedOut' | 'ready'

interface SessionState {
  phase: Phase
  user: CurrentUser | null
  config: AppConfig | null
  denied: boolean
  offline: boolean
  patch: (partial: Partial<SessionState>) => void
}

export const useSession = create<SessionState>((set) => ({
  phase: 'loading',
  user: null,
  config: null,
  denied: false,
  offline: false,
  patch: (partial) => set(partial),
}))
