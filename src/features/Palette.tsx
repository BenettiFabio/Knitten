import { useEffect, useRef, useState } from 'react'
import { COLOR_LIMIT, craftOf } from '../core/chart'
import { MOTIFS, yarnLetter, type Motif, type MotifGroup } from '../core/motifs'
import type { Shape } from '../core/shapes'
import { stitch, stitchesOf, type Category, type Stitch } from '../core/stitches'
import { FONT } from '../render/chart'
import { drawGlyph } from '../render/glyphs'
import { toBackup } from '../storage/backup'
import { fileName, saveFile } from '../storage/files'
import { Icon, type IconName } from '../ui/Icon'
import { prepareCanvas } from '../ui/useSize'
import { useChartTheme } from '../ui/useTheme'
import { PhotoDialog } from './PhotoDialog'
import { SelectionPanel } from './SelectionPanel'
import { activeMotif, activeYarn, FABRIC_STITCHES, useStore, type Tool } from './store'

const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: 'draw', label: 'Disegna', icon: 'draw' },
  { id: 'fill', label: 'Riempi', icon: 'fill' },
  { id: 'erase', label: 'Cancella', icon: 'erase' },
  { id: 'select', label: 'Seleziona', icon: 'select' },
  { id: 'move', label: 'Sposta', icon: 'move' },
]

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'base', label: 'Base' },
  { id: 'lace', label: 'Trina' },
  { id: 'cable', label: 'Trecce' },
  { id: 'shape', label: 'Altri' },
]

const CROCHET_CATEGORIES: typeof CATEGORIES = [
  { id: 'base', label: 'Base' },
  { id: 'lace', label: 'Traforo' },
  { id: 'cable', label: 'Rilievo' },
  { id: 'shape', label: 'Altri' },
]

const SHAPES: { id: Shape; label: string; hint: string }[] = [
  { id: 'hole', label: 'Foro', hint: 'Tocca per aprire un foro, toccalo di nuovo per chiuderlo. Trascina per farne una fila.' },
  { id: 'rope', label: 'Corda', hint: 'Trascina in su o in giù: la corda segue il dito, con gli incroci già calcolati.' },
  { id: 'braid-right', label: 'Treccia a destra', hint: 'Trascina in verticale, lunga quanto vuoi la treccia.' },
  { id: 'braid-left', label: 'Treccia a sinistra', hint: 'Trascina in verticale, lunga quanto vuoi la treccia.' },
]

function Glyph({ s }: { s: Stitch }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const theme = useChartTheme()
  const style = useStore((st) => st.style)
  // Very wide cables shrink to the room of a 3/3.
  const size = s.width > 3 ? Math.min(22, 132 / s.width) : 28
  useEffect(() => {
    const { ctx } = prepareCanvas(ref.current!, s.width * size + 2, size + 2)
    ctx.translate(1, 1)
    ctx.fillStyle = theme.paper
    ctx.fillRect(0, 0, s.width * size, size)
    drawGlyph(ctx, s, 0, 0, size, theme.ink, style, FONT)
    ctx.strokeStyle = theme.gridStrong
    ctx.strokeRect(0, 0, s.width * size, size)
  }, [s, size, theme, style])
  return <canvas ref={ref} style={{ width: s.width * size + 2, height: size + 2 }} aria-hidden="true" />
}

function MotifPreview({ motif, mirrored }: { motif: Motif; mirrored: boolean }) {
  const [w, h] = [motif.art[0]!.length, motif.art.length]
  const cells = (letter: string) => motif.art.flatMap((row, y) => [...row].flatMap((v, x) => (v === letter ? [`M${x} ${y}h1v1h-1z`] : []))).join('')
  const layers = motif.yarns ? motif.yarns.map((fill, i) => ({ fill, d: cells(yarnLetter(i)) })) : [{ fill: undefined, d: cells('x') }]
  return (
    <svg className="motif" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <g transform={mirrored ? `matrix(-1 0 0 1 ${w} 0)` : undefined}>
        {layers.map(({ fill, d }, i) => (
          <path key={i} d={d} fill={fill} />
        ))}
      </g>
    </svg>
  )
}

function Yarns() {
  const { project, tool, pickYarn, addYarn, removeYarn } = useStore()
  const active = useStore(activeYarn)
  const yarns = [project.color, ...(project.chart.accents ?? [])]
  return (
    <>
      {yarns.map((hex, i) => (
        <button key={i} className="stitch yarn-choice" aria-pressed={active === i && tool !== 'erase' && tool !== 'move'} onClick={() => pickYarn(i)}>
          <i style={{ background: hex }} />
          <span>{i ? `Filo ${i + 1}` : 'Filo 1, base'}</span>
        </button>
      ))}
      <button className="stitch yarn-choice" disabled={yarns.length >= COLOR_LIMIT} onClick={addYarn}>
        <Icon name="plus" />
        <span>Aggiungi filo</span>
      </button>
      <button className="stitch yarn-choice" disabled={!active} onClick={() => removeYarn(active)}>
        <Icon name="minus" />
        <span>Togli filo {active ? active + 1 : ''}</span>
      </button>
    </>
  )
}

const MOTIF_GROUPS: { id: MotifGroup | 'all'; label: string }[] = [
  { id: 'all', label: 'Tutte' },
  { id: 'cats', label: 'Mici' },
  { id: 'animals', label: 'Animali' },
  { id: 'nature', label: 'Natura' },
  { id: 'other', label: 'Altre' },
]

function Motifs({ group }: { group: MotifGroup | 'all' }) {
  const { motifId, pickMotif, mirrored, toggleMirrored, tool, ownMotifs, removeMotif } = useStore()
  const [photo, setPhoto] = useState(false)
  const own = ownMotifs.find((m) => m.id === motifId)
  // The same file as a full copy, holding just this motif: any device opens it from Progetti.
  const share = (m: Motif) => saveFile(fileName(m.name, 'knit.json'), new Blob([toBackup([], [m])], { type: 'application/json' }))
  return (
    <>
      <button className="stitch yarn-choice" aria-pressed={mirrored} onClick={toggleMirrored}>
        <Icon name="mirror" />
        <span>Specchia</span>
      </button>
      {own && (
        <>
          <button className="stitch yarn-choice" onClick={() => void share(own)}>
            <Icon name="download" />
            <span>Scarica figura</span>
          </button>
          <button className="stitch yarn-choice" onClick={() => removeMotif(motifId)}>
            <Icon name="close" />
            <span>Elimina figura</span>
          </button>
        </>
      )}
      <button className="stitch yarn-choice" onClick={() => setPhoto(true)}>
        <Icon name="photo" />
        <span>Da una foto</span>
      </button>
      {photo && <PhotoDialog onClose={() => setPhoto(false)} />}
      {[...(group === 'all' ? ownMotifs : []), ...MOTIFS.filter((m) => group === 'all' || m.group === group)].map((m) => (
        <button key={m.id} className="stitch" aria-pressed={motifId === m.id && tool === 'draw'} onClick={() => pickMotif(m.id)}>
          <MotifPreview motif={m} mirrored={mirrored} />
          <span>{m.name}</span>
        </button>
      ))}
    </>
  )
}

const HINTS = {
  color: 'Disegna con il filo scelto. La sua tinta si cambia dalla barra del tessuto.',
  motif: 'Tocca lo schema per timbrare la figura con il filo scelto in Colori.',
  ownYarns: 'Tocca lo schema per timbrare la figura: porta con sé i suoi colori.',
}

function Choices({ category }: { category: Category }) {
  const { tool, stitchId, pickStitch, mode, surface, shape, pickShape } = useStore()
  const craft = useStore((s) => craftOf(s.project.chart))
  const onFabric = surface === 'fabric'
  const motif = useStore(activeMotif)
  const hint = mode === 'shape' ? SHAPES.find((s) => s.id === shape)!.hint : mode === 'stitch' ? null : mode === 'motif' && motif.yarns ? HINTS.ownYarns : HINTS[mode]
  const relief = mode === 'stitch' || mode === 'shape'
  const [group, setGroup] = useState<MotifGroup | 'all'>('all')
  return (
    <>
      {hint && <p className="palette-hint">{hint}</p>}
      {mode === 'motif' && (
        <div className="motif-groups" role="group" aria-label="Tipo di figura">
          {MOTIF_GROUPS.map((g) => (
            <button key={g.id} aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>
      )}
      <div className="stitches" role="group" aria-label={{ stitch: 'Punti', shape: 'Punti', color: 'Fili', motif: 'Figure' }[mode]}>
        {mode === 'color' && <Yarns />}
        {mode === 'motif' && <Motifs group={group} />}
        {relief && stitchesOf(craft).filter((s) => (onFabric ? FABRIC_STITCHES.includes(s.id) : s.category === category)).map((s) => (
          <button
            key={s.id}
            className="stitch"
            aria-pressed={mode === 'stitch' && stitchId === s.id && tool !== 'erase' && tool !== 'move'}
            onClick={() => pickStitch(s.id)}
          >
            <Glyph s={s} />
            <span>{s.name}</span>
          </button>
        ))}
        {relief && onFabric && SHAPES.map((s) => (
          <button key={s.id} className="stitch yarn-choice" aria-pressed={mode === 'shape' && shape === s.id && tool === 'draw'} onClick={() => pickShape(s.id)}>
            <Icon name={s.id} />
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </>
  )
}

/** Shows what is being drawn and opens the choices, when the wide view hides them. */
function DrawerToggle() {
  const { tool, mode, stitchId, shape, mirrored, drawer, setDrawer } = useStore()
  const motif = useStore(activeMotif)
  const hex = useStore((s) => [s.project.color, ...(s.project.chart.accents ?? [])][activeYarn(s)])
  const label = tool === 'select' ? 'Azioni' : { stitch: 'Punti', shape: 'Punti', color: 'Fili', motif: 'Figure' }[mode]
  return (
    <button className="drawer-toggle" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>
      {tool === 'select' ? (
        <Icon name="copy" />
      ) : mode === 'shape' ? (
        <Icon name={shape} />
      ) : mode === 'color' ? (
        <i style={{ background: hex }} />
      ) : mode === 'motif' ? (
        <MotifPreview motif={motif} mirrored={mirrored} />
      ) : (
        <Glyph s={stitch(stitchId)} />
      )}
      {label}
    </button>
  )
}

/** Starts afresh when the project changes craft: stitches and groups are different. */
export function Palette() {
  const craft = useStore((s) => craftOf(s.project.chart))
  return <Tools key={craft} categories={craft === 'crochet' ? CROCHET_CATEGORIES : CATEGORIES} />
}

function Tools({ categories }: { categories: typeof CATEGORIES }) {
  const { tool, setTool, stitchId, mode, setMode, drawer, surface } = useStore()
  const onFabric = surface === 'fabric'
  const [category, setCategory] = useState<Category>(stitch(stitchId).category)
  return (
    <section className="palette" data-drawer={drawer} aria-label="Strumenti e punti">
      <div className="tools" role="group" aria-label="Strumenti">
        {TOOLS.map((t) => (
          <button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
        <DrawerToggle />
      </div>
      <div className={onFabric ? 'categories few' : 'categories'} role="group" aria-label="Tipo di punto">
        {onFabric && (
          <button aria-pressed={tool !== 'select' && (mode === 'stitch' || mode === 'shape')} onClick={() => mode !== 'shape' && setMode('stitch')}>
            Punti
          </button>
        )}
        {!onFabric && categories.map((c) => (
          <button
            key={c.id}
            aria-pressed={tool !== 'select' && mode === 'stitch' && category === c.id}
            onClick={() => {
              setCategory(c.id)
              setMode('stitch')
            }}
          >
            {c.label}
          </button>
        ))}
        <button aria-pressed={tool !== 'select' && mode === 'color'} onClick={() => setMode('color')}>
          Colori
        </button>
        <button aria-pressed={tool !== 'select' && mode === 'motif'} onClick={() => setMode('motif')}>
          Figure
        </button>
      </div>
      {tool === 'select' ? <SelectionPanel /> : <Choices category={category} />}
    </section>
  )
}
