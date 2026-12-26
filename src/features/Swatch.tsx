import { useEffect, useRef } from 'react'
import { chartWidth, isColorwork, type Chart } from '../core/chart'
import { ROW_RATIO } from '../render/fabric'
import { paintFabric } from '../render/sheet'
import { prepareCanvas } from '../ui/useSize'

/** Small enough to show a whole repeat, as long as stitches can still be told apart. */
const swatchSize = (chart: Chart) =>
  Math.max(5, Math.min(isColorwork(chart) ? 7 : 12, 180 / chartWidth(chart), 116 / chart.rows.length / ROW_RATIO))

export function Swatch({ chart, color }: { chart: Chart; color: string }) {
  const size = swatchSize(chart)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const { ctx, ratio } = prepareCanvas(ref.current!, 180, 116)
    paintFabric(ctx, chart, color, size, { x: 0, y: 0, width: 180, height: 116 }, ratio)
  }, [chart, color, size])
  return <canvas ref={ref} aria-hidden="true" />
}
