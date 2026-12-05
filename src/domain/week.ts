import { addDays, dayIndexMonday, isoDate, parseIsoDate } from './time'

/** weekNo = floor((date − weekOneStartDate) / 7) mod 2 + 1 */
export function weekNumber(date: Date, weekOneStartDate: string): 1 | 2 | null {
  const start = parseIsoDate(weekOneStartDate)
  if (!start) return null
  const utc = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate())
  const days = Math.floor((utc(date) - utc(start)) / 86_400_000)
  const weeks = Math.floor(days / 7)
  const mod = ((weeks % 2) + 2) % 2
  return (mod + 1) as 1 | 2
}

/** Monday from which the two-week cycle makes `today` fall on `week`. */
export function weekOneStartForToday(today: Date, week: 1 | 2): string {
  const thisMonday = addDays(today, -dayIndexMonday(today))
  const start = week === 1 ? thisMonday : addDays(thisMonday, -7)
  return isoDate(start)
}
