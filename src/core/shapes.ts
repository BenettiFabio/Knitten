import { chartWidth, COVERED, isWrongSide, placeStitch, type Cell, type Chart } from './chart'
import { stitch } from './stitches'

/** Gestures on the fabric that stand for several stitches at once. */
export type Shape = 'hole' | 'rope' | 'braid-right' | 'braid-left'

/** The chart after a gesture. Cells that could not be worked out are left as they were and listed. */
export interface Shaped {
  chart: Chart
  problem: { message: string; cells: Cell[] } | null
}

const isGround = (id: string | undefined) => id === 'k' || id === 'p'

/** Cells that can be replaced without changing the stitch count of the row. */
function isFree(chart: Chart, row: number, from: number, to: number) {
  const cells = chart.rows[row]!
  for (let c = from; c <= to; c++) {
    if (!(c in cells) || cells[c] === COVERED) return false
    const s = stitch(cells[c]!)
    if (s.width !== 1 || s.consumes !== 1 || s.produces !== 1) return false
  }
  return true
}

/** Lace is worked on right-side rows: a hole aimed at a return row goes on the row below. */
export const holeRow = (chart: Chart, row: number) => (isWrongSide(chart, row) ? row - 1 : row)

export const isHole = (chart: Chart, at: Cell) => chart.rows[holeRow(chart, at.row)]?.[at.col] === 'yo'

/**
 * Opens a hole: a yarn over plus a decrease beside it, so the count stays even.
 * `toward` is where a drag is going: the decrease stays behind it.
 */
export function addHole(chart: Chart, at: Cell, toward = 0): Shaped {
  const row = holeRow(chart, at.row)
  const { col } = at
  const cells = chart.rows[row]!
  const fail = (message: string): Shaped => ({ chart, problem: { message, cells: [{ row, col }] } })
  if (cells[col] === 'yo') return { chart, problem: null }
  if (!isGround(cells[col])) return fail('Qui c’è già un punto speciale: cancellalo prima di aprire un foro.')

  const side = (dir: 1 | -1): [number, string] | null => {
    const id = cells[col + dir]
    if (!isGround(id)) return null
    return [col + dir, dir === 1 ? (id === 'k' ? 'k2tog' : 'p2tog') : id === 'k' ? 'ssk' : 'ssp']
  }
  /** A second hole across an existing decrease: one double decrease serves both. */
  const shared = (dir: 1 | -1): [number, string] | null =>
    cells[col + dir] === (dir === 1 ? 'ssk' : 'k2tog') && cells[col + 2 * dir] === 'yo' ? [col + dir, 's2kp2'] : null

  const [first, second] = toward > 0 ? ([-1, 1] as const) : ([1, -1] as const)
  const found = (toward ? null : (shared(1) ?? shared(-1))) ?? side(first) ?? side(second) ?? shared(1) ?? shared(-1)
  if (!found) return fail('Per un foro serve una maglia libera accanto, dove fare la diminuzione.')
  return { chart: placeStitch(placeStitch(chart, row, col, 'yo'), row, ...found), problem: null }
}

const UNDONE: Record<string, [side: number, instead: string]> = {
  k2tog: [1, 'k'],
  p2tog: [1, 'p'],
  ssk: [-1, 'k'],
  ssp: [-1, 'p'],
}

/** Closes a hole together with the decrease that made up for it. */
export function removeHole(chart: Chart, at: Cell): Chart {
  if (!isHole(chart, at)) return chart
  const row = holeRow(chart, at.row)
  const { col } = at
  const cells = chart.rows[row]!
  for (const dir of [1, -1]) {
    const id = cells[col + dir]!
    // Two holes share a double decrease: the one that stays keeps its own half.
    if (id === 's2kp2') return placeStitch(placeStitch(chart, row, col, 'k'), row, col + dir, dir === 1 ? 'ssk' : 'k2tog')
    const [side, instead] = UNDONE[id] ?? []
    if (side === dir) return placeStitch(placeStitch(chart, row, col, instead!), row, col + dir, instead!)
  }
  return placeStitch(chart, row, col, 'k')
}

/** Where the finger was on each row between the first and the last one, without gaps. */
function columnsByRow(path: Cell[]) {
  const columns = new Map<number, number>()
  path.forEach((cell, i) => {
    const from = path[i - 1] ?? cell
    const steps = Math.abs(cell.row - from.row)
    for (let s = steps ? 1 : 0; s <= steps; s++) {
      const t = steps ? s / steps : 1
      columns.set(Math.round(from.row + (cell.row - from.row) * t), Math.round(from.col + (cell.col - from.col) * t))
    }
  })
  return columns
}

/** Puts purl beside a strand, so that it stands out. Never touches special stitches. */
function outline(chart: Chart, row: number, ...cols: number[]) {
  return cols.reduce((c, col) => (isGround(c.rows[row]![col]) ? placeStitch(c, row, col, 'p') : c), chart)
}

const MAX_SHIFT = 2

/** A two-stitch strand that follows the finger, travelling with one crossing every other row. */
function drawRope(chart: Chart, path: Cell[]): Shaped {
  const last = chartWidth(chart) - 2
  const columns = columnsByRow(path)
  const [a, b] = [path[0]!.row, path.at(-1)!.row]
  const [r0, r1] = [Math.min(a, b), Math.max(a, b)]
  if (last < 0 || r0 === r1) return { chart, problem: { message: 'Trascina in su o in giù per disegnare la corda.', cells: [] } }

  const target = (row: number) => Math.max(0, Math.min(last, columns.get(row)!))
  const blocked: Cell[] = []
  const steep: Cell[] = []
  let next = chart
  let pos = target(r0)
  for (let row = r0; row <= r1; row++) {
    const shift = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, target(Math.min(row + 1, r1)) - pos))
    const crossing = row > r0 && row % 2 === 0 && shift !== 0
    const from = Math.min(pos, pos + shift)
    const to = Math.max(pos, pos + shift) + 1
    if (crossing && isFree(chart, row, from, to)) {
      next = placeStitch(next, row, from, `2/${Math.abs(shift)} ${shift < 0 ? 'L' : 'R'}PC`)
      next = outline(next, row, from - 1, to + 1)
      pos += shift
    } else if (!crossing && isFree(chart, row, pos, pos + 1)) {
      next = placeStitch(placeStitch(next, row, pos, 'k'), row, pos + 1, 'k')
      next = outline(next, row, pos - 1, pos + 2)
    } else {
      for (let col = crossing ? from : pos; col <= (crossing ? to : pos + 1); col++) blocked.push({ row, col })
    }
    if (Math.abs(target(row) - pos) > MAX_SHIFT) steep.push({ row, col: target(row) }, { row, col: target(row) + 1 })
  }
  if (blocked.length) {
    return { chart: next, problem: { message: `La corda si interrompe al ferro ${blocked[0]!.row + 1}: lì c’è già un altro punto speciale.`, cells: blocked } }
  }
  if (steep.length) {
    return { chart: next, problem: { message: 'Troppo inclinata: una corda si sposta al massimo di 2 maglie ogni 2 ferri.', cells: steep } }
  }
  return { chart: next, problem: null }
}

/** A classic four-stitch cable, as tall as the drag, crossing every four rows. */
function drawBraid(chart: Chart, path: Cell[], lean: 'R' | 'L'): Shaped {
  const [a, b] = [path[0]!.row, path.at(-1)!.row]
  const [r0, r1] = [Math.min(a, b), Math.max(a, b)]
  if (chartWidth(chart) < 4) return { chart, problem: { message: 'Per una treccia servono almeno 4 maglie di larghezza.', cells: [] } }
  const firstCross = r0 + (r0 % 2 ? 1 : 2)
  if (r1 <= firstCross) return { chart, problem: { message: 'Trascina più a lungo in verticale: una treccia occupa almeno 4 ferri.', cells: [] } }

  const col = Math.max(0, Math.min(chartWidth(chart) - 4, path[0]!.col - 1))
  const blocked: Cell[] = []
  let next = chart
  for (let row = r0; row <= r1; row++) {
    if (!isFree(chart, row, col, col + 3)) {
      for (let c = col; c < col + 4; c++) blocked.push({ row, col: c })
      continue
    }
    // The last row stays plain, so the final crossing can be seen.
    const cross = row >= firstCross && row < r1 && (row - firstCross) % 4 === 0
    if (cross) next = placeStitch(next, row, col, `2/2 ${lean}C`)
    else for (let c = col; c < col + 4; c++) next = placeStitch(next, row, c, 'k')
    next = outline(next, row, col - 1, col + 4)
  }
  return {
    chart: next,
    problem: blocked.length ? { message: `La treccia si interrompe al ferro ${blocked[0]!.row + 1}: lì c’è già un altro punto speciale.`, cells: blocked } : null,
  }
}

/** Turns a drag into a strand or a cable. `path` holds the cells touched, in order. */
export const traceShape = (chart: Chart, shape: Exclude<Shape, 'hole'>, path: Cell[]): Shaped =>
  shape === 'rope' ? drawRope(chart, path) : drawBraid(chart, path, shape === 'braid-right' ? 'R' : 'L')
