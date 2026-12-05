import { readFileSync, writeFileSync } from 'node:fs'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, getDocs, getFirestore, setDoc, Timestamp } from 'firebase/firestore'
import { upcomingVisits } from '../src/domain/places/visits.ts'

function readEnv(file) {
  const values = {}
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index === -1) continue
    values[trimmed.slice(0, index)] = trimmed.slice(index + 1)
  }
  return values
}

const web = readEnv(new URL('../.env', import.meta.url))
const local = readEnv(new URL('../.env.local', import.meta.url))
const places = JSON.parse(readFileSync(new URL('../places_moscow.json', import.meta.url), 'utf8'))

const app = initializeApp({
  apiKey: web.VITE_FIREBASE_API_KEY,
  authDomain: web.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: web.VITE_FIREBASE_PROJECT_ID,
  appId: web.VITE_FIREBASE_APP_ID,
})
const auth = getAuth(app)
await signInWithEmailAndPassword(auth, local.USER1_EMAIL, local.USER1_PASSWORD)
const db = getFirestore(app)

const configSnap = await getDoc(doc(db, 'config', 'app'))
const weekOneStartDate = String(configSnap.data()?.weekOneStartDate || '2026-01-05')
const from = new Date()
from.setHours(0, 0, 0, 0)
const stamped = places.map((place) => ({
  ...place,
  visits: upcomingVisits(place.id, weekOneStartDate, from, 14),
}))
writeFileSync(new URL('../places_moscow.json', import.meta.url), `${JSON.stringify(stamped, null, 2)}\n`)

const existing = await getDocs(collection(db, 'places'))
for (const item of existing.docs) {
  if (!stamped.some((place) => place.id === item.id)) await deleteDoc(item.ref)
}

const base = Date.parse('2026-12-06T00:00:00+03:00')
for (let index = 0; index < stamped.length; index += 1) {
  const { id, ...rest } = stamped[index]
  await setDoc(doc(db, 'places', id), {
    ...rest,
    createdAt: Timestamp.fromMillis(base + index * 1000),
  })
  console.log(id, rest.visits[0] ? `${rest.visits[0].date} ${rest.visits[0].start}-${rest.visits[0].end}` : 'нет окон')
}

await setDoc(doc(db, 'config', 'app'), { placesFoundOn: '2026-12-06' }, { merge: true })
console.log(`places ${places.length}`)
await auth.signOut()
process.exit(0)
