import { useMemo } from 'react'
import { advise } from '../core/advice'
import type { Chart, Issue } from '../core/chart'

/** One line on how the chart is doing: what a gesture could not do, then wrong counts, then advice. */
export function ChartStatus({ chart, issues, problem }: { chart: Chart; issues: Issue[]; problem?: string }) {
  const { floats, crowded } = useMemo(() => advise(chart), [chart])
  const [first] = issues
  if (problem) return <p role="status">{problem}</p>
  if (first) {
    const others = issues.length - 1
    return (
      <p role="status">
        <strong>Ferro {first.row + 1}.</strong> {first.message}
        {others > 0 && ` (${others} ${others === 1 ? 'altro avviso' : 'altri avvisi'})`}
      </p>
    )
  }
  return (
    <p role="status">
      {floats || crowded ? 'Tutti i ferri tornano.' : 'Tutti i ferri tornano: lo schema si può lavorare.'}
      {floats && (
        <>
          {' '}
          <strong>
            Fili lunghi sul retro in {floats.rows} {floats.rows === 1 ? 'ferro' : 'ferri'}
          </strong>
          , fino a {floats.longest} maglie (ferro {floats.row + 1}).
        </>
      )}
      {crowded && (
        <>
          {' '}
          <strong>Più di due fili</strong> in {crowded.rows} {crowded.rows === 1 ? 'ferro' : 'ferri'}.
        </>
      )}
    </p>
  )
}
