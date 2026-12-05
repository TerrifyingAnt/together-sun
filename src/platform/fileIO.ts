import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { isNativePlatform } from './notifier'

export interface PickedFile {
  name: string
  bytes: Uint8Array
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const size = 0x8000
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size))
  }
  return btoa(binary)
}

export function pickFile(accept: string): Promise<PickedFile | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) {
        resolve(null)
        return
      }
      void file.arrayBuffer().then((buffer) => {
        resolve({ name: file.name, bytes: new Uint8Array(buffer) })
      })
    }
    input.click()
  })
}

async function saveNative(name: string, bytes: Uint8Array): Promise<void> {
  const path = name.replace(/[^\w.\-а-яА-ЯёЁ]+/g, '_')
  await Filesystem.writeFile({
    path,
    data: bytesToBase64(bytes),
    directory: Directory.Cache,
  })
  const uri = await Filesystem.getUri({ path, directory: Directory.Cache })
  await Share.share({ title: name, url: uri.uri, dialogTitle: name })
}

function saveWeb(name: string, bytes: Uint8Array, mime: string): void {
  const blob = new Blob([Uint8Array.from(bytes)], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const fileIO = {
  pick: pickFile,
  async save(name: string, bytes: Uint8Array, mime: string): Promise<void> {
    if (isNativePlatform()) {
      await saveNative(name, bytes)
      return
    }
    saveWeb(name, bytes, mime)
  },
}
