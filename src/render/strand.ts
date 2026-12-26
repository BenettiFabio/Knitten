import { mix } from './color'

export type Ctx = CanvasRenderingContext2D

export interface Yarn {
  base: string
  light: string
  shade: string
  dark: string
  ground: string
  hole: string
  /** Highlights and ply, not worth drawing on tiny stitches. */
  detail: boolean
}

export const yarnFrom = (hex: string, detail = true): Yarn => ({
  detail,
  base: hex,
  light: mix(hex, '#ffffff', 0.32),
  shade: mix(hex, '#1c0716', 0.24),
  dark: mix(hex, '#1c0716', 0.5),
  ground: mix(hex, '#1c0716', 0.36),
  hole: mix(hex, '#1c0716', 0.8),
})

/** A strand of yarn along a path: dark edge, body, highlight and ply marks. */
export function strand(ctx: Ctx, y: Yarn, w: number, thickness: number, points: number[], dim = false) {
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
