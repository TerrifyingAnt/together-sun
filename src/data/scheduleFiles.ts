import { cellKey } from '@/domain/schedule/labels'
import { coerceGrid } from '@/domain/time'
import { gridFromDocument } from '@/domain/schedule/grid'
import type { ScheduleDocument } from '@/domain/schedule/types'

export async function rowsFromFile(name: string, bytes: Uint8Array): Promise<string[][]> {
  const lower = name.toLowerCase()
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const XLSX = await import('xlsx')
    const book = XLSX.read(bytes, { type: 'array' })
    const nameSheet = book.SheetNames[0]
    if (!nameSheet) return []
    const sheet = book.Sheets[nameSheet]
    if (!sheet) return []
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' })
    return coerceGrid(rows)
  }
  const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
  const papa = await import('papaparse')
  const delimiter = lower.endsWith('.tsv') ? '\t' : ''
  const parsed = papa.parse<string[]>(text, {
    delimiter: delimiter || undefined,
    skipEmptyLines: false,
  })
  return coerceGrid(parsed.data)
}

export async function scheduleToXlsx(doc: ScheduleDocument): Promise<Uint8Array> {
  const XLSX = await import('xlsx')
  const sheet = XLSX.utils.aoa_to_sheet(gridFromDocument(doc))
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Расписание')
  const out = XLSX.write(book, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer | Uint8Array
  return out instanceof Uint8Array ? out : new Uint8Array(out)
}

export async function scheduleToCsv(doc: ScheduleDocument): Promise<Uint8Array> {
  const papa = await import('papaparse')
  const csv = papa.unparse(gridFromDocument(doc))
  return new TextEncoder().encode(`\uFEFF${csv}`)
}

export function displayedDocument(
  doc: ScheduleDocument,
  overlay: Record<string, string | null>,
): ScheduleDocument {
  const cells = { ...doc.cells }
  for (const [key, value] of Object.entries(overlay)) {
    if (value === null || !value.trim()) delete cells[key]
    else cells[key] = value
  }
  return { ...doc, cells }
}

export { cellKey }
