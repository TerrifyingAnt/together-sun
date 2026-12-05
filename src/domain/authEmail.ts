export const MIN_PASSWORD_LENGTH = 12

export function loginToEmail(login: string, domain: string): string {
  const trimmed = login.trim()
  if (trimmed.includes('@')) return trimmed
  return `${trimmed}@${domain.trim()}`
}

export function isTechnicalEmail(email: string, domain: string): boolean {
  const host = domain.trim().toLowerCase()
  if (!host) return false
  return email.trim().toLowerCase().endsWith(`@${host}`)
}
