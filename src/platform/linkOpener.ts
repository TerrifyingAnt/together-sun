import { Browser } from '@capacitor/browser'
import { isNativePlatform } from './notifier'

export function mapsUrl(place: { lat: number | null; lng: number | null; address: string; title: string }): string {
  if (place.lat !== null && place.lng !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`
  }
  const query = place.address || place.title
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export const linkOpener = {
  async open(url: string): Promise<void> {
    if (isNativePlatform()) {
      await Browser.open({ url })
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  },
}
