import { chartWidth, colorAt, isColorwork, type Chart } from './chart'

/** Longest strand that is usually left loose on the back. */
export const LOOSE_FLOAT = 5

export interface Advice {
  /** Rows with strands longer than LOOSE_FLOAT, and the longest of them. */
  floats: { rows: number; longest: number; row: number } | null
  /** Rows worked with more than two yarns. */
  crowded: { rows: number; row: number } | null
}

/** Points out what makes stranded colourwork harder. Never blocks: intarsia avoids both. */
export function advise(chart: Chart): Advice {
  const advice: Advice = { floats: null, crowded: null }
  // With a hook the other yarns are worked over and hidden inside the stitches.
  if (!isColorwork(chart) || chart.craft) return advice
  for (let row = 0; row < chart.rows.length; row++) {
    const last = new Map<number, number>()
    let longest = 0
    for (let col = 0; col < chartWidth(chart); col++) {
      if (chart.rows[row]![col] === 'none') continue
      const color = colorAt(chart, row, col)
      const before = last.get(color)
      if (before !== undefined) longest = Math.max(longest, col - before - 1)
      last.set(color, col)
    }
    if (longest > LOOSE_FLOAT) {
      const f = (advice.floats ??= { rows: 0, longest: 0, row })
      f.rows++
      if (longest > f.longest) Object.assign(f, { longest, row })
    }
    if (last.size > 2) {
      const c = (advice.crowded ??= { rows: 0, row })
      c.rows++
    }
  }
  return advice
}
