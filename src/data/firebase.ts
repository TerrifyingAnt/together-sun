import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'
import { firebaseConfig } from '@/env'

let auth: Auth | null = null
let db: Firestore | null = null

function useEmulators(): boolean {
  return import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'
}

export function firebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp()
  return initializeApp(firebaseConfig())
}

export function firebaseAuth(): Auth {
  if (auth) return auth
  const app = firebaseApp()
  try {
    auth = initializeAuth(app, { persistence: indexedDBLocalPersistence })
  } catch {
    auth = getAuth(app)
  }
  if (useEmulators()) {
    const url = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL || 'http://127.0.0.1:9099'
    try {
      connectAuthEmulator(auth, url, { disableWarnings: true })
    } catch {
      /* already connected */
    }
  }
  return auth
}

export function firestore(): Firestore {
  if (db) return db
  const app = firebaseApp()
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  } catch {
    try {
      db = initializeFirestore(app, { localCache: persistentLocalCache() })
    } catch {
      db = getFirestore(app)
    }
  }
  if (useEmulators()) {
    const host = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST || '127.0.0.1'
    const port = Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT || 8080)
    try {
      connectFirestoreEmulator(db, host, port)
    } catch {
      /* already connected */
    }
  }
  return db
}

export function errorCode(error: unknown): string {
  if (typeof error === 'object' && error && 'code' in error && typeof error.code === 'string') {
    return error.code
  }
  return ''
}

export function isPermissionDenied(error: unknown): boolean {
  return errorCode(error) === 'permission-denied'
}
