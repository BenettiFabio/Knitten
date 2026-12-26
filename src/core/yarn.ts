import { chartWidth, colorAt, headOf, type Chart } from './chart'
import { stitch } from './stitches'
import { cropChart } from './clip'
import type { Gauge } from './gauge'

/** A swatch put on the scale, and how much a ball weighs. */
export interface Swatch {
  /** Centimetres. */
  width: number
  height: number
  grams: number
  ball: number
}

export const DEFAULT_SWATCH: Swatch = { width: 15, height: 15, grams: 12, ball: 50 }

/** Yarn carried behind a stitch of another colour, compared with working one. Rough: it depends on the hand. */
const FLOAT = 0.3
/** Swatches, joins and tails. */
const SPARE = 1.1

/** Tall crochet stitches take more yarn; a chain takes little. */
function appetite(cells: string[], col: number) {
  const head = headOf(cells, col)
  const { crochet } = stitch(cells[head]!)
  if (!crochet) return 1
  const look = crochet.fan?.[col - head] ?? crochet.look
  return look === 'ch' ? 0.4 : look === 'bobble' ? 6 : crochet.height
}

/** How much of each yarn an average stitch of the pattern takes, 1 being a plain stitch. */
export function yarnPerStitch(chart: Chart): number[] {
  const motif = chart.repeat ? cropChart(chart, chart.repeat) : chart
  const use = [0, ...(chart.accents ?? []).map(() => 0)]
  // Knitted swatches are plain; a crocheted one is worked in the pattern itself, so that is the unit.
  let whole = 0
  motif.rows.forEach((cells, row) => {
    const own = new Map<number, number>()
    cells.forEach((id, col) => {
      if (id === 'none') return
      const yarn = colorAt(motif, row, col)
      own.set(yarn, (own.get(yarn) ?? 0) + appetite(cells, col))
    })
    const width = [...own.values()].reduce((a, b) => a + b, 0)
    whole += width
    for (const [yarn, n] of own) use[yarn]! += n + (width - n) * FLOAT
  })
  return use.map((v) => v / Math.max(1, whole || chartWidth(motif)))
}

export interface YarnNeed {
  yarn: number
  grams: number
  balls: number
}

export function yarnNeeded(chart: Chart, gauge: Gauge, swatch: Swatch, stitches: number): YarnNeed[] {
  const inSwatch = ((swatch.width * gauge.stitches) / 10) * ((swatch.height * gauge.rows) / 10)
  return yarnPerStitch(chart).flatMap((share, yarn) => {
    // Rounded first, or tiny calculation errors would add a gram.
    const grams = Math.round((share * stitches * swatch.grams * SPARE * 100) / inSwatch) / 100
    return share ? [{ yarn, grams: Math.max(1, Math.ceil(grams)), balls: Math.max(1, Math.ceil(grams / swatch.ball)) }] : []
  })
}
