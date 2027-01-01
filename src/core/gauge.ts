import { chartWidth, rowCounts, type Chart } from './chart'
import { cropChart } from './clip'
import type { Craft } from './stitches'

/** Stitches and rows in 10 cm of a swatch. */
export interface Gauge {
  stitches: number
  rows: number
}

export const GAUGE_LIMIT = 99

/** Shown until the person has worked a swatch: common, but no substitute for it. */
export const TYPICAL_GAUGE: Record<Craft, Gauge> = { knit: { stitches: 22, rows: 30 }, crochet: { stitches: 16, rows: 18 } }

export const widthInCm = (gauge: Gauge, stitches: number) => (stitches / gauge.stitches) * 10
export const heightInCm = (gauge: Gauge, rows: number) => (rows / gauge.rows) * 10

export const cm = (value: number) => `${(Math.round(value * 2) / 2).toLocaleString('it-IT')} cm`

export const castOn = (chart: Chart) => rowCounts(chart.rows[0]!).consumes

/** Closest whole number of repeats for a wanted size, with the edges outside the frame counted once. */
export function piece(chart: Chart, gauge: Gauge, width: number, height: number) {
  const f = chart.repeat ?? { row: 0, col: 0, width: chartWidth(chart), height: chart.rows.length }
  const closest = (wanted: number, unit: number, edge: number) => {
    const repeats = Math.max(1, Math.round((wanted - edge) / unit))
    return { repeats, edge, unit, total: repeats * unit + edge }
  }
  const row = cropChart(chart, { ...f, height: 1 }).rows[0]!
  const unit = Math.max(1, rowCounts(row).consumes)
  const edge = Math.max(0, rowCounts(chart.rows[f.row]!).consumes - unit)
  return {
    across: closest((width / 10) * gauge.stitches, unit, edge),
    up: closest((height / 10) * gauge.rows, f.height, chart.rows.length - f.height),
  }
}
