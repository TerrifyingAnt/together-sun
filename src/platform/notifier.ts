import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform()
}

type ToastHandler = (message: string) => void
let toastHandler: ToastHandler = () => undefined

export function registerToast(handler: ToastHandler): void {
  toastHandler = handler
}

export function toast(message: string): void {
  toastHandler(message)
}

function notificationId(seed: string): number {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) | 0
  return Math.abs(hash % 100000) + 1
}

export const notifier = {
  toast,
  async notify(title: string, body: string): Promise<void> {
    toast(body)
    if (isNativePlatform()) {
      const permission = await LocalNotifications.requestPermissions()
      if (permission.display !== 'granted') return
      await LocalNotifications.schedule({
        notifications: [
          {
            id: notificationId(`${title}:${body}`),
            title,
            body,
            schedule: { at: new Date(Date.now() + 800) },
          },
        ],
      })
      return
    }
    if (typeof Notification === 'undefined') return
    if (Notification.permission === 'granted') new Notification(title, { body })
  },
  async requestPermission(): Promise<boolean> {
    if (isNativePlatform()) {
      const permission = await LocalNotifications.requestPermissions()
      return permission.display === 'granted'
    }
    if (typeof Notification === 'undefined') return false
    const result = await Notification.requestPermission()
    return result === 'granted'
  },
}
