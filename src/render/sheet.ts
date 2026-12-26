import { chartWidth, craftOf, isColorwork, rowTerms, stitchesInRow, type Chart } from '../core/chart'
import { cropChart } from '../core/clip'
import { stitchesOf } from '../core/stitches'
import { drawChart, FONT, PRINT_THEME } from './chart'
import { fabricHeight, fabricTile, type BackView } from './fabric'
import { drawGlyph, type SymbolStyle } from './glyphs'

const TITLE_FONT = '"Fredoka Variable", system-ui, sans-serif'

export const usedStitches = (chart: Chart) => {
  const used = new Set(chart.rows.flatMap((r) => stitchesInRow(r).map((s) => s.stitch.id)))
  return stitchesOf(craftOf(chart)).filter((s) => used.has(s.id))
}

/** Phones refuse larger canvases, or run out of memory while saving them. */
export const SHEET_PIXELS = 10e6

/** The downloadable page: fabric on top, chart below, then the legend. */
export async function renderSheet(name: string, chart: Chart, color: string, style: SymbolStyle, maxPixels = SHEET_PIXELS): Promise<HTMLCanvasElement> {
  // Without its fonts the sheet is plainer, but still good.
  await Promise.allSettled([document.fonts.load(`600 40px ${TITLE_FONT}`), document.fonts.load(`700 20px ${FONT}`)])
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
  const motif = chart.repeat ? cropChart(chart, chart.repeat) : chart
  const motifCols = chartWidth(motif)
  const across = Math.max(1, Math.round(28 / motifCols))
  const stitchSize = bodyW / (motifCols * across)
  // Pictures are shown whole when they are not too tall.
  const repeatH = fabricHeight(motif) * stitchSize
  const fabricH = Math.round(isColorwork(chart) ? Math.min(Math.max(repeatH, bodyW * 0.4), bodyW * 1.2) : bodyW * 0.55)
  const chartY = titleH + fabricH + 44
  const legendY = chartY + rows * cell + 70
  const yarns = isColorwork(chart) ? [color, ...(chart.accents ?? [])] : []
  const yarnCols = Math.floor(bodyW / 190)
  const yarnY = legendY + 40 + legendRows * 58 + 20
  const noteY = yarnY + Math.ceil(yarns.length / yarnCols) * 58 + 20
  const height = noteY + (chart.repeat ? 50 : 0)

  const canvas = document.createElement('canvas')
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)))
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(scale, scale)

  ctx.fillStyle = PRINT_THEME.ink
  ctx.textBaseline = 'middle'
  let titleSize = 44
  ctx.font = `600 ${titleSize}px ${TITLE_FONT}`
  titleSize = Math.max(18, Math.min(titleSize, (titleSize * bodyW) / ctx.measureText(name).width))
  ctx.font = `600 ${titleSize}px ${TITLE_FONT}`
  ctx.fillText(name, side, 58, bodyW)

  paintFabric(ctx, motif, color, stitchSize, { x: side, y: titleH, width: bodyW, height: fabricH })

  drawChart(ctx, chart, { cell, x: side + (bodyW - chartW) / 2, y: chartY, style, theme: PRINT_THEME, color })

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
    drawGlyph(ctx, s, x, top, box, PRINT_THEME.ink, style, FONT)
    ctx.strokeStyle = PRINT_THEME.gridStrong
    ctx.lineWidth = 1.5
    ctx.strokeRect(x, top, box * s.width, box)
    ctx.fillStyle = PRINT_THEME.ink
    ctx.font = `600 20px ${FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(s.name, x + box * s.width + 14, y + legendCell / 2, bodyW / legendCols - box * s.width - 24)
  })
  yarns.forEach((hex, i) => {
    const x = side + (i % yarnCols) * 190
    const y = yarnY + Math.floor(i / yarnCols) * 58
    ctx.fillStyle = hex
    ctx.fillRect(x, y, legendCell, legendCell)
    ctx.strokeRect(x, y, legendCell, legendCell)
    ctx.fillStyle = PRINT_THEME.ink
    ctx.fillText(i ? `Filo ${i + 1}` : 'Filo 1, base', x + legendCell + 12, y + legendCell / 2)
  })
  if (chart.repeat) {
    const { row, col, width: w, height: h } = chart.repeat
    ctx.strokeStyle = PRINT_THEME.accent
    ctx.lineWidth = 4
    ctx.strokeRect(side, noteY - 10, legendCell, legendCell)
    ctx.fillText(
      `Riquadro da ripetere: ${w} maglie (dalla ${cols - col - w + 1} alla ${cols - col}) e ${h} ${rowTerms(chart).many} (da ${row + 1} a ${row + h})`,
      side + legendCell + 14,
      noteY - 10 + legendCell / 2,
      bodyW - legendCell - 14,
    )
  }
  return canvas
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Covers a box with repeats, starting from the bottom right like the chart does. The back starts from the left: it is the same piece, turned. */
export function paintFabric(ctx: CanvasRenderingContext2D, chart: Chart, color: string, stitchSize: number, box: Box, pixelRatio = 1, back?: BackView) {
  const tile = fabricTile(chart, stitchSize * pixelRatio, color, back)
  const w = chartWidth(chart) * stitchSize
  const h = fabricHeight(chart) * stitchSize
  const first = back ? box.x + Math.floor(box.width / w) * w : box.x + box.width - w
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.x, box.y, box.width, box.height)
  ctx.clip()
  for (let y = box.y + box.height - h; y > box.y - h; y -= h) {
    for (let x = first; x > box.x - w; x -= w) {
      // The extra half pixel hides seams between repeats.
      ctx.drawImage(tile, x, y, w + 0.5, h + 0.5)
    }
  }
  ctx.restore()
  // Gives the memory back now, instead of when the browser gets to it.
  tile.width = tile.height = 0
}
