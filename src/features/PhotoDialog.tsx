import { useDeferredValue, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { COLOR_LIMIT, craftOf, createChart, MAX_SIZE, plainStitch, rowTerms, type Chart } from '../core/chart'
import { putBack, sceneFromPixels, wipe, type Mask } from '../core/cutout'
import { cm, heightInCm, widthInCm } from '../core/gauge'
import { clipFromPixels, MAX_PHOTO_YARNS, photoSize, SAMPLES } from '../core/photo'
import { drawFabricTile, fabricHeight } from '../render/fabric'
import type { Craft } from '../core/stitches'
import { Dialog } from '../ui/Dialog'
import { Icon, type IconName } from '../ui/Icon'
import { prepareCanvas } from '../ui/useSize'
import { Choice } from './Choice'
import { Stepper } from './Stepper'
import { useStore, YARNS } from './store'

/** Enough detail for the largest chart, without keeping a 50-megapixel photo in memory. */
const WORKING_SIZE = 1600
const BOX = 300
/** Fine enough for a clean outline, small enough to follow the finger. */
const SCENE_SIZE = 480
/** Size of the finger on the photo, in CSS pixels. */
const BRUSH = 12

type Touch = 'frame' | 'wipe' | 'back' | 'pick'
const TOUCHES: { id: Touch; label: string; icon: IconName; hint: string }[] = [
  { id: 'frame', label: 'Inquadra', icon: 'move', hint: 'Trascina la foto per inquadrare.' },
  { id: 'wipe', label: 'Togli sfondo', icon: 'erase', hint: 'Tocca lo sfondo o passaci sopra: sparisce insieme alle parti vicine di colore simile.' },
  { id: 'back', label: 'Rimetti', icon: 'draw', hint: 'Passa sulle parti che vuoi riavere.' },
  { id: 'pick', label: 'Prendi colore', icon: 'plus', hint: 'Tocca un colore che non vuoi perdere, come gli occhi. Se è piccolo, ingrandisci la foto.' },
]

type Shape = 'whole' | 'square' | 'tall' | 'wide'
const SHAPES: [Shape, string][] = [
  ['whole', 'Foto intera'],
  ['square', 'Quadrata'],
  ['tall', 'Verticale'],
  ['wide', 'Orizzontale'],
]

async function readPhoto(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, WORKING_SIZE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')!
  // Transparent pictures lie on white.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

interface Crop {
  x: number
  y: number
  width: number
  height: number
}

/** The part of the photo in use. `centre` goes from 0 to 1 in both directions. */
function cropOf(photo: HTMLCanvasElement, shape: Shape, zoom: number, centre: { x: number; y: number }): Crop {
  const { width: w, height: h } = photo
  const aspect = { whole: w / h, square: 1, tall: 3 / 4, wide: 4 / 3 }[shape]
  const width = Math.min(w, h * aspect) / zoom
  const height = width / aspect
  const place = (at: number, size: number, room: number) => Math.max(0, Math.min(room - size, at * room - size / 2))
  return { x: place(centre.x, width, w), y: place(centre.y, height, h), width, height }
}

function sceneOf(photo: HTMLCanvasElement) {
  const scale = Math.min(1, SCENE_SIZE / Math.max(photo.width, photo.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(photo.width * scale))
  canvas.height = Math.max(1, Math.round(photo.height * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height)
  return sceneFromPixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
}

/** The mask as a picture, opaque where the background was taken away. */
function maskCanvas(mask: Mask, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const image = new ImageData(width, height)
  mask.forEach((m, i) => m && (image.data[i * 4 + 3] = 255))
  canvas.getContext('2d')!.putImageData(image, 0, 0)
  return canvas
}

/** Draws the framed part of the photo, leaving out what was taken away. */
function drawCrop(ctx: CanvasRenderingContext2D, photo: HTMLCanvasElement, crop: Crop, away: HTMLCanvasElement | null, width: number, height: number) {
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(photo, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height)
  if (!away) return
  const [sx, sy] = [away.width / photo.width, away.height / photo.height]
  ctx.globalCompositeOperation = 'destination-out'
  ctx.drawImage(away, crop.x * sx, crop.y * sy, crop.width * sx, crop.height * sy, 0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
}

/** Average colour of a small spot, so that a single odd pixel does not matter. */
function colorIn(photo: HTMLCanvasElement, x: number, y: number, radius: number) {
  const size = Math.max(1, Math.round(radius * 2))
  const left = Math.max(0, Math.min(photo.width - size, Math.round(x - radius)))
  const top = Math.max(0, Math.min(photo.height - size, Math.round(y - radius)))
  const { data } = photo.getContext('2d')!.getImageData(left, top, size, size)
  const sum = [0, 0, 0]
  data.forEach((v, i) => i % 4 < 3 && (sum[i % 4]! += v))
  return `#${sum.map((v) => Math.round(v / (size * size)).toString(16).padStart(2, '0')).join('')}`
}

function pixelsOf(photo: HTMLCanvasElement, crop: Crop, away: HTMLCanvasElement | null, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width * SAMPLES
  canvas.height = height * SAMPLES
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  drawCrop(ctx, photo, crop, away, canvas.width, canvas.height)
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data
}

export function PhotoDialog({ onClose }: { onClose(): void }) {
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null)
  const [name, setName] = useState('')
  const [photoKey, setPhotoKey] = useState(0)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const load = async (file: File) => {
    setError('')
    try {
      setPhoto(await readPhoto(file))
      setPhotoKey((k) => k + 1)
      setName(file.name.replace(/\.[^.]*$/, '').slice(0, 80))
    } catch {
      setError('Non riesco ad aprire questa immagine. Prova con una foto JPG o PNG, oppure con uno screenshot.')
    }
  }
  return (
    <Dialog title="Da una foto" onClose={onClose}>
      {!photo && <p>Scegli una foto con un soggetto chiaro e pochi colori: diventa uno schema jacquard da ritoccare. La foto resta sul dispositivo.</p>}
      <div className="actions">
        <button className={photo ? 'secondary' : 'primary'} onClick={() => input.current!.click()}>
          {photo ? 'Cambia foto' : 'Scegli una foto'}
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          aria-label="Foto"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void load(file)
          }}
        />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {photo && <PhotoEditor key={photoKey} photo={photo} name={name} onClose={onClose} />}
    </Dialog>
  )
}

function PhotoEditor({ photo, name, onClose }: { photo: HTMLCanvasElement; name: string; onClose(): void }) {
  const { project, create, copy, setTool, setSurface } = useStore()
  // Another craft has another swatch.
  const [craft, setCraft] = useState(craftOf(project.chart))
  const gauge = craft === craftOf(project.chart) ? project.gauge : undefined
  const [shape, setShape] = useState<Shape>('whole')
  const [zoom, setZoom] = useState(1)
  const [centre, setCentre] = useState({ x: 0.5, y: 0.5 })
  const [wanted, setWanted] = useState(50)
  const [yarns, setYarns] = useState(4)
  const [tidy, setTidy] = useState(true)
  const source = useRef<HTMLCanvasElement>(null)
  const result = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const [touch, setTouch] = useState<Touch>('frame')
  /** How far from the touched colour the background still counts as the same. */
  const [reach, setReach] = useState(0.1)
  const [masks, setMasks] = useState<Mask[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [ground, setGround] = useState(YARNS[0]!.hex)
  const scene = useMemo(() => sceneOf(photo), [photo])
  const mask = masks.at(-1)
  const away = useMemo(() => (mask ? maskCanvas(mask, scene.width, scene.height) : null), [mask, scene])
  const maxPicked = COLOR_LIMIT - 1 - yarns

  const crop = useMemo(() => cropOf(photo, shape, zoom, centre), [photo, shape, zoom, centre])
  const aspect = crop.width / crop.height
  const size = photoSize(wanted, aspect, gauge ? gauge.rows / gauge.stitches : 1 / fabricHeight(createChart(1, 1, 'flat', craft)), MAX_SIZE)
  // Sliders and dragging stay smooth: the chart catches up.
  const settings = useDeferredValue(useMemo(() => ({ crop, away, plain: plainStitch(craft), width: size.width, height: size.height, yarns, tidy, picked, ground }), [crop, away, craft, size.width, size.height, yarns, tidy, picked, ground]))
  const { clip, color } = useMemo(() => clipFromPixels(pixelsOf(photo, settings.crop, settings.away, settings.width, settings.height), settings), [photo, settings])
  const chart = useMemo((): Chart => ({ construction: 'flat', ...(clip.rows[0]![0] === 'sc' && { craft: 'crochet' }), ...clip }), [clip])

  const shown = { width: aspect >= 1 ? BOX : BOX * aspect, height: aspect >= 1 ? BOX / aspect : BOX }
  useEffect(() => {
    const { ctx } = prepareCanvas(source.current!, shown.width, shown.height)
    drawCrop(ctx, photo, crop, away, shown.width, shown.height)
    if (!away) return
    // What was taken away stays faintly visible, to put it back where needed.
    ctx.globalCompositeOperation = 'destination-over'
    ctx.globalAlpha = 0.25
    ctx.drawImage(photo, crop.x, crop.y, crop.width, crop.height, 0, 0, shown.width, shown.height)
    ctx.globalAlpha = 1
    ctx.fillStyle = ground
    ctx.fillRect(0, 0, shown.width, shown.height)
    ctx.globalCompositeOperation = 'source-over'
  }, [photo, crop, away, ground, shown.width, shown.height])
  useEffect(() => {
    const w = settings.width
    const cell = Math.min(BOX / w, BOX / fabricHeight(chart))
    const { ctx } = prepareCanvas(result.current!, w * cell, fabricHeight(chart) * cell)
    result.current!.style.width = `${w * cell}px`
    drawFabricTile(ctx, chart, cell, color, { detail: cell >= 8 })
  }, [chart, color, settings])

  /** Works on the last mask, so that a whole stroke is one step to undo. */
  const rub = (e: PointerEvent, first: boolean) => {
    const box = e.currentTarget.getBoundingClientRect()
    const perPixel = ((crop.width / box.width) * scene.width) / photo.width
    const at = (x: number, y: number) => [
      ((crop.x + ((x - box.left) / box.width) * crop.width) / photo.width) * scene.width,
      ((crop.y + ((y - box.top) / box.height) * crop.height) / photo.height) * scene.height,
    ] as const
    const from = drag.current!
    const steps = first ? 1 : Math.max(1, Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / BRUSH))
    const points = Array.from({ length: steps }, (_, i) => at(from.x + ((e.clientX - from.x) * (i + 1)) / steps, from.y + ((e.clientY - from.y) * (i + 1)) / steps))
    const radius = BRUSH * perPixel
    setMasks((all) => {
      const start = all.at(-1) ?? new Uint8Array(scene.width * scene.height)
      const next = points.reduce((m, [x, y]) => (touch === 'wipe' ? wipe(m, scene, x, y, radius, reach) : putBack(m, scene, x, y, radius)), start)
      return [...(first ? all.slice(-19) : all.slice(0, -1)), next]
    })
  }
  const pick = (e: PointerEvent) => {
    if (picked.length >= maxPicked) return
    const box = e.currentTarget.getBoundingClientRect()
    const scale = crop.width / box.width
    const hex = colorIn(photo, crop.x + (e.clientX - box.left) * scale, crop.y + (e.clientY - box.top) * scale, 2 * scale)
    if (!picked.includes(hex)) setPicked([...picked, hex])
  }
  const move = (e: PointerEvent) => {
    if (!drag.current || touch === 'pick') return
    if (touch !== 'frame') {
      rub(e, false)
      drag.current = { x: e.clientX, y: e.clientY }
      return
    }
    const scale = crop.width / e.currentTarget.getBoundingClientRect().width
    const shift = (from: number, delta: number, part: number, room: number) =>
      Math.max(part / 2, Math.min(room - part / 2, from * room - delta * scale)) / room
    setCentre({
      x: shift((crop.x + crop.width / 2) / photo.width, e.clientX - drag.current.x, crop.width, photo.width),
      y: shift((crop.y + crop.height / 2) / photo.height, e.clientY - drag.current.y, crop.height, photo.height),
    })
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const stop = () => (drag.current = null)

  return (
    <>
      <div className="photo">
        <figure>
          <canvas
            ref={source}
            className="photo-source"
            style={{ width: shown.width, cursor: touch === 'frame' ? undefined : 'crosshair' }}
            role="img"
            aria-label="Parte della foto usata"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, y: e.clientY }
              if (touch === 'pick') pick(e)
              else if (touch !== 'frame') rub(e, true)
            }}
            onPointerMove={move}
            onPointerUp={stop}
            onPointerCancel={stop}
          />
          <figcaption>La tua foto</figcaption>
        </figure>
        <figure>
          <canvas ref={result} role="img" aria-label="Anteprima del tessuto" />
          <figcaption>
            {settings.width} maglie × {settings.height} {rowTerms(chart).many}
            {gauge && `, circa ${cm(widthInCm(gauge, settings.width))} × ${cm(heightInCm(gauge, settings.height))}`}
          </figcaption>
        </figure>
      </div>
      <div className="photo-tools" role="group" aria-label="Cosa fa il dito sulla foto">
        {TOUCHES.map((t) => (
          <button key={t.id} aria-pressed={touch === t.id} onClick={() => setTouch(t.id)}>
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </div>
      <p className="hint">{TOUCHES.find((t) => t.id === touch)!.hint}</p>
      <label className="slider">
        Ingrandisci
        <input type="range" min={1} max={6} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      </label>
      {(touch === 'wipe' || touch === 'back') && (
        <>
          {touch === 'wipe' && (
            <label className="slider">
              Quanto sfondo prende
              <input type="range" min={0} max={0.25} step={0.01} value={reach} onChange={(e) => setReach(Number(e.target.value))} />
            </label>
          )}
          <div className="actions">
            <button className="secondary" disabled={!masks.length} onClick={() => setMasks(masks.slice(0, -1))}>
              Annulla l’ultimo tocco
            </button>
          </div>
        </>
      )}
      {mask && (
        <section>
          <h3>Colore dello sfondo</h3>
          <div className="grounds">
            {YARNS.map((y) => (
              <button key={y.hex} aria-label={`Sfondo ${y.name.toLowerCase()}`} aria-pressed={ground === y.hex} style={{ background: y.hex }} onClick={() => setGround(y.hex)} />
            ))}
          </div>
        </section>
      )}
      {(touch === 'pick' || picked.length > 0) && (
        <section>
          <h3>Colori presi dalla foto</h3>
          {picked.length === 0 && <p className="hint">Ancora nessuno.</p>}
          {picked.length >= maxPicked && <p className="hint">Hai raggiunto il massimo di {COLOR_LIMIT} fili.</p>}
          <div className="grounds">
            {picked.map((hex, i) => (
              <button key={hex} aria-label={`Togli il colore ${i + 1}`} style={{ background: hex }} onClick={() => setPicked(picked.filter((p) => p !== hex))}>
                <Icon name="close" />
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="actions">
        <button
          className="primary"
          onClick={() => {
            create({ name: name || 'Da una foto', chart, color, gauge })
            onClose()
          }}
        >
          Crea un nuovo schema
        </button>
        <button
          className="secondary"
          onClick={() => {
            setSurface('chart')
            setTool('select')
            copy(clip)
            onClose()
          }}
        >
          Aggiungi a quello aperto
        </button>
      </div>
      <Stepper label="Maglie" max={size.maxWidth} value={size.width} onChange={setWanted} />
      <Stepper label="Colori" min={2} max={Math.min(MAX_PHOTO_YARNS, COLOR_LIMIT - 1 - picked.length)} value={yarns} onChange={setYarns} />
      <div className="yarn-key" aria-label="Fili trovati">
        {[color, ...clip.accents!].map((hex) => (
          <span key={hex}>
            <i style={{ background: hex }} />
          </span>
        ))}
      </div>
      <label className="check">
        <input type="checkbox" checked={tidy} onChange={(e) => setTidy(e.target.checked)} />
        Togli le maglie isolate
      </label>
      <Choice<Craft>
        legend="Come lo lavori?"
        value={craft}
        onChange={setCraft}
        options={[
          ['knit', 'Ai ferri'],
          ['crochet', 'A uncinetto, a maglia bassa'],
        ]}
      />
      <Choice<Shape> legend="Inquadratura" value={shape} options={SHAPES} onChange={setShape} />
      <p className="hint">
        Meno colori vuol dire meno fili da portare sul retro. Se lo aggiungi allo schema aperto, il primo colore qui sopra prende il posto del filo di base.
      </p>
    </>
  )
}
