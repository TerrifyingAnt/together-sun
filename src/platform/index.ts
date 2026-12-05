import { createScheduleStorage, type ScheduleStorage } from '@/data/scheduleStorage'
import { authService } from './authService'

let storage: ScheduleStorage | null = null

export function scheduleStorage(): ScheduleStorage {
  if (!storage) storage = createScheduleStorage(() => authService.getCurrentUser()?.uid ?? '')
  return storage
}

export { authService, passwordError, mapAuthError } from './authService'
export { notifier } from './notifier'
export { linkOpener, mapsUrl } from './linkOpener'
export { fileIO } from './fileIO'
export { listenHardwareBack } from './nativeBack'
export { isNativePlatform } from './notifier'
