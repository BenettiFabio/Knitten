import { chartWidth, colorAt, isColorwork, stitchesInRow, type Chart } from '../core/chart'
import type { Fabric } from '../core/topology'
import { inkOn } from './color'
import { drawFabricTile, ROW_RATIO } from './fabric'
import { drawGlyph, type SymbolStyle } from './glyphs'

export const FONT = '"Nunito Variable", system-ui, sans-serif'

export interface ChartTheme {
  ink: string
  paper: string
  grid: string
  gridStrong: string
  alert: string
  accent: string
}

export const PRINT_THEME: ChartTheme = {
  ink: '#2b0f20',
  paper: '#ffffff',
  grid: '#c9b8c1',
  gridStrong: '#7d5f6f',
  alert: '#b3261e',
  accent: '#b4205a',
}

export interface ChartDrawing {
  cell: number
  /** Position of the top-left cell. */
  x: number
  y: number
  style: SymbolStyle
  theme: ChartTheme
  /** Main yarn, shown in the cells once the chart uses more than one colour. */
  color: string
  badRows?: Set<number>
  /** Visible size, to skip what is off screen. */
  viewport?: { width: number; height: number }
}

export function drawChart(ctx: CanvasRenderingContext2D, chart: Chart, d: ChartDrawing) {
  const { cell, x, y, theme, viewport } = d
  const w = chartWidth(chart)
  const h = chart.rows.length
  const right = x + w * cell
  const yarns = isColorwork(chart) ? [d.color, ...(chart.accents ?? [])] : null
  const bottom = y + h * cell
  const rowTop = (r: number) => y + (h - 1 - r) * cell
  const visible = (top: number) => !viewport || (top + cell > 0 && top < viewport.height)

  ctx.fillStyle = theme.paper
  ctx.fillRect(x, y, w * cell, h * cell)

  const lines = (every: (i: number) => boolean, color: string, width: number) => {
    ctx.beginPath()
    for (let c = 0; c <= w; c++) {
      if (!every(c)) continue
      const px = right - c * cell
      ctx.moveTo(px, y)
      ctx.lineTo(px, bottom)
    }
    for (let r = 0; r <= h; r++) {
      if (!every(r)) continue
      const py = bottom - r * cell
      ctx.moveTo(x, py)
      ctx.lineTo(right, py)
    }
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  lines(() => true, theme.grid, 1)
  lines((i) => i % 10 === 0, theme.gridStrong, 1.5)
  // Symbols go over the grid, so a cable is not cut by the cell lines.
  // From far away a picture reads better without the grid.
  const gap = cell < 9 ? 0 : 0.5
  chart.rows.forEach((row, r) => {
    const top = rowTop(r)
    if (!visible(top)) return
    for (const { col, stitch } of stitchesInRow(row)) {
      const left = x + col * cell
      if (viewport && (left > viewport.width || left + stitch.width * cell < 0)) continue
      const yarn = (c: number) => yarns?.[colorAt(chart, r, c)] ?? d.color
      if (yarns) {
        for (let c = col; c < col + stitch.width; c++) {
          ctx.fillStyle = yarn(c)
          // Leaves the grid visible around each stitch, not inside wide ones.
          const start = c === col ? gap : 0
          const end = c === col + stitch.width - 1 ? gap : 0
          ctx.fillRect(left + (c - col) * cell + start, top + gap, cell - start - end, cell - gap * 2)
        }
      } else if (stitch.width > 1) {
        ctx.fillStyle = theme.paper
        ctx.fillRect(left + 1, top + 1, stitch.width * cell - 2, cell - 2)
      }
      drawGlyph(ctx, stitch, left, top, cell, yarns ? inkOn(yarn(col)) : theme.ink, d.style, FONT)
    }
  })
  drawFrame(ctx, chart, d, cell)
  const size = labelSize(cell)
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${size}px ${FONT}`
  ctx.fillStyle = theme.ink
  ctx.textAlign = 'center'
  const colStep = cell < 20 ? 5 : 1
  for (let c = 1; c <= w; c++) {
    if (c % colStep && c !== 1) continue
    ctx.fillText(`${c}`, right - (c - 0.5) * cell, bottom + size * 0.95)
  }
}

/** The whole piece as fabric, in the place where drawChart puts the grid. */
export function drawPiece(ctx: CanvasRenderingContext2D, chart: Chart, fabric: Fabric, d: ChartDrawing) {
  const { cell, x, y, viewport } = d
  const rowH = cell * ROW_RATIO
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.rect(0, 0, chartWidth(chart) * cell, chart.rows.length * rowH)
  ctx.clip()
  const visible = viewport && { left: -x, top: -y, right: viewport.width - x, bottom: viewport.height - y }
  drawFabricTile(ctx, chart, cell, d.color, { fabric, visible, detail: cell >= 11 })
  ctx.restore()
  drawFrame(ctx, chart, d, rowH)
}

const labelSize = (cell: number) => Math.max(9, Math.min(15, cell * 0.46))

/** Outline, repeat frame and row numbers. */
function drawFrame(ctx: CanvasRenderingContext2D, chart: Chart, d: ChartDrawing, rowH: number) {
  const { cell, x, y, theme, viewport } = d
  const w = chartWidth(chart)
  const h = chart.rows.length
  const right = x + w * cell
  const rowTop = (r: number) => y + (h - 1 - r) * rowH
  if (chart.repeat) {
    const f = chart.repeat
    ctx.strokeStyle = theme.accent
    ctx.lineWidth = Math.max(2, cell * 0.11)
    ctx.strokeRect(x + f.col * cell, rowTop(f.row + f.height - 1), f.width * cell, f.height * rowH)
  }
  ctx.strokeStyle = theme.gridStrong
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w * cell, h * rowH)

  const size = labelSize(cell)
  const step = rowH < 13 ? 5 : 1
  ctx.textBaseline = 'middle'
  chart.rows.forEach((_, r) => {
    const n = r + 1
    const top = rowTop(r)
    const bad = d.badRows?.has(r)
    if ((viewport && (top + rowH < 0 || top > viewport.height)) || (n % step && n !== 1 && !bad)) return
    const onRight = chart.construction === 'round' || r % 2 === 0
    ctx.font = `${bad ? 800 : 600} ${size}px ${FONT}`
    ctx.fillStyle = bad ? theme.alert : theme.ink
    ctx.textAlign = onRight ? 'left' : 'right'
    ctx.fillText(bad ? `${n} !` : `${n}`, onRight ? right + 7 : x - 7, top + rowH / 2)
    if (bad) {
      ctx.globalAlpha = 0.13
      ctx.fillRect(x, top, w * cell, rowH)
      ctx.globalAlpha = 1
    }
  })
}
