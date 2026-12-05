import { readFileSync } from 'node:fs'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'

const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT || 'service-account.json'
const file = process.env.PLACES_SEED || 'places_seed.json'
const places = JSON.parse(readFileSync(file, 'utf8'))
if (!Array.isArray(places)) {
  console.error('places_seed.json должен быть массивом')
  process.exit(1)
}

const service = JSON.parse(readFileSync(keyPath, 'utf8'))
initializeApp({ credential: cert(service) })
const db = getFirestore()
const base = Date.now()

for (let index = 0; index < places.length; index += 1) {
  const place = places[index]
  const { id, ...rest } = place
  if (!id || !rest.title) {
    console.error('У места нет id или title')
    process.exit(1)
  }
  await db.collection('places').doc(String(id)).set({
    ...rest,
    createdAt: Timestamp.fromMillis(base + index * 1000),
  })
  console.log(id)
}

console.log(`Записано мест: ${places.length}`)
