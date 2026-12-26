import { addYarn, chartWidth, colorAt, COVERED, craftOf, fillRect, headOf, paintColor, placeStitch, plainOf, type Cell, type Chart, type Construction } from './chart'
import { yarnLetter, type Motif } from './motifs'
import { fitsCraft, stitch, STITCHES } from './stitches'

/** A copied piece of chart. It carries its yarns, so it can be pasted into another project. */
export type Clip = Pick<Chart, 'rows' | 'colors' | 'accents'>

export interface Area {
  row: number
  col: number
  width: number
  height: number
}

/** The rectangle between two cells, kept inside the chart. Null if nothing is left of it. */
export function areaBetween(chart: Chart, a: Cell, b: Cell): Area | null {
  const row = Math.max(0, Math.min(a.row, b.row))
  const col = Math.max(0, Math.min(a.col, b.col))
  const top = Math.min(chart.rows.length - 1, Math.max(a.row, b.row))
  const right = Math.min(chartWidth(chart) - 1, Math.max(a.col, b.col))
  return top < row || right < col ? null : { row, col, width: right - col + 1, height: top - row + 1 }
}

/** Replaces wide stitches that do not fit entirely with plain cells. */
function repair(row: string[], plain: string): string[] {
  const out = [...row]
  for (let c = 0; c < out.length; ) {
    const id = out[c]!
    const w = id === COVERED ? 1 : stitch(id).width
    const whole = id !== COVERED && c + w <= out.length && out.slice(c + 1, c + w).every((v) => v === COVERED)
    if (whole) c += w
    else out[c++] = plain
  }
  return out
}

export function copyArea(chart: Chart, a: Area): Clip {
  const rows = chart.rows.slice(a.row, a.row + a.height).map((r) => repair(r.slice(a.col, a.col + a.width), plainOf(chart)))
  const colors = rows.map((r, i) => r.map((_, c) => colorAt(chart, a.row + i, a.col + c)))
  return { rows, colors, accents: chart.accents ?? [] }
}

/** The area as a chart of its own, for previewing one repeat. */
export const cropChart = (chart: Chart, a: Area): Chart => ({ construction: chart.construction, ...(chart.craft && { craft: chart.craft }), ...copyArea(chart, a) })

/** Pastes with the bottom-left cell at the given position. Parts outside the chart are left out. */
export function pasteClip(chart: Chart, clip: Clip, at: Cell): Chart {
  let next = chart
  const yarnFor = new Map([[0, 0]])
  for (const index of new Set(clip.colors?.flat())) {
    if (yarnFor.has(index)) continue
    const hex = clip.accents?.[index - 1]
    if (!hex) continue
    if (!next.accents?.includes(hex)) next = addYarn(next, hex)
    yarnFor.set(index, (next.accents?.indexOf(hex) ?? -1) + 1)
  }

  const width = chartWidth(chart)
  const plain = plainOf(chart)
  // Between knitting and crochet only the picture makes sense.
  const sameCraft = clip.rows.every((row) => row.every((id) => fitsCraft(id, craftOf(chart))))
  const inside = (row: number, col: number) => row >= 0 && row < chart.rows.length && col >= 0 && col < width
  const colors = next.rows.map((r, i) => r.map((_, c) => colorAt(next, i, c)))
  clip.rows.forEach((cells, r) => {
    const row = at.row + r
    cells.forEach((id, c) => {
      const col = at.col + c
      if (!inside(row, col)) return
      colors[row]![col] = yarnFor.get(clip.colors?.[r]?.[c] ?? 0) ?? 0
      if (!sameCraft) return
      if (id === COVERED) {
        // Its stitch started outside the chart and was not placed.
        let head = c
        while (cells[head] === COVERED) head--
        if (!inside(row, at.col + head)) next = placeStitch(next, row, col, plain)
        return
      }
      const fits = inside(row, col + stitch(id).width - 1)
      if (fits) next = placeStitch(next, row, col, id)
      else for (let k = col; k < width; k++) next = placeStitch(next, row, k, plain)
    })
  })
  return { ...next, colors }
}

const MIRROR = new Map(
  (
    [
      ['k2tog', 'ssk'],
      ['p2tog', 'ssp'],
      ['k3tog', 'sk2p'],
      ['p3tog', 'sssp'],
      ['m1r', 'm1l'],
    ] as const
  ).flatMap(([a, b]) => [
    [a, b] as [string, string],
    [b, a] as [string, string],
  ]),
)
for (const { id, cable } of STITCHES) {
  if (cable) MIRROR.set(id, cable.lean === 'right' ? id.replace(' R', ' L') : id.replace(' L', ' R'))
}

export const mirrorStitch = (id: string) => MIRROR.get(id) ?? id

/** Flips left and right: leaning stitches and cables change direction too. */
export function mirrorClip(clip: Clip): Clip {
  const rows = clip.rows.map((row) => {
    const out: string[] = []
    for (let c = 0; c < row.length; ) {
      const w = stitch(row[c]!).width
      out.unshift(mirrorStitch(row[c]!), ...Array<string>(w - 1).fill(COVERED))
      c += w
    }
    return out
  })
  return { ...clip, rows, ...(clip.colors && { colors: clip.colors.map((r) => [...r].reverse()) }) }
}

export const mirrorArea = (chart: Chart, a: Area) => pasteClip(chart, mirrorClip(copyArea(chart, a)), a)

/** The opposite corner of an area. */
export const farCorner = (a: Area): Cell => ({ row: a.row + a.height - 1, col: a.col + a.width - 1 })

export const clearArea = (chart: Chart, a: Area) => paintColor(fillRect(chart, a, farCorner(a), plainOf(chart)), a, farCorner(a), 0)

/** Widens an area so that no cable is cut by its sides. */
export function wholeStitches(chart: Chart, a: Area): Area {
  const rows = chart.rows.slice(a.row, a.row + a.height)
  let [left, right] = [a.col, a.col + a.width - 1]
  for (let before = -1; before !== right - left; ) {
    before = right - left
    for (const row of rows) {
      const head = headOf(row, right)
      left = Math.min(left, headOf(row, left))
      right = Math.max(right, head + stitch(row[head]!).width - 1)
    }
  }
  return { ...a, col: left, width: right - left + 1 }
}

/** The area moved by some cells, stopping at the edges of the chart. */
export const shiftArea = (chart: Chart, a: Area, rows: number, cols: number): Area => ({
  ...a,
  row: Math.max(0, Math.min(chart.rows.length - a.height, a.row + rows)),
  col: Math.max(0, Math.min(chartWidth(chart) - a.width, a.col + cols)),
})

/** Moves stitches and colours, leaving plain cells behind. The destination must be inside the chart. */
export function moveArea(chart: Chart, a: Area, to: Cell): Chart {
  if (a.row === to.row && a.col === to.col) return chart
  const { rows, colors } = copyArea(chart, a)
  const moved = pasteClip(clearArea(chart, a), { rows }, to)
  // By number, not by hex: two yarns of the same colour stay two yarns.
  return { ...moved, colors: chart.colors && moved.colors!.map((r, row) => r.map((v, col) => colors![row - to.row]?.[col - to.col] ?? v)) }
}

/**
 * Turns the coloured cells of an area into a motif, trimmed to its edges. Null if nothing is coloured.
 * With one yarn it takes the chosen colour when stamped; with several it keeps its own.
 */
export function motifFromArea(chart: Chart, a: Area): Pick<Motif, 'art' | 'yarns'> | null {
  const { colors } = copyArea(chart, a)
  const filled = colors!.flatMap((row, r) => row.flatMap((color, c) => (color ? [{ r, c }] : [])))
  if (!filled.length) return null
  const [r0, r1] = [Math.min(...filled.map((v) => v.r)), Math.max(...filled.map((v) => v.r))]
  const [c0, c1] = [Math.min(...filled.map((v) => v.c)), Math.max(...filled.map((v) => v.c))]
  const used = [...new Set(filled.map((v) => colors![v.r]![v.c]!))].sort((x, y) => x - y)
  const several = used.length > 1
  const art = colors!.slice(r0, r1 + 1).map((row) => row.slice(c0, c1 + 1).map((v) => (!v ? '.' : several ? yarnLetter(used.indexOf(v)) : 'x')).join(''))
  return { art: art.reverse(), ...(several && { yarns: used.map((v) => chart.accents![v - 1]!) }) }
}

export const clipAsChart = (clip: Clip, construction: Construction = 'flat'): Chart => ({ construction, ...clip })
