import { chartWidth, stitchesInRow, type Chart } from '../core/chart'
import { STITCHES } from '../core/stitches'
import { drawChart, FONT, PRINT_THEME } from './chart'
import { fabricTile, ROW_RATIO } from './fabric'
import { drawGlyph, type SymbolStyle } from './glyphs'

const TITLE_FONT = '"Fredoka Variable", system-ui, sans-serif'

export const usedStitches = (chart: Chart) => {
  const used = new Set(chart.rows.flatMap((r) => stitchesInRow(r).map((s) => s.stitch.id)))
  return STITCHES.filter((s) => used.has(s.id))
}

/** The downloadable page: fabric on top, chart below, then the legend. */
export async function renderSheet(name: string, chart: Chart, color: string, style: SymbolStyle): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load(`600 40px ${TITLE_FONT}`), document.fonts.load(`700 20px ${FONT}`)])
  const cols = chartWidth(chart)
  const rows = chart.rows.length
  const cell = Math.max(24, Math.min(56, 1300 / cols, 3200 / rows))
  const side = 76
  const chartW = cols * cell
  const bodyW = Math.max(chartW, 760)
  const width = bodyW + side * 2

  const stitches = usedStitches(chart)
  const legendCell = 40
  const legendCols = Math.max(1, Math.floor(bodyW / 420))
  const legendRows = Math.ceil(stitches.length / legendCols)

  const titleH = 110
  const fabricH = Math.round(bodyW * 0.55)
  const chartY = titleH + fabricH + 44
  const legendY = chartY + rows * cell + 70
  const height = legendY + 40 + legendRows * 58 + 40

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = PRINT_THEME.ink
  ctx.textBaseline = 'middle'
  let titleSize = 44
  ctx.font = `600 ${titleSize}px ${TITLE_FONT}`
  titleSize = Math.max(18, Math.min(titleSize, (titleSize * bodyW) / ctx.measureText(name).width))
  ctx.font = `600 ${titleSize}px ${TITLE_FONT}`
  ctx.fillText(name, side, 58, bodyW)

  const across = Math.max(1, Math.round(28 / cols))
  paintFabric(ctx, chart, color, bodyW / (cols * across), { x: side, y: titleH, width: bodyW, height: fabricH })

  drawChart(ctx, chart, { cell, x: side + (bodyW - chartW) / 2, y: chartY, style, theme: PRINT_THEME })

  ctx.textAlign = 'left'
  ctx.fillStyle = PRINT_THEME.ink
  ctx.font = `600 26px ${TITLE_FONT}`
  ctx.fillText(chart.construction === 'flat' ? 'Legenda, lavoro in piano visto dal diritto' : 'Legenda, lavoro in tondo', side, legendY)
  stitches.forEach((s, i) => {
    const x = side + (i % legendCols) * (bodyW / legendCols)
    const y = legendY + 34 + Math.floor(i / legendCols) * 58
    const scale = Math.min(1, 150 / (s.width * legendCell))
    const box = legendCell * scale
    const top = y + (legendCell - box) / 2
    drawGlyph(ctx, s, x, top, box, PRINT_THEME.ink, '#ffffff', style, FONT)
    ctx.strokeStyle = PRINT_THEME.gridStrong
    ctx.lineWidth = 1.5
    ctx.strokeRect(x, top, box * s.width, box)
    ctx.fillStyle = PRINT_THEME.ink
    ctx.font = `600 20px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(s.name, x + box * s.width + 14, y + legendCell / 2, bodyW / legendCols - box * s.width - 24)
  })
  return canvas
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Covers a box with repeats, starting from the bottom right like the chart does. */
export function paintFabric(ctx: CanvasRenderingContext2D, chart: Chart, color: string, stitchSize: number, box: Box, pixelRatio = 1) {
  const tile = fabricTile(chart, stitchSize * pixelRatio, color)
  const w = chartWidth(chart) * stitchSize
  const h = chart.rows.length * stitchSize * ROW_RATIO
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.x, box.y, box.width, box.height)
  ctx.clip()
  for (let y = box.y + box.height - h; y > box.y - h; y -= h) {
    for (let x = box.x + box.width - w; x > box.x - w; x -= w) {
      // The extra half pixel hides seams between repeats.
      ctx.drawImage(tile, x, y, w + 0.5, h + 0.5)
    }
  }
  ctx.restore()
}
