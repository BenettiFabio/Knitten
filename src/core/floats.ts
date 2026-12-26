import { chartWidth, colorAt, type Chart } from './chart'

/** Longest strand that is usually left loose on the back. */
export const LOOSE_FLOAT = 5

/** A yarn passing behind the stitches of other colours, between two stitches of its own. */
export interface Float {
  from: number
  /** Beyond the width of the chart when it reaches the next repeat. */
  to: number
  color: number
  /** Stitches it passes behind. */
  length: number
}

/** Strands left on the back of one row. With `repeats`, the last stitch is joined to the first of the next repeat. */
export function rowFloats(chart: Chart, row: number, repeats = false): Float[] {
  const width = chartWidth(chart)
  const cells = chart.rows[row]!.flatMap((id, col) => (id === 'none' ? [] : [{ col, color: colorAt(chart, row, col) }]))
  const last = new Map<number, number>()
  const floats: Float[] = []
  for (const { col, color } of repeats ? [...cells, ...cells.map((c) => ({ ...c, col: c.col + width }))] : cells) {
    const from = last.get(color)
    // Past the edge, only what starts in this repeat: the rest is the same again.
    if (from !== undefined && from < width && col - from > 1) {
      const between = (c: { col: number }) => c.col > from && c.col < col
      const length = cells.filter((c) => between(c) || between({ col: c.col + width })).length
      if (length) floats.push({ from, to: col, color, length })
    }
    last.set(color, col)
  }
  return floats
}
