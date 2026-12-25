import { useEffect, useRef, useState } from 'react'
import { STITCHES, stitch, type Category, type Stitch } from '../core/stitches'
import { FONT } from '../render/chart'
import { drawGlyph } from '../render/glyphs'
import { Icon, type IconName } from '../ui/Icon'
import { prepareCanvas } from '../ui/useSize'
import { useChartTheme } from '../ui/useTheme'
import { useStore, type Tool } from './store'

const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: 'draw', label: 'Disegna', icon: 'draw' },
  { id: 'fill', label: 'Riempi', icon: 'fill' },
  { id: 'erase', label: 'Cancella', icon: 'erase' },
  { id: 'move', label: 'Sposta', icon: 'move' },
]

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'base', label: 'Base' },
  { id: 'lace', label: 'Trina' },
  { id: 'cable', label: 'Trecce' },
  { id: 'shape', label: 'Altri' },
]

function Glyph({ s }: { s: Stitch }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const theme = useChartTheme()
  const style = useStore((st) => st.style)
  const size = s.width > 3 ? 22 : 28
  useEffect(() => {
    const { ctx } = prepareCanvas(ref.current!, s.width * size + 2, size + 2)
    ctx.translate(1, 1)
    ctx.fillStyle = theme.paper
    ctx.fillRect(0, 0, s.width * size, size)
    drawGlyph(ctx, s, 0, 0, size, theme.ink, theme.paper, style, FONT)
    ctx.strokeStyle = theme.gridStrong
    ctx.strokeRect(0, 0, s.width * size, size)
  }, [s, size, theme, style])
  return <canvas ref={ref} style={{ width: s.width * size + 2, height: size + 2 }} aria-hidden="true" />
}

export function Palette() {
  const { tool, setTool, stitchId, pickStitch } = useStore()
  const [category, setCategory] = useState<Category>(stitch(stitchId).category)
  return (
    <section className="palette" aria-label="Strumenti e punti">
      <div className="tools" role="group" aria-label="Strumenti">
        {TOOLS.map((t) => (
          <button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </div>
      <div className="categories" role="group" aria-label="Tipo di punto">
        {CATEGORIES.map((c) => (
          <button key={c.id} aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="stitches" role="group" aria-label="Punti">
        {STITCHES.filter((s) => s.category === category).map((s) => (
          <button
            key={s.id}
            className="stitch"
            aria-pressed={stitchId === s.id && tool !== 'erase' && tool !== 'move'}
            onClick={() => pickStitch(s.id)}
          >
            <Glyph s={s} />
            <span>{s.name}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
