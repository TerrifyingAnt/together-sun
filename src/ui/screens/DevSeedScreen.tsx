import { useState } from 'react'
import { Link } from 'react-router-dom'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import seed from '../../../places_seed.json'
import { isPermissionDenied, firestore } from '@/data/firebase'
import { fill, ru } from '@/i18n/ru'
import { fileIO } from '@/platform'
import { Button, Screen } from '../primitives'

interface SeedPlace {
  id: string
  title: string
  description?: string
  category?: string
  address?: string
  lat?: number
  lng?: number
  photoUrl?: string
  priceLevel?: number
  tags?: string[]
}

function isSeed(value: unknown): value is SeedPlace[] {
  return Array.isArray(value) && value.every((item) => item && typeof item === 'object' && 'id' in item && 'title' in item)
}

export function DevSeedScreen() {
  const [places, setPlaces] = useState<SeedPlace[] | null>(null)
  const [message, setMessage] = useState('')

  async function loadBundled() {
    setPlaces(isSeed(seed) ? seed : null)
    setMessage(isSeed(seed) ? '' : ru.dev.invalid)
  }

  async function loadFile() {
    const file = await fileIO.pick('application/json,.json')
    if (!file) return
    try {
      const parsed = JSON.parse(new TextDecoder().decode(file.bytes)) as unknown
      if (!isSeed(parsed)) {
        setPlaces(null)
        setMessage(ru.dev.invalid)
        return
      }
      setPlaces(parsed)
      setMessage('')
    } catch {
      setMessage(ru.dev.invalid)
    }
  }

  async function write() {
    if (!places) return
    try {
      const batch = writeBatch(firestore())
      places.forEach((place, index) => {
        const { id, ...rest } = place
        batch.set(doc(firestore(), 'places', id), {
          ...rest,
          createdAt: serverTimestamp(),
          order: index,
        })
      })
      await batch.commit()
      setMessage(fill(ru.dev.ok, { count: places.length }))
    } catch (error) {
      setMessage(isPermissionDenied(error) ? ru.dev.denied : ru.errors.generic)
    }
  }

  return (
    <Screen>
      <Link to="/settings" className="text-sm font-semibold text-muted">
        {ru.back}
      </Link>
      <h1 className="mt-2 font-display text-3xl">{ru.dev.title}</h1>
      <p className="mt-3 text-sm text-muted">{ru.dev.hint}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => void loadBundled()}>{ru.dev.bundled}</Button>
        <Button tone="ghost" onClick={() => void loadFile()}>
          {ru.import.pick}
        </Button>
      </div>
      {places ? <p className="mt-4 text-sm">{places.length}</p> : null}
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      <Button className="mt-4" disabled={!places} onClick={() => void write()}>
        {ru.dev.try}
      </Button>
    </Screen>
  )
}
