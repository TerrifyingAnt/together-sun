import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
  type User,
} from 'firebase/auth'
import { MIN_PASSWORD_LENGTH, loginToEmail } from '@/domain/authEmail'
import { authEmailDomain } from '@/env'
import { errorCode, firebaseAuth } from '@/data/firebase'
import { ru } from '@/i18n/ru'

export interface CurrentUser {
  uid: string
  email: string
}

export function mapAuthError(error: unknown): string {
  switch (errorCode(error)) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
    case 'auth/invalid-login-credentials':
      return ru.auth.badCredentials
    case 'auth/too-many-requests':
      return ru.auth.tooMany
    case 'auth/network-request-failed':
      return ru.auth.offline
    case 'auth/requires-recent-login':
      return ru.settings.recentLogin
    case 'auth/weak-password':
      return ru.settings.weak
    default:
      return ru.auth.generic
  }
}

function toCurrent(user: User | null): CurrentUser | null {
  if (!user?.email) return null
  return { uid: user.uid, email: user.email }
}

export const authService = {
  async signIn(login: string, password: string): Promise<CurrentUser> {
    const domain = authEmailDomain()
    if (!login.trim().includes('@') && !domain) throw new Error('missing-domain')
    const email = loginToEmail(login, domain)
    const cred = await signInWithEmailAndPassword(firebaseAuth(), email, password)
    const current = toCurrent(cred.user)
    if (!current) throw new Error('no-email')
    return current
  },
  async signOut(): Promise<void> {
    await firebaseSignOut(firebaseAuth())
  },
  getCurrentUser(): CurrentUser | null {
    return toCurrent(firebaseAuth().currentUser)
  },
  onAuthChanged(listener: (user: CurrentUser | null) => void): () => void {
    return onAuthStateChanged(firebaseAuth(), (user) => listener(toCurrent(user)))
  },
  async changePassword(currentPassword: string, nextPassword: string): Promise<void> {
    if (nextPassword.length < MIN_PASSWORD_LENGTH) throw new Error('short-password')
    const user = firebaseAuth().currentUser
    if (!user?.email) throw new Error('no-user')
    const credential = EmailAuthProvider.credential(user.email, currentPassword)
    await reauthenticateWithCredential(user, credential)
    await updatePassword(user, nextPassword)
  },
  async sendReset(): Promise<void> {
    const user = firebaseAuth().currentUser
    if (!user?.email) throw new Error('no-user')
    await sendPasswordResetEmail(firebaseAuth(), user.email)
  },
}

export function passwordError(error: unknown): string {
  if (error instanceof Error && error.message === 'short-password') return ru.settings.passwordShort
  return mapAuthError(error)
}
