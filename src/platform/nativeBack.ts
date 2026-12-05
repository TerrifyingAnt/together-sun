import { App } from '@capacitor/app'
import { isNativePlatform } from './notifier'

export function listenHardwareBack(onBack: () => boolean): () => void {
  if (!isNativePlatform()) return () => undefined
  let remove = () => undefined
  void App.addListener('backButton', () => {
    if (!onBack()) void App.exitApp()
  }).then((handle) => {
    remove = () => {
      void handle.remove()
    }
  })
  return () => remove()
}
