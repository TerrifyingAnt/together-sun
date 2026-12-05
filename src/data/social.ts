import {
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { shouldCreateMatch, statusAfterBothLikes, type MatchStatus } from '@/domain/match/logic'
import { isSwipeValue, mapConfig, mapMatch, type AppConfig, type MatchDoc } from './models'
import { firestore } from './firebase'

export async function fetchConfig(): Promise<AppConfig | null> {
  const snap = await getDoc(doc(firestore(), 'config', 'app'))
  return snap.exists() ? mapConfig(snap.data()) : null
}

export function subscribeConfig(onChange: (config: AppConfig | null) => void): Unsubscribe {
  return onSnapshot(doc(firestore(), 'config', 'app'), (snap) => {
    onChange(snap.exists() ? mapConfig(snap.data()) : null)
  })
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await setDoc(doc(firestore(), 'config', 'app'), config, { merge: true })
}

export async function ensureUserDoc(uid: string, displayName: string): Promise<void> {
  const ref = doc(firestore(), 'users', uid)
  const snap = await getDoc(ref)
  if (snap.exists()) return
  await setDoc(ref, { displayName, createdAt: serverTimestamp() })
}

export async function updateDisplayName(uid: string, displayName: string): Promise<void> {
  await setDoc(doc(firestore(), 'users', uid), { displayName }, { merge: true })
}

export async function writeSwipe(uid: string, placeId: string, value: 'like' | 'dislike'): Promise<void> {
  await setDoc(doc(firestore(), 'users', uid, 'swipes', placeId), { value, ts: serverTimestamp() })
}

export async function deleteSwipe(uid: string, placeId: string): Promise<void> {
  await deleteDoc(doc(firestore(), 'users', uid, 'swipes', placeId))
}

export async function ensureMatch(
  uid: string,
  partnerUid: string,
  placeId: string,
): Promise<'created' | 'exists' | 'no'> {
  const db = firestore()
  return runTransaction(db, async (tx) => {
    const mineRef = doc(db, 'users', uid, 'swipes', placeId)
    const theirsRef = doc(db, 'users', partnerUid, 'swipes', placeId)
    const matchRef = doc(db, 'matches', placeId)
    const mine = await tx.get(mineRef)
    const theirs = await tx.get(theirsRef)
    const rawMine = mine.data()?.value
    const rawTheirs = theirs.data()?.value
    const mineValue = isSwipeValue(rawMine) ? { value: rawMine } : null
    const theirValue = isSwipeValue(rawTheirs) ? { value: rawTheirs } : null
    if (!shouldCreateMatch(mineValue, theirValue)) return 'no'
    const existing = await tx.get(matchRef)
    const userIds = [uid, partnerUid].sort()
    if (!existing.exists()) {
      tx.set(matchRef, { placeId, userIds, createdAt: serverTimestamp(), status: 'proposed' })
      return 'created'
    }
    const current = mapMatch(placeId, existing.data()).status
    const next = statusAfterBothLikes(current)
    if (next !== current) tx.update(matchRef, { status: next, plannedSlot: deleteField() })
    return 'exists'
  })
}

export async function readMatch(placeId: string): Promise<MatchDoc | null> {
  const snap = await getDoc(doc(firestore(), 'matches', placeId))
  return snap.exists() ? mapMatch(placeId, snap.data()) : null
}

export async function setMatchStatus(
  placeId: string,
  status: MatchStatus,
  plannedSlot?: { date: string; start: string; end: string } | null,
): Promise<void> {
  const payload: Record<string, unknown> = { status }
  if (plannedSlot) payload.plannedSlot = plannedSlot
  if (plannedSlot === null) payload.plannedSlot = deleteField()
  await updateDoc(doc(firestore(), 'matches', placeId), payload)
}

export async function deleteProposedMatch(placeId: string): Promise<void> {
  const ref = doc(firestore(), 'matches', placeId)
  const snap = await getDoc(ref)
  if (snap.exists() && snap.data().status === 'proposed') await deleteDoc(ref)
}
