import { readFileSync } from 'node:fs'
import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT || 'service-account.json'
const domain = (process.env.AUTH_EMAIL_DOMAIN || 'app.local').trim()
const pairs = [
  { email: process.env.USER1_EMAIL, login: process.env.USER1_LOGIN, password: process.env.USER1_PASSWORD },
  { email: process.env.USER2_EMAIL, login: process.env.USER2_LOGIN, password: process.env.USER2_PASSWORD },
]

let service
try {
  service = JSON.parse(readFileSync(keyPath, 'utf8'))
} catch {
  console.error(`Не читается ключ сервисного аккаунта: ${keyPath}`)
  process.exit(1)
}

initializeApp({ credential: cert(service) })
const auth = getAuth()

for (const pair of pairs) {
  const email = (pair.email || (pair.login ? `${pair.login}@${domain}` : '')).trim()
  const password = pair.password ?? ''
  if (!email || password.length < 12) {
    console.error('Для каждого пользователя нужен email или логин и пароль не короче 12 символов.')
    console.error('Переменные: USER1_LOGIN, USER1_PASSWORD, USER2_LOGIN, USER2_PASSWORD, AUTH_EMAIL_DOMAIN')
    process.exit(1)
  }
  try {
    const created = await auth.createUser({ email, password })
    console.log(`${email} ${created.uid}`)
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : ''
    if (code === 'auth/email-already-exists') {
      const existing = await auth.getUserByEmail(email)
      console.log(`${email} ${existing.uid} (уже есть)`)
    } else {
      throw error
    }
  }
}

console.log('Дальше: Authentication → Settings → User actions → выключите самостоятельное создание аккаунтов.')
console.log('Подставьте напечатанные uid в UID_1 и UID_2 и выполните npm run rules:render')
