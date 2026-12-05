import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark' | 'system'

interface Prefs {
  theme: ThemeMode
  treatMaybeAsFree: boolean
  allowEditPartner: boolean
  autoEndMarker: boolean
  presets: string[]
  activePreset: string
  setTheme: (theme: ThemeMode) => void
  setTreatMaybeAsFree: (value: boolean) => void
  setAllowEditPartner: (value: boolean) => void
  setAutoEndMarker: (value: boolean) => void
  setActivePreset: (value: string) => void
  addPreset: (value: string) => void
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      theme: 'system',
      treatMaybeAsFree: false,
      allowEditPartner: false,
      autoEndMarker: true,
      presets: ['пары', 'занято'],
      activePreset: 'пары',
      setTheme: (theme) => set({ theme }),
      setTreatMaybeAsFree: (treatMaybeAsFree) => set({ treatMaybeAsFree }),
      setAllowEditPartner: (allowEditPartner) => set({ allowEditPartner }),
      setAutoEndMarker: (autoEndMarker) => set({ autoEndMarker }),
      setActivePreset: (activePreset) => set({ activePreset }),
      addPreset: (value) =>
        set((state) => {
          const next = value.trim()
          if (!next || state.presets.includes(next)) return { activePreset: next || state.activePreset }
          return { presets: [...state.presets, next], activePreset: next }
        }),
    }),
    { name: 'vdvoem-prefs' },
  ),
)

export function resolveTheme(theme: ThemeMode): 'light' | 'dark' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return theme
}
