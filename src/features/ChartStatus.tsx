import { useMemo } from 'react'
import { advise } from '../core/advice'
import { rowTerms, type Chart, type Issue } from '../core/chart'

/** One line on how the chart is doing: what a gesture could not do, then wrong counts, then advice. */
export function ChartStatus({ chart, issues, problem }: { chart: Chart; issues: Issue[]; problem?: string }) {
  const { floats, crowded } = useMemo(() => advise(chart), [chart])
  const [first] = issues
  const { one, many, One, all } = rowTerms(chart)
  if (problem) return <p role="status">{problem}</p>
  if (first) {
    const others = issues.length - 1
    return (
      <p role="status">
        <strong>{One} {first.row + 1}.</strong> {first.message}
        {others > 0 && ` (${others} ${others === 1 ? 'altro avviso' : 'altri avvisi'})`}
      </p>
    )
  }
  return (
    <p role="status">
      {floats || crowded ? `${all}.` : `${all}: lo schema si può lavorare.`}
      {floats && (
        <>
          {' '}
          <strong>
            Fili lunghi sul retro in {floats.rows} {floats.rows === 1 ? one : many}
          </strong>
          , fino a {floats.longest} maglie ({one} {floats.row + 1}).
        </>
      )}
      {crowded && (
        <>
          {' '}
          <strong>Più di due fili</strong> in {crowded.rows} {crowded.rows === 1 ? one : many}.
        </>
      )}
    </p>
  )
}
