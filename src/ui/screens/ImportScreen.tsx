import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ScheduleTooLargeError } from '@/data/scheduleStorage'
import { rowsFromFile } from '@/data/scheduleFiles'
import { documentFromParse } from '@/domain/schedule/grid'
import { parseSchedule } from '@/domain/schedule/parse'
import type { ParseResult } from '@/domain/schedule/types'
import { fill, ru } from '@/i18n/ru'
import { fileIO, notifier, scheduleStorage } from '@/platform'
import { warningText } from '../format'
import { Button, Screen } from '../primitives'

export function ImportScreen() {
  const [parsed, setParsed] = useState<ParseResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function pick() {
    setError('')
    const file = await fileIO.pick('.xlsx,.xls,.csv,.tsv,text/csv,text/tab-separated-values')
    if (!file) return
    try {
      const rows = await rowsFromFile(file.name, file.bytes)
      const result = parseSchedule(rows)
      if (result.times.length === 0) {
        setParsed(null)
        setError(ru.import.needRows)
        return
      }
      setParsed(result)
    } catch {
      setParsed(null)
      setError(ru.import.badFile)
    }
  }

  async function commit() {
    if (!parsed) return
    setBusy(true)
    try {
      await scheduleStorage().replaceAll(documentFromParse(parsed), { backup: true })
      notifier.toast(ru.import.done)
      setParsed(null)
    } catch (reason) {
      setError(reason instanceof ScheduleTooLargeError ? ru.import.tooBig : ru.import.badFile)
    } finally {
      setBusy(false)
    }
  }

  const intervalCount = parsed?.columns.reduce((sum, column) => sum + column.intervals.length, 0) ?? 0

  return (
    <Screen>
      <Link to="/schedule" className="text-sm font-semibold text-muted">
        {ru.back}
      </Link>
      <h1 className="mt-2 font-display text-3xl">{ru.import.title}</h1>
      <Button className="mt-5" onClick={() => void pick()}>
        {ru.import.pick}
      </Button>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {parsed ? (
        <div className="mt-5 space-y-3 rounded-3xl bg-card p-5 shadow-card">
          <h2 className="font-display text-2xl">{ru.import.preview}</h2>
          <p>{fill(ru.import.rows, { count: parsed.rowCount })}</p>
          <p>{fill(ru.import.cols, { count: parsed.colCount })}</p>
          <p>{fill(ru.import.days, { list: parsed.dayHeaders.join(', ') })}</p>
          <p>{fill(ru.import.labels, { list: [...new Set(parsed.colLabels)].join(', ') })}</p>
          <p>{fill(ru.import.intervals, { count: intervalCount })}</p>
          <h3 className="font-semibold">{ru.import.warnings}</h3>
          {parsed.warnings.length === 0 ? <p className="text-sm text-muted">{ru.import.noWarnings}</p> : null}
          <ul className="space-y-1 text-sm">
            {parsed.warnings.map((warning, index) => (
              <li key={index}>{warningText(warning)}</li>
            ))}
          </ul>
          <Button disabled={busy} onClick={() => void commit()}>
            {ru.import.replace}
          </Button>
        </div>
      ) : null}
    </Screen>
  )
}
