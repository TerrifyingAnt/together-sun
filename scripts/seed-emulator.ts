import { readFileSync } from 'node:fs'
import { documentFromParse } from '../src/domain/schedule/grid'
import { parseSchedule } from '../src/domain/schedule/parse'
import places from '../places_seed.json'

const authUrl = process.env.SEED_AUTH_URL ?? 'http://127.0.0.1:9099'
const firestoreUrl = process.env.SEED_FIRESTORE_URL ?? 'http://127.0.0.1:8080'
const project = process.env.SEED_PROJECT ?? 'demo-vdvoem'
const password = process.env.SEED_PASSWORD ?? 'vdvoem-local-pass'
const domain = 'app.local'

const accounts = [
  { login: 's', letter: 'С' as const, name: 'С' },
  { login: 'a', letter: 'А' as const, name: 'А' },
]

type Json = Record<string, unknown>

function field(input: unknown): Json {
  if (input instanceof Date) return { timestampValue: input.toISOString() }
  if (typeof input === 'string') return { stringValue: input }
  if (typeof input === 'boolean') return { booleanValue: input }
  if (typeof input === 'number') {
    return Number.isInteger(input) ? { integerValue: String(input) } : { doubleValue: input }
  }
  if (Array.isArray(input)) return { arrayValue: { values: input.map(field) } }
  if (input && typeof input === 'object') {
    const fields: Json = {}
    for (const [key, item] of Object.entries(input as Json)) fields[key] = field(item)
    return { mapValue: { fields } }
  }
  return { nullValue: null }
}

function fieldsOf(data: Json): Json {
  const fields: Json = {}
  for (const [key, item] of Object.entries(data)) fields[key] = field(item)
  return fields
}

async function waitForAuth(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(authUrl)
      if (response.status < 500) return
    } catch {
      /* emulator is still booting */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error('Эмулятор Auth не ответил')
}

async function ensureUser(email: string): Promise<string> {
  const signUp = await fetch(
    `${authUrl}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  )
  const created = (await signUp.json()) as { localId?: string; error?: { message?: string } }
  if (signUp.ok && created.localId) return created.localId
  if (!created.error?.message?.includes('EMAIL_EXISTS')) {
    throw new Error(`Не создан ${email}: ${JSON.stringify(created)}`)
  }
  const signIn = await fetch(
    `${authUrl}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  )
  const signed = (await signIn.json()) as { localId?: string }
  if (!signIn.ok || !signed.localId) throw new Error(`Не вошли как ${email}`)
  return signed.localId
}

async function writeDoc(path: string, data: Json): Promise<void> {
  const url = `${firestoreUrl}/v1/projects/${project}/databases/(default)/documents/${path}`
  const body = JSON.stringify({ fields: fieldsOf(data) })
  const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }
  const patched = await fetch(url, { method: 'PATCH', headers, body })
  if (patched.ok) return
  if (patched.status !== 404) throw new Error(await patched.text())
  const parts = path.split('/')
  const id = parts.pop()
  const parent = parts.join('/')
  const created = await fetch(
    `${firestoreUrl}/v1/projects/${project}/databases/(default)/documents/${parent}?documentId=${id}`,
    { method: 'POST', headers, body },
  )
  if (!created.ok) throw new Error(await created.text())
}

async function main(): Promise<void> {
  await waitForAuth()
  const people = []
  for (const account of accounts) {
    const uid = await ensureUser(`${account.login}@${domain}`)
    people.push({ ...account, uid })
    await writeDoc(`users/${uid}`, { displayName: account.name, createdAt: new Date() })
    console.log(`${account.login}@${domain} ${uid}`)
  }

  const columnOwners: Json = {}
  const displayNames: Json = {}
  for (const person of people) {
    columnOwners[person.uid] = person.letter
    displayNames[person.uid] = person.name
  }
  await writeDoc('config/app', {
    weekOneStartDate: '2026-01-05',
    columnOwners,
    displayNames,
    dayWindow: { start: '09:00', end: '23:00' },
    minMeetingMinutes: 90,
  })

  const list = places as Array<Json & { id: string }>
  for (let index = 0; index < list.length; index += 1) {
    const { id, ...rest } = list[index]!
    await writeDoc(`places/${id}`, {
      ...rest,
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
    })
  }

  const text = readFileSync(new URL('../tests/fixtures/schedule.tsv', import.meta.url), 'utf8')
  const grid = text
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split(/\r?\n/)
    .map((line) => line.split('\t'))
  const schedule = documentFromParse(parseSchedule(grid))
  await writeDoc('schedule/main', {
    meta: {
      title: schedule.meta.title,
      dayHeaders: schedule.meta.dayHeaders,
      colLabels: schedule.meta.colLabels,
      columnDayIndexes: schedule.meta.columnDayIndexes,
      times: schedule.meta.times,
      updatedBy: people[0]?.uid ?? '',
    },
    cells: schedule.cells,
  })
  console.log(`Мест: ${list.length}, строк расписания: ${schedule.meta.times.length}`)
  console.log('Логин s или a, пароль vdvoem-local-pass')
}

await main()
