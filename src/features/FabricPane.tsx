import { useDeferredValue, useEffect, useRef, useState } from 'react'
import { cropChart } from '../core/clip'
import { chartWidth, isColorwork } from '../core/chart'
import { ROW_RATIO } from '../render/fabric'
import { paintFabric } from '../render/sheet'
import { Icon } from '../ui/Icon'
import { prepareCanvas, useSize } from '../ui/useSize'
import { activeYarn, useStore, YARNS } from './store'

export function FabricPane() {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = useSize(box)
  const chart = useDeferredValue(useStore((s) => s.project.chart))
  const color = useDeferredValue(useStore((s) => s.project.color))
  const setYarnColor = useStore((s) => s.setYarnColor)
  const yarn = useStore(activeYarn)
  const current = useStore((s) => (yarn ? s.project.chart.accents![yarn - 1]! : s.project.color))
  const setColor = (hex: string) => setYarnColor(yarn, hex)
  const colorwork = isColorwork(chart)
  // Until the person zooms, pictures are shown from further away than textures.
  const [chosenSize, setChosenSize] = useState<number | null>(null)
  const stitchSize = chosenSize ?? (colorwork ? 12 : 24)
  const [repeat, setRepeat] = useState(true)

  useEffect(() => {
    if (!canvas.current || !size.width) return
    const { ctx, ratio } = prepareCanvas(canvas.current, size.width, size.height)
    if (repeat) {
      paintFabric(ctx, chart.repeat ? cropChart(chart, chart.repeat) : chart, color, stitchSize, { x: 0, y: 0, ...size }, ratio)
      return
    }
    const cols = chartWidth(chart)
    const rows = chart.rows.length * ROW_RATIO
    const s = Math.min((size.width - 40) / cols, (size.height - 40) / rows)
    const piece = { width: cols * s, height: rows * s }
    paintFabric(ctx, chart, color, s, { x: (size.width - piece.width) / 2, y: (size.height - piece.height) / 2, ...piece }, ratio)
  }, [chart, color, size, stitchSize, repeat])

  return (
    <section className="fabric-pane" aria-label="Tessuto">
      <div className="fabric-box" ref={box}>
        <canvas ref={canvas} role="img" aria-label="Anteprima del tessuto lavorato" />
      </div>
      <div className="fabric-tools">
        <div className="yarns" role="group" aria-label={`Colore del filo ${yarn + 1}`}>
          {YARNS.map((y) => (
            <button
              key={y.hex}
              className="yarn"
              style={{ background: y.hex }}
              aria-label={y.name}
              title={y.name}
              aria-pressed={y.hex === current}
              onClick={() => setColor(y.hex)}
            />
          ))}
          <label className="yarn custom" title="Altro colore">
            <Icon name="plus" />
            <input type="color" value={current} aria-label="Altro colore" onChange={(e) => setColor(e.target.value)} />
          </label>
        </div>
        <div className="fabric-view">
          <button className="chip" aria-pressed={repeat} onClick={() => setRepeat(!repeat)}>
            Ripeti motivo
          </button>
          <button className="icon-button" disabled={!repeat || stitchSize >= 48} onClick={() => setChosenSize(stitchSize + 6)} aria-label="Ingrandisci tessuto">
            <Icon name="plus" />
          </button>
          <button className="icon-button" disabled={!repeat || stitchSize <= 6} onClick={() => setChosenSize(stitchSize - 6)} aria-label="Rimpicciolisci tessuto">
            <Icon name="minus" />
          </button>
        </div>
      </div>
    </section>
  )
}
