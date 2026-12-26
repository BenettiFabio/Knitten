import { colorAt, isColorwork, type Chart } from './chart'
import { LOOSE_FLOAT, rowFloats } from './floats'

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
    const longest = Math.max(0, ...rowFloats(chart, row).map((f) => f.length))
    const used = new Set(chart.rows[row]!.flatMap((id, col) => (id === 'none' ? [] : [colorAt(chart, row, col)])))
    if (longest > LOOSE_FLOAT) {
      const f = (advice.floats ??= { rows: 0, longest: 0, row })
      f.rows++
      if (longest > f.longest) Object.assign(f, { longest, row })
    }
    if (used.size > 2) {
      const c = (advice.crowded ??= { rows: 0, row })
      c.rows++
    }
  }
  return advice
}
