import { stitch } from './stitches'

/** Marks a cell covered by the wide stitch that starts to its left. */
export const COVERED = '<'
export const MAX_SIZE = 120

/** Yarns per chart, main one included. */
export const COLOR_LIMIT = 12

export type Construction = 'flat' | 'round'

export interface Chart {
  construction: Construction
  /** rows[0] is row 1 (bottom); within a row, index 0 is the leftmost cell, as seen from the right side. */
  rows: string[][]
  /** Yarn of each cell, same shape as rows: 0 is the main yarn, n is accents[n - 1]. Missing means all main. */
  colors?: number[][]
  /** Hex colours of the additional yarns. */
  accents?: string[]
  /** The part to repeat, framed on the chart. The rest are edge stitches. */
  repeat?: { row: number; col: number; width: number; height: number }
}

export interface Issue {
  row: number
  message: string
}

export const chartWidth = (chart: Chart) => chart.rows[0]?.length ?? 0

export const createChart = (width: number, height: number, construction: Construction = 'flat'): Chart => ({
  construction,
  rows: Array.from({ length: height }, () => Array<string>(width).fill('k')),
})

export const colorAt = (chart: Chart, row: number, col: number) => chart.colors?.[row]?.[col] ?? 0

export const isColorwork = (chart: Chart) => !!chart.colors?.some((row) => row.some((c) => c > 0))

/** Colours the rectangle between two cells. */
export function paintColor(chart: Chart, a: Cell, b: Cell, color: number): Chart {
  const inside = (v: number, p: number, q: number) => v >= Math.min(p, q) && v <= Math.max(p, q)
  let changed = false
  const colors = chart.rows.map((row, r) =>
    row.map((_, c) => {
      const old = colorAt(chart, r, c)
      if (old === color || !inside(r, a.row, b.row) || !inside(c, a.col, b.col)) return old
      changed = true
      return color
    }),
  )
  return changed ? { ...chart, colors } : chart
}

export function addYarn(chart: Chart, hex: string): Chart {
  const accents = chart.accents ?? []
  return accents.length + 1 >= COLOR_LIMIT ? chart : { ...chart, accents: [...accents, hex] }
}

const distance = (a: string, b: string) =>
  [1, 3, 5].reduce((sum, i) => sum + (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) ** 2, 0)

/** The additional yarn with this colour, added if missing. With no room left, the closest one. */
export function yarnWithColor(chart: Chart, hex: string): { chart: Chart; color: number } {
  const at = (chart.accents ?? []).indexOf(hex)
  if (at >= 0) return { chart, color: at + 1 }
  const next = addYarn(chart, hex)
  const accents = next.accents!
  if (next !== chart) return { chart: next, color: accents.length }
  const closest = accents.reduce((best, a, i) => (distance(a, hex) < distance(accents[best]!, hex) ? i : best), 0)
  return { chart, color: closest + 1 }
}

export const changeYarn = (chart: Chart, color: number, hex: string): Chart => ({
  ...chart,
  accents: (chart.accents ?? []).map((old, i) => (i === color - 1 ? hex : old)),
})

/** Removes an additional yarn; its stitches go back to the main one. */
export const removeYarn = (chart: Chart, color: number): Chart => ({
  ...chart,
  accents: (chart.accents ?? []).filter((_, i) => i !== color - 1),
  colors: chart.colors?.map((row) => row.map((c) => (c === color ? 0 : c > color ? c - 1 : c))),
})

/** Leftmost cell of the stitch covering `col`. */
export function headOf(row: string[], col: number): number {
  let c = col
  while (c > 0 && row[c] === COVERED) c--
  return c
}

/** Where a stitch lands when aimed at `col`: shifted left if it would overflow, null if it cannot fit. */
export function landingCol(width: number, id: string, col: number): number | null {
  const w = stitch(id).width
  return w > width ? null : Math.min(col, width - w)
}

function placeInRow(row: string[], col: number, id: string): string[] {
  const at = landingCol(row.length, id, col)
  if (at === null) return row
  const w = stitch(id).width
  if (row[at] === id) return row
  const next = [...row]
  // Overwriting part of a cable dissolves the whole cable.
  for (let c = at; c < at + w; c++) {
    const head = headOf(next, c)
    const span = stitch(next[head]!).width
    if (span > 1) next.fill('k', head, head + span)
  }
  next.fill(COVERED, at, at + w)
  next[at] = id
  return next
}

export function placeStitch(chart: Chart, row: number, col: number, id: string): Chart {
  const current = chart.rows[row]
  if (!current || col < 0 || col >= current.length) return chart
  const next = placeInRow(current, col, id)
  if (next === current) return chart
  return { ...chart, rows: chart.rows.map((r, i) => (i === row ? next : r)) }
}

export interface Cell {
  row: number
  col: number
}

/** Fills the rectangle between two cells. Wide stitches repeat as many times as they fit. */
export function fillRect(chart: Chart, a: Cell, b: Cell, id: string): Chart {
  const [c0, c1] = [Math.min(a.col, b.col), Math.max(a.col, b.col)]
  const [r0, r1] = [Math.min(a.row, b.row), Math.max(a.row, b.row)]
  const w = stitch(id).width
  let next = chart
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c + w - 1 <= c1; c += w) next = placeStitch(next, r, c, id)
  }
  return next
}

/** Adds or removes cells on the left edge and rows on top, keeping row 1 and stitch 1 in place. */
export function resize(chart: Chart, width: number, height: number): Chart {
  const w = Math.max(1, Math.min(MAX_SIZE, width))
  const h = Math.max(1, Math.min(MAX_SIZE, height))
  const rows = Array.from({ length: h }, (_, r) => {
    const row = chart.rows[r] ?? []
    if (row.length <= w) return [...Array<string>(w - row.length).fill('k'), ...row]
    const cut = row.length - w
    const kept = row.slice(cut)
    for (let i = 0; kept[i] === COVERED; i++) kept[i] = 'k'
    return kept
  })
  const old = chartWidth(chart)
  // The frame follows its stitches, and goes away if some of them are cut.
  const frame = chart.repeat && { ...chart.repeat, col: chart.repeat.col + w - old }
  const repeat = frame && frame.col >= 0 && frame.row + frame.height <= h ? frame : undefined
  if (!chart.colors) return { ...chart, rows, repeat }
  const colors = rows.map((row, r) => row.map((_, c) => colorAt(chart, r, c + old - w)))
  return { ...chart, rows, colors, repeat }
}

export function tile(chart: Chart, across: number, up: number): Chart {
  const repeat = <T>(grid: T[][]): T[][] => {
    const wide = grid.map((row) => Array.from({ length: across }, () => row).flat())
    return Array.from({ length: up }, () => wide).flat()
  }
  return { ...chart, repeat: undefined, rows: repeat(chart.rows), ...(chart.colors && { colors: repeat(chart.colors) }) }
}

/** Heads of the stitches in a row, left to right. */
export function stitchesInRow(row: string[]) {
  return row.flatMap((id, col) => (id === COVERED ? [] : [{ col, stitch: stitch(id) }]))
}

export function rowCounts(row: string[]) {
  let consumes = 0
  let produces = 0
  for (const { stitch: s } of stitchesInRow(row)) {
    consumes += s.consumes
    produces += s.produces
  }
  return { consumes, produces }
}

export const isWrongSide = (chart: Chart, row: number) => chart.construction === 'flat' && row % 2 === 1

const plural = (n: number) => (n === 1 ? '1 maglia' : `${n} maglie`)

export function validate(chart: Chart): Issue[] {
  const issues: Issue[] = []
  chart.rows.forEach((row, r) => {
    if (r > 0) {
      const available = rowCounts(chart.rows[r - 1]!).produces
      const needed = rowCounts(row).consumes
      if (needed > available) {
        issues.push({
          row: r,
          message: `Servono ${plural(needed)}, ma il ferro sotto ne ha ${available}. Prova con un gettato o togli una diminuzione.`,
        })
      } else if (needed < available) {
        issues.push({
          row: r,
          message: `Il ferro sotto ha ${plural(available)}, ma qui ne lavori ${needed}. Prova con una diminuzione o togli un gettato.`,
        })
      }
    }
    if (isWrongSide(chart, r) && stitchesInRow(row).some(({ stitch: s }) => s.cable)) {
      issues.push({ row: r, message: 'Incrocio su un ferro di ritorno: di solito si lavora sul diritto.' })
    }
  })
  return issues
}
