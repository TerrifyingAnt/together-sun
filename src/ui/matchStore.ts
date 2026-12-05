import { create } from 'zustand'
import type { MatchDoc } from '@/data/models'

interface MatchAlert {
  placeId: string
  title: string
}

interface MatchState {
  items: MatchDoc[]
  alert: MatchAlert | null
  setItems: (items: MatchDoc[]) => void
  openAlert: (alert: MatchAlert) => void
  closeAlert: () => void
}

export const useMatchFeed = create<MatchState>((set) => ({
  items: [],
  alert: null,
  setItems: (items) => set({ items }),
  openAlert: (alert) => set({ alert }),
  closeAlert: () => set({ alert: null }),
}))
