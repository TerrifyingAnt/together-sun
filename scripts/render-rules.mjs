import { readFileSync, writeFileSync } from 'node:fs'

const uid1 = process.env.UID_1?.trim() ?? ''
const uid2 = process.env.UID_2?.trim() ?? ''
const uidPattern = /^[A-Za-z0-9]{8,128}$/

if (!uidPattern.test(uid1) || !uidPattern.test(uid2) || uid1 === uid2) {
  console.error('Задайте разные UID_1 и UID_2 (латиница и цифры, как в Firebase Authentication).')
  process.exit(1)
}

const template = readFileSync(new URL('../firestore.rules.template', import.meta.url), 'utf8')
if (!template.includes('__UID_1__') || !template.includes('__UID_2__')) {
  console.error('В шаблоне нет плейсхолдеров __UID_1__ и __UID_2__.')
  process.exit(1)
}

const rules = template.replaceAll('__UID_1__', uid1).replaceAll('__UID_2__', uid2)
writeFileSync(new URL('../firestore.rules', import.meta.url), rules)
console.log('firestore.rules готов. Его нет в git. Вставьте в консоль или выполните firebase deploy --only firestore:rules')
