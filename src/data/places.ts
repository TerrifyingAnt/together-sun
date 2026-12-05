import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
  doc,
  getDoc,
} from 'firebase/firestore'
import { asMillis, mapMatch, mapPlace, type MatchDoc, type Place } from './models'
import { firestore } from './firebase'
import { ensureMatch } from './social'

const PAGE = 20

export interface PlacePage {
  places: Place[]
  cursor: QueryDocumentSnapshot | null
  hasMore: boolean
}

export async function fetchPlacesPage(cursor: QueryDocumentSnapshot | null): Promise<PlacePage> {
  const base = query(collection(firestore(), 'places'), orderBy('createdAt', 'asc'), limit(PAGE))
  const snap = await getDocs(cursor ? query(base, startAfter(cursor)) : base)
  return {
    places: snap.docs.map((item) => mapPlace(item.id, item.data())),
    cursor: snap.docs.at(-1) ?? null,
    hasMore: snap.docs.length === PAGE,
  }
}

export interface StoredSwipe {
  value: 'like' | 'dislike'
  ts: number
}

export async function fetchSwipeValues(uid: string): Promise<Record<string, StoredSwipe>> {
  const snap = await getDocs(collection(firestore(), 'users', uid, 'swipes'))
  const values: Record<string, StoredSwipe> = {}
  snap.forEach((item) => {
    const value = item.data().value
    if (value === 'like' || value === 'dislike') values[item.id] = { value, ts: asMillis(item.data().ts) ?? 0 }
  })
  return values
}

export async function fetchPlace(placeId: string): Promise<Place | null> {
  const snap = await getDoc(doc(firestore(), 'places', placeId))
  return snap.exists() ? mapPlace(placeId, snap.data()) : null
}

export function matchesQuery(uid: string) {
  return query(collection(firestore(), 'matches'), where('userIds', 'array-contains', uid))
}

export async function reconcileLikes(uid: string, partnerUid: string): Promise<void> {
  const likes = await getDocs(
    query(collection(firestore(), 'users', uid, 'swipes'), where('value', '==', 'like')),
  )
  const partnerLikes = await getDocs(
    query(collection(firestore(), 'users', partnerUid, 'swipes'), where('value', '==', 'like')),
  )
  const partnerIds = new Set(partnerLikes.docs.map((item) => item.id))
  for (const item of likes.docs) {
    if (partnerIds.has(item.id)) await ensureMatch(uid, partnerUid, item.id)
  }
}

export function mapMatchSnapshot(id: string, data: unknown): MatchDoc {
  return mapMatch(id, data)
}
