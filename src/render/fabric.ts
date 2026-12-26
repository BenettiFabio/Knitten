import type { Chart } from '../core/chart'
import { LOOSE_FLOAT, rowFloats } from '../core/floats'
import { stitch } from '../core/stitches'
import { fabricLoops, type Fabric, type Loop } from '../core/topology'
import { crochetHeights, drawCrochetTile } from './crochet'
import { strand, yarnFrom, type Ctx, type Yarn } from './strand'

/** Row height relative to stitch width: knitted stitches are wider than tall. */
export const ROW_RATIO = 0.78

/** The V of a knit stitch, from its base in the row below up to its own loop. */
function knitV(ctx: Ctx, y: Yarn, w: number, h: number, from: number, to: number, bottom: number, opts: { twisted?: boolean; tall?: number; narrow?: number; dim?: boolean } = {}) {
  const top = bottom - h * 1.02
  const base = bottom + h * (0.3 + (opts.tall ?? 0))
  const half = w * 0.27 * (opts.narrow ?? 1)
  const thick = w * 0.31 * (opts.narrow ?? 1)
  for (const side of [-1, 1]) {
    const foot = from + side * w * (opts.twisted ? -0.13 : 0.07)
    const head = to + side * half
    strand(ctx, y, w, thick, [foot, base, (foot + head) / 2 + side * w * 0.09, (base + top) / 2 + h * 0.06, head, top], opts.dim)
  }
}

function purlBump(ctx: Ctx, y: Yarn, w: number, h: number, x: number, bottom: number) {
  const mid = bottom - h * 0.42
  strand(ctx, y, w, w * 0.22, [x - w * 0.52, mid - h * 0.2, x, mid + h * 0.42, x + w * 0.52, mid - h * 0.2], true)
  strand(ctx, y, w, w * 0.33, [x - w * 0.42, mid + h * 0.2, x, mid - h * 0.62, x + w * 0.42, mid + h * 0.2])
}

function hole(ctx: Ctx, y: Yarn, w: number, h: number, x: number, bottom: number) {
  ctx.fillStyle = y.hole
  ctx.beginPath()
  ctx.ellipse(x, bottom - h * 0.36, w * 0.46, h * 0.62, 0, 0, Math.PI * 2)
  ctx.fill()
  strand(ctx, y, w, w * 0.17, [x - w * 0.44, bottom - h * 0.72, x, bottom - h * 1.24, x + w * 0.44, bottom - h * 0.72], true)
}

function bead(ctx: Ctx, w: number, h: number, x: number, bottom: number) {
  const [cy, r] = [bottom - h * 0.45, w * 0.24]
  const g = ctx.createRadialGradient(x - r * 0.4, cy - r * 0.5, r * 0.1, x, cy, r * 1.2)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.5, '#cfd4dc')
  g.addColorStop(1, '#5d6470')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x, cy, r, r * 1.15, 0, 0, Math.PI * 2)
  ctx.fill()
}

function bobble(ctx: Ctx, y: Yarn, w: number, h: number, x: number, bottom: number) {
  const r = w * 0.62
  const cy = bottom - h * 0.5
  const g = ctx.createRadialGradient(x - r * 0.35, cy - r * 0.4, r * 0.1, x, cy, r)
  g.addColorStop(0, y.light)
  g.addColorStop(0.55, y.base)
  g.addColorStop(1, y.dark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, cy, r, 0, Math.PI * 2)
  ctx.fill()
  for (const dx of [-0.28, 0.28]) knitV(ctx, y, w * 0.55, h * 0.55, x + dx * w, x + dx * w, cy + h * 0.32)
}

/** Stitches that reach down over the row below, in rows. */
const TALL: Record<string, number> = { slwyb: 0.45, slwyf: 0.45, k1w2: 0.6, k1b: 0.95 }

/** `dx` moves the stitch to a neighbouring repeat, `bottom` is the lower edge of its row. */
function drawLoop(ctx: Ctx, y: Yarn, w: number, h: number, l: Loop, below: Loop[], dx: number, bottom: number) {
  const x = l.x * w + dx
  const parentX = (p: number) => below[p]!.x * w + dx
  const id = l.stitch.id

  if (!l.parents.length) {
    if (id === 'yo') hole(ctx, y, w, h, x, bottom)
    else if (l.purl) purlBump(ctx, y, w * 0.8, h, x, bottom)
    else knitV(ctx, y, w, h, x, x, bottom, { narrow: 0.75, twisted: true })
    return
  }
  if (id === 'bobble') {
    knitV(ctx, y, w, h, parentX(l.parents[0]!), x, bottom)
    bobble(ctx, y, w, h, x, bottom)
    return
  }
  if (l.purl) {
    // The legs of a purl sit behind the bump, visible only where the stitch travels.
    for (const p of l.parents) if (Math.abs(parentX(p) - x) > w * 0.9) knitV(ctx, y, w, h, parentX(p), x, bottom, { dim: true, narrow: 0.85 })
    purlBump(ctx, y, w, h, x, bottom)
    return
  }
  const last = l.parents.length - 1
  l.parents.forEach((p, i) => {
    knitV(ctx, y, w, h, parentX(p), x, bottom, {
      twisted: id === 'ktbl',
      tall: TALL[id] ?? 0,
      dim: i < last,
      narrow: last ? 0.92 : 1,
    })
  })
  if (id === 'bead') bead(ctx, w, h, x, bottom)
  if (id === 'slwyf' || id === 'k1fb') {
    const reach = id === 'slwyf' ? 0.5 : 0.24
    strand(ctx, y, w, w * 0.16, [x - w * reach, bottom - h * 0.35, x, bottom - h * 0.2, x + w * reach, bottom - h * 0.35])
  }
}

/** Height of the whole chart as fabric, in stitch widths. Crochet rows are as tall as their tallest stitch. */
export const fabricHeight = (chart: Chart) => (chart.craft ? crochetHeights(chart).reduce((a, b) => a + b, 0) : chart.rows.length * ROW_RATIO)

/** What is behind the front of the work: knits show as purls, what was on the left is on the right. */
function turned({ rows, width }: Fabric): Fabric {
  return {
    width,
    rows: rows.map((row) =>
      row.map((l) => ({
        ...l,
        x: width - l.x,
        purl: !l.purl,
        layer: l.stitch.cable ? (l.layer ? 0 : 1) : l.layer,
        // Bobbles and beads are on the other side.
        stitch: l.stitch.id === 'bobble' || l.stitch.id === 'bead' ? stitch('k') : l.stitch,
      })),
    ),
  }
}

/** The yarns carried behind each row. Long ones, that catch on fingers, are outlined. `rows` are already turned. */
function drawFloats(ctx: Ctx, chart: Chart, yarns: Yarn[], w: number, { rows, width }: Fabric, repeats: boolean) {
  const h = w * ROW_RATIO
  const H = rows.length
  // Seen from behind, the cell at `col` counts from the other side.
  const place = (row: number, col: number) => {
    const turn = Math.floor(col / width)
    const loop = rows[row]!.find((l) => l.col === col - turn * width)
    return (loop ? loop.x : width - (col - turn * width) - 0.5) - turn * width
  }
  const all = chart.rows.flatMap((_, row) => rowFloats(chart, row, repeats).map((f) => ({ ...f, row })))
  // Long ones on top, so that their outline is never covered.
  for (const f of all.sort((a, b) => a.length - b.length)) {
    const yarn = yarns[f.color] ?? yarns[0]!
    const [right, left] = [place(f.row, f.from) * w, place(f.row, f.to) * w]
    // Each yarn at its own height: with three in a row they would hide each other.
    const lane = ((f.color / Math.max(1, yarns.length - 1)) * 0.36 - 0.18) * h
    const sag = Math.min(0.5, 0.12 + f.length * 0.04) * h
    for (const r of [-1, 0, 1]) {
      const y = (H - 1 - f.row + r * H + 0.42) * h + lane
      if (y < -h || y > (H + 1) * h) continue
      for (const dx of [-width * w, 0, width * w]) {
        const [x0, x1] = [left + dx + w * 0.2, right + dx - w * 0.2]
        if (x1 < -w || x0 > (width + 1) * w) continue
        const points = [x0, y, (x0 + x1) / 2, y + sag * 2, x1, y] as const
        if (f.length > LOOSE_FLOAT) {
          ctx.lineCap = 'round'
          for (const [style, extra] of [['#2f0d20', 0.36], ['#ffd23f', 0.24]] as const) {
            ctx.beginPath()
            ctx.moveTo(points[0], points[1])
            ctx.quadraticCurveTo(points[2], points[3], points[4], points[5])
            ctx.lineWidth = w * (0.2 + extra)
            ctx.strokeStyle = style
            ctx.stroke()
          }
        }
        strand(ctx, yarn, w, w * 0.2, [...points])
      }
    }
  }
}

/** Shows the side that stays inside. `repeats` joins the strands of neighbouring repeats. */
export interface BackView {
  repeats: boolean
}

export interface TileOptions {
  back?: BackView
  /** Loops already worked out for this chart. */
  fabric?: Fabric
  detail?: boolean
  /** The part on screen, relative to the tile. The rest is skipped. */
  visible?: { left: number; top: number; right: number; bottom: number }
}

/**
 * Draws one repeat whose edges match when placed side by side.
 * Neighbouring repeats are drawn too and clipped by the canvas.
 */
export function drawFabricTile(ctx: Ctx, chart: Chart, w: number, color: string, { fabric = fabricLoops(chart), detail = true, visible, back }: TileOptions = {}) {
  if (chart.craft) return drawCrochetTile(ctx, chart, w, color, fabric, detail)
  const side = back ? turned(fabric) : fabric
  const { rows, width } = side
  const main = yarnFrom(color, detail)
  const yarns = [main, ...(chart.accents ?? []).map((hex) => yarnFrom(hex, detail))]
  const h = w * ROW_RATIO
  const H = rows.length
  const tileW = width * w
  ctx.fillStyle = main.ground
  ctx.fillRect(0, 0, tileW, H * h)
  rows.forEach((row, r) => {
    for (const l of row) {
      if (!l.color) continue
      ctx.fillStyle = (yarns[l.color] ?? main).ground
      for (const dx of [-tileW, 0, tileW]) ctx.fillRect((l.x - 0.5) * w + dx, (H - 1 - r) * h, w, h)
    }
  })
  for (let r = -2; r <= H + 1; r++) {
    const index = ((r % H) + H) % H
    const row = rows[index]!
    const below = rows[(index - 1 + H) % H]!
    const bottom = (H - r) * h
    if (visible && (bottom + h < visible.top || bottom - h * 2 > visible.bottom)) continue
    // Holes go under the yarn, crossing strands over it.
    const order = [...row].sort((a, b) => rank(a) - rank(b))
    for (const l of order) {
      for (const dx of [-tileW, 0, tileW]) {
        const xs = [l.x, ...l.parents.map((p) => below[p]!.x)].map((v) => v * w + dx)
        if (Math.max(...xs) < Math.max(0, visible?.left ?? 0) - w * 1.5 || Math.min(...xs) > Math.min(tileW, visible?.right ?? tileW) + w * 1.5) continue
        drawLoop(ctx, yarns[l.color] ?? main, w, h, l, below, dx, bottom)
      }
    }
  }
  if (back) drawFloats(ctx, chart, yarns, w, side, back.repeats)
}

const rank = (l: Loop) => (l.stitch.id === 'yo' ? 0 : l.stitch.id === 'bobble' || l.stitch.id === 'bead' ? 4 : l.purl ? 1 : l.layer ? 3 : 2)

/** Renders one repeat to its own canvas, keeping it within what phones can allocate. */
export function fabricTile(chart: Chart, w: number, color: string, back?: BackView): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const cols = chart.rows[0]!.length
  const tall = fabricHeight(chart)
  const limit = Math.min(4096 / cols, 4096 / tall, Math.sqrt(8e6 / (cols * tall)))
  const size = Math.min(w, limit)
  canvas.width = Math.max(1, Math.round(cols * size))
  canvas.height = Math.max(1, Math.round(tall * size))
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / (cols * size), canvas.height / (tall * size))
  drawFabricTile(ctx, chart, size, color, { back })
  return canvas
}
