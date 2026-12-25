import type { Chart } from '../core/chart'
import { fabricLoops, type Fabric, type Loop } from '../core/topology'
import { mix } from './color'

type Ctx = CanvasRenderingContext2D

/** Row height relative to stitch width: knitted stitches are wider than tall. */
export const ROW_RATIO = 0.78

interface Yarn {
  base: string
  light: string
  shade: string
  dark: string
  ground: string
  hole: string
  /** Highlights and ply, not worth drawing on tiny stitches. */
  detail: boolean
}

const yarnFrom = (hex: string, detail = true): Yarn => ({
  detail,
  base: hex,
  light: mix(hex, '#ffffff', 0.32),
  shade: mix(hex, '#1c0716', 0.24),
  dark: mix(hex, '#1c0716', 0.5),
  ground: mix(hex, '#1c0716', 0.36),
  hole: mix(hex, '#1c0716', 0.8),
})

/** A strand of yarn along a path: dark edge, body, highlight and ply marks. */
function strand(ctx: Ctx, y: Yarn, w: number, thickness: number, points: number[], dim = false) {
  const [x0, y0, cx, cy, x1, y1] = points as [number, number, number, number, number, number]
  const line = (width: number, style: string, dx = 0, dy = 0) => {
    ctx.beginPath()
    ctx.moveTo(x0 + dx, y0 + dy)
    ctx.quadraticCurveTo(cx + dx, cy + dy, x1 + dx, y1 + dy)
    ctx.lineWidth = width
    ctx.strokeStyle = style
    ctx.stroke()
  }
  ctx.lineCap = 'round'
  line(thickness + w * 0.07, y.dark)
  line(thickness, dim ? y.shade : y.base)
  if (!y.detail) return
  line(thickness * 0.34, dim ? y.base : y.light, -thickness * 0.14, -thickness * 0.12)
  if (w < 14) return
  ctx.lineCap = 'butt'
  ctx.lineWidth = Math.max(0.6, w * 0.03)
  ctx.strokeStyle = y.shade
  ctx.beginPath()
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const u = 1 - t
    const px = u * u * x0 + 2 * u * t * cx + t * t * x1
    const py = u * u * y0 + 2 * u * t * cy + t * t * y1
    const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx)
    const ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy)
    const len = Math.hypot(tx, ty) || 1
    const a = Math.atan2(ty / len, tx / len) + 0.95
    const r = thickness * 0.42
    ctx.moveTo(px - Math.cos(a) * r, py - Math.sin(a) * r)
    ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r)
  }
  ctx.stroke()
}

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
      tall: id.startsWith('sl') ? 0.45 : 0,
      dim: i < last,
      narrow: last ? 0.92 : 1,
    })
  })
  if (id === 'slwyf' || id === 'k1fb') {
    const reach = id === 'slwyf' ? 0.5 : 0.24
    strand(ctx, y, w, w * 0.16, [x - w * reach, bottom - h * 0.35, x, bottom - h * 0.2, x + w * reach, bottom - h * 0.35])
  }
}

interface TileOptions {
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
export function drawFabricTile(ctx: Ctx, chart: Chart, w: number, color: string, { fabric = fabricLoops(chart), detail = true, visible }: TileOptions = {}) {
  const { rows, width } = fabric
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
}

const rank = (l: Loop) => (l.stitch.id === 'yo' ? 0 : l.stitch.id === 'bobble' ? 4 : l.purl ? 1 : l.layer ? 3 : 2)

/** Renders one repeat to its own canvas, keeping it within what phones can allocate. */
export function fabricTile(chart: Chart, w: number, color: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const cols = chart.rows[0]!.length
  const limit = Math.min(4096 / cols, 4096 / (chart.rows.length * ROW_RATIO), Math.sqrt(8e6 / (cols * chart.rows.length * ROW_RATIO)))
  const size = Math.min(w, limit)
  canvas.width = Math.max(1, Math.round(cols * size))
  canvas.height = Math.max(1, Math.round(chart.rows.length * size * ROW_RATIO))
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / (cols * size), canvas.height / (chart.rows.length * size * ROW_RATIO))
  drawFabricTile(ctx, chart, size, color)
  return canvas
}
