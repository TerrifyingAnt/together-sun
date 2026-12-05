export type WeekId = 1 | 2
export type OwnerId = 'С' | 'А'
export type IntervalStatus = 'busy' | 'maybe'

export interface BusyInterval {
  startMin: number
  endMin: number
  status: IntervalStatus
  label: string
}

export interface ScheduleColumn {
  index: number
  rawLabel: string
  label: string
  week: WeekId
  owner: OwnerId
  dayIndex: number
  dayName: string
  intervals: BusyInterval[]
}

export type ParseWarning =
  | { code: 'bad-time'; row: number; value: string }
  | { code: 'bad-label'; col: number; value: string }
  | { code: 'unknown-day'; col: number; value: string }
  | { code: 'orphan-end'; time: string; label: string }
  | { code: 'inverted-block'; time: string; label: string }
  | { code: 'duplicate-time'; time: string }
  | { code: 'not-four'; count: number }

export interface ParseResult {
  title: string
  dayHeaders: string[]
  colLabels: string[]
  columnDayIndexes: number[]
  times: string[]
  columns: ScheduleColumn[]
  cells: Record<string, string>
  warnings: ParseWarning[]
  rowCount: number
  colCount: number
}

export interface ScheduleMeta {
  title: string
  dayHeaders: string[]
  colLabels: string[]
  columnDayIndexes: number[]
  times: string[]
  updatedAt: number | null
  updatedBy: string
}

export interface ScheduleDocument {
  meta: ScheduleMeta
  cells: Record<string, string>
}

export const DAY_HEADERS = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
] as const

export const MAX_SCHEDULE_BYTES = 800_000
