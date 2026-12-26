import { stitchesInRow, type Chart } from '../core/chart'
import type { Look } from '../core/stitches'
import type { Fabric, Loop } from '../core/topology'
import { strand, yarnFrom, type Ctx, type Yarn } from './strand'

/** A single crochet is about as tall as it is wide. */
const UNIT = 0.92

/** Height of each row in stitch widths: its tallest stitch decides. */
export const crochetHeights = (chart: Chart) =>
  chart.rows.map((row) => UNIT * Math.max(0.5, ...stitchesInRow(row).map(({ stitch: s }) => s.crochet?.height ?? 0)))

/** The braid that runs along the top of every stitch. */
function link(ctx: Ctx, y: Yarn, w: number, x: number, top: number, thickness = 0.24) {
  strand(ctx, y, w, w * thickness, [x - w * 0.5, top + w * 0.02, x, top + w * 0.17, x + w * 0.46, top + w * 0.05], true)
  strand(ctx, y, w, w * thickness, [x - w * 0.46, top + w * 0.03, x + w * 0.02, top - w * 0.15, x + w * 0.5, top])
}

/** Two twisted plies from the stitch below up to the head, with a wrap for every yarn over. */
function stem(ctx: Ctx, y: Yarn, w: number, foot: number, bottom: number, head: number, top: number, wraps: number, thickness = 0.36, dim = false) {
  const lean = (head - foot) / 2
  for (const side of [-1, 1]) {
    strand(ctx, y, w, w * thickness, [foot + side * w * 0.1, bottom, foot + lean + side * w * 0.24, (bottom + top) / 2, head + side * w * 0.17, top], dim || side < 0)
  }
  for (let i = 0; i < wraps; i++) {
    const t = wraps === 1 ? 0.45 : 0.3 + i * 0.32
    const [x, cy] = [head + (foot - head) * t, top + (bottom - top) * t]
    strand(ctx, y, w, w * 0.2, [x - w * 0.32, cy + w * 0.12, x, cy + w * 0.03, x + w * 0.32, cy - w * 0.16], dim)
  }
}

const WRAPS: Partial<Record<Look, number>> = { hdc: 1, dc: 1, tr: 2, fp: 1, bp: 1 }

function drawStitch(ctx: Ctx, y: Yarn, w: number, look: Look, x: number, top: number, feet: { x: number; y: number }[]) {
  if (look === 'ch' || look === 'sl') return
  for (const foot of feet) {
    const bottom = foot.y + w * 0.16
    if (look === 'sc' || look === 'blo' || look === 'flo') {
      // Short and crossed.
      strand(ctx, y, w, w * 0.4, [foot.x + w * 0.2, bottom, (foot.x + x) / 2, (bottom + top) / 2, x - w * 0.22, top + w * 0.08], true)
      strand(ctx, y, w, w * 0.4, [foot.x - w * 0.2, bottom, (foot.x + x) / 2, (bottom + top) / 2, x + w * 0.22, top + w * 0.08])
    } else if (look === 'bobble') {
      for (const side of [-1, 1, -0.45, 0.45, 0]) {
        const cx = (foot.x + x) / 2 + side * w * 0.95
        strand(ctx, y, w, w * 0.3, [foot.x + side * w * 0.08, bottom + w * 0.2, cx, (bottom + top) / 2 + w * 0.05, x + side * w * 0.1, top - w * 0.1], Math.abs(side) === 1)
      }
    } else if (look === 'fp') stem(ctx, y, w, foot.x, bottom + w * 0.45, x, top, 1, 0.42)
    else if (look === 'bp') stem(ctx, y, w, foot.x, bottom, x, top + w * 0.1, 1, 0.3, true)
    else stem(ctx, y, w, foot.x, bottom, x, top, WRAPS[look] ?? 0)
  }
}

/** One repeat of crocheted fabric. Works like its knitted counterpart, but rows have their own heights. */
export function drawCrochetTile(ctx: Ctx, chart: Chart, w: number, color: string, { rows, width }: Fabric, detail: boolean) {
  const main = yarnFrom(color, detail)
  const yarns = [main, ...(chart.accents ?? []).map((hex) => yarnFrom(hex, detail))]
  const heights = crochetHeights(chart).map((h) => h * w)
  const H = rows.length
  const total = heights.reduce((a, b) => a + b, 0)
  const tileW = width * w
  ctx.fillStyle = main.hole
  ctx.fillRect(0, 0, tileW, total)

  const at = (r: number) => ((r % H) + H) % H
  /** Lower edge of a row, which may belong to the repeat above or below. */
  const bottoms = new Map<number, number>()
  for (let r = 0, y = total; r <= H + 1; r++) {
    bottoms.set(r, y)
    y -= heights[at(r)]!
  }
  for (let r = -1, y = total; r >= -2; r--) {
    y += heights[at(r)]!
    bottoms.set(r, y)
  }
  const topOf = (l: Loop, r: number) => {
    const s = l.stitch.crochet
    const bottom = bottoms.get(r)!
    if (!s || l.look === 'ch') return bottom - heights[at(r)]!
    // The outer stitches of a fan open lower than the middle one.
    const fall = s.fan && s.fan.length > 3 ? Math.abs(l.x - middle(l, r)) * 0.3 : 0
    return bottom - (s.height * UNIT - fall) * w
  }
  const middle = (l: Loop, r: number) => {
    const fan = rows[at(r)]!.filter((o) => o.stitch === l.stitch && o.parents[0] === l.parents[0])
    return fan.reduce((sum, o) => sum + o.x, 0) / fan.length
  }

  // Behind solid stitches there is more yarn; behind chains and open fans there is nothing.
  rows.forEach((row, r) => {
    for (const l of row) {
      if (l.stitch.crochet?.fan || l.look === 'ch' || l.look === 'sl') continue
      ctx.fillStyle = (yarns[l.color] ?? main).ground
      const top = topOf(l, r)
      const half = (w * l.stitch.width) / l.stitch.produces / 2
      ctx.fillRect(l.x * w - half, top, half * 2, bottoms.get(r)! - top + 1)
    }
  })

  // From the top down: the braid of each row lies over the feet of the row above.
  for (let r = H + 1; r >= -2; r--) {
    const row = rows[at(r)]!
    const below = rows[at(r - 1)]!
    const draw = (each: (l: Loop, y: Yarn, x: number, top: number, dx: number) => void) => {
      for (const l of row) {
        for (const dx of [-tileW, 0, tileW]) {
          const x = l.x * w + dx
          if (x > -w * 3 && x < tileW + w * 3) each(l, yarns[l.color] ?? main, x, topOf(l, r), dx)
        }
      }
    }
    const raised = (l: Loop) => l.look === 'fp' || l.look === 'bobble'
    const body = (l: Loop, y: Yarn, x: number, top: number, dx: number) => {
      const feet = l.parents.map((p) => ({ x: below[p]!.x * w + dx, y: r > -2 ? topOf(below[p]!, r - 1) : bottoms.get(r)! }))
      drawStitch(ctx, y, w, l.look ?? 'sc', x, top, feet)
    }
    draw((l, y, x, top, dx) => !raised(l) && body(l, y, x, top, dx))
    draw((l, y, x, top) => {
      if (l.look === 'bp') return
      link(ctx, y, w, x, top, l.look === 'ch' ? 0.26 : 0.22)
    })
    draw((l, y, x, top, dx) => {
      if (raised(l)) body(l, y, x, top, dx)
      // The strand left free in front makes a ridge at the foot of the stitch.
      if (l.look === 'blo') strand(ctx, y, w, w * 0.24, [x - w * 0.52, bottoms.get(r)! + w * 0.1, x, bottoms.get(r)! - w * 0.02, x + w * 0.52, bottoms.get(r)! + w * 0.1])
    })
  }
}
