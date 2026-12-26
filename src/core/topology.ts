import { chartWidth, colorAt, stitchesInRow, type Chart } from './chart'
import type { Look, Stitch } from './stitches'

/** One loop on the needle after a row, linked to the loops it was pulled through. */
export interface Loop {
  /** Horizontal centre, in cells from the left edge. */
  x: number
  /** Chart cell it comes from, to edit the chart by pointing at the fabric. */
  col: number
  /** Loop indexes in the row below, drawn in order: the last one is on top. Empty for yarn overs. */
  parents: number[]
  stitch: Stitch
  purl: boolean
  /** 1 for the strand crossing in front of a cable, otherwise 0. */
  layer: 0 | 1
  /** Crochet: what this single stitch looks like. */
  look?: Look
  /** Yarn index, see Chart.colors. */
  color: number
}

export interface Fabric {
  width: number
  rows: Loop[][]
}

function loopsOf(s: Stitch, col: number, from: number, yarn: (col: number) => number): Loop[] {
  const at = (i: number) => col + ((i + 0.5) * s.width) / s.produces
  const loop = (i: number, parents: number[], over: Partial<Loop> = {}): Loop => ({
    x: at(i),
    col: Math.floor(at(i)),
    parents,
    stitch: s,
    purl: !!s.purl,
    layer: 0,
    color: yarn(Math.floor(at(i))),
    ...over,
  })

  if (s.crochet) {
    const { fan, look } = s.crochet
    if (fan) return fan.map((l, i) => loop(i, [from + Math.floor(s.consumes / 2)], { look: l }))
    const taken = Array.from({ length: s.consumes }, (_, i) => from + i)
    return Array.from({ length: s.produces }, (_, i) => loop(i, taken, { look }))
  }

  if (s.cable) {
    const { front, back, lean, purlBack } = s.cable
    return Array.from({ length: front + back }, (_, i) => {
      // Right cross: the front strand starts on the left and ends on the right. Left cross mirrors it.
      const isFront = lean === 'right' ? i >= back : i < front
      const parent = lean === 'right' ? (isFront ? i - back : i + front) : isFront ? i + back : i - front
      return loop(i, [from + parent], { layer: isFront ? 1 : 0, purl: !isFront && purlBack })
    })
  }

  const taken = Array.from({ length: s.consumes }, (_, i) => from + i)
  // The stitch that ends up on top is the left one for right-leaning decreases, and vice versa.
  if (s.lean === 'right') taken.reverse()
  if (s.lean === 'center') taken.push(...taken.splice(1, 1))
  return Array.from({ length: s.produces }, (_, i) => loop(i, taken))
}

/**
 * Builds the loop graph of one repeat and lets it settle, so that yarn overs and decreases
 * bend the neighbouring columns. Row 0 is linked to the top row: the repeat tiles vertically.
 */
export function fabricLoops(chart: Chart): Fabric {
  const width = chartWidth(chart)
  const rows = chart.rows.map((row, r) => {
    let from = 0
    return stitchesInRow(row).flatMap(({ col, stitch: s }) => {
      const loops = loopsOf(s, col, from, (c) => colorAt(chart, r, c))
      from += s.consumes
      return loops
    })
  })

  // Charts being edited may not balance: clamp to loops that exist.
  rows.forEach((row, r) => {
    const below = rows[(r - 1 + rows.length) % rows.length]!
    for (const l of row) {
      l.parents = below.length ? [...new Set(l.parents.map((p) => Math.min(p, below.length - 1)))] : []
    }
  })

  // Crochet hardly pulls its neighbours around: every stitch stays over its cell.
  if (!chart.craft) settle(rows, width)
  return { width, rows }
}

const MIN_GAP = 0.62

function settle(rows: Loop[][], width: number) {
  const home = rows.map((row) => row.map((l) => l.x))
  for (let step = 0; step < 12; step++) {
    const sum = rows.map((row) => row.map(() => 0))
    const count = rows.map((row) => row.map(() => 0))
    rows.forEach((row, r) => {
      const b = (r - 1 + rows.length) % rows.length
      row.forEach((l, i) => {
        // Crossing strands pull towards the middle: at full strength the cable would collapse.
        const pull = l.stitch.cable ? 0.3 : 1
        for (const p of l.parents) {
          sum[r]![i]! += rows[b]![p]!.x * pull
          count[r]![i]! += pull
          sum[b]![p]! += l.x * pull
          count[b]![p]! += pull
        }
      })
    })
    rows.forEach((row, r) => {
      row.forEach((l, i) => {
        const n = count[r]![i]!
        if (n) l.x = 0.5 * l.x + 0.3 * (sum[r]![i]! / n) + 0.2 * home[r]![i]!
      })
      spread(row, width)
    })
  }
}

/** Keeps neighbours apart, wrapping around the repeat. */
function spread(row: Loop[], width: number) {
  const n = row.length
  if (n < 2) return
  const gap = Math.min(MIN_GAP, (width / n) * 0.9)
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < n; i++) {
      const a = row[i]!
      const b = row[(i + 1) % n]!
      const wrap = i === n - 1 ? width : 0
      const missing = gap - (b.x + wrap - a.x)
      if (missing > 0) {
        a.x -= missing / 2
        b.x += missing / 2
      }
    }
  }
  // A last left-to-right pass guarantees the order.
  for (let i = 1; i < n; i++) row[i]!.x = Math.max(row[i]!.x, row[i - 1]!.x + 0.05)
}
