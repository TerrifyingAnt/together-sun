import { readFileSync } from 'node:fs'
import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { collection, deleteDoc, doc, getDocs, getFirestore, setDoc, Timestamp } from 'firebase/firestore'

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

const existing = await getDocs(collection(db, 'places'))
for (const item of existing.docs) {
  if (!places.some((place) => place.id === item.id)) await deleteDoc(item.ref)
}

const base = Date.parse('2026-12-06T00:00:00+03:00')
for (let index = 0; index < places.length; index += 1) {
  const { id, ...rest } = places[index]
  await setDoc(doc(db, 'places', id), {
    ...rest,
    createdAt: Timestamp.fromMillis(base + index * 1000),
  })
  console.log(id)
}

await setDoc(doc(db, 'config', 'app'), { placesFoundOn: '2026-12-06' }, { merge: true })
console.log(`places ${places.length}`)
await auth.signOut()
process.exit(0)
