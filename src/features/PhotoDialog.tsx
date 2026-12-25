import { useDeferredValue, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { MAX_SIZE, type Chart } from '../core/chart'
import { cm, heightInCm, widthInCm } from '../core/gauge'
import { clipFromPixels, MAX_PHOTO_YARNS, photoSize, SAMPLES } from '../core/photo'
import { drawFabricTile, ROW_RATIO } from '../render/fabric'
import { Dialog } from '../ui/Dialog'
import { prepareCanvas } from '../ui/useSize'
import { Choice } from './Choice'
import { Stepper } from './Stepper'
import { useStore } from './store'

/** Enough detail for the largest chart, without keeping a 50-megapixel photo in memory. */
const WORKING_SIZE = 1600
const BOX = 300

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

function pixelsOf(photo: HTMLCanvasElement, crop: Crop, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width * SAMPLES
  canvas.height = height * SAMPLES
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(photo, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height)
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data
}

export function PhotoDialog({ onClose }: { onClose(): void }) {
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const load = async (file: File) => {
    setError('')
    try {
      setPhoto(await readPhoto(file))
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
      {photo && <PhotoEditor photo={photo} name={name} onClose={onClose} />}
    </Dialog>
  )
}

function PhotoEditor({ photo, name, onClose }: { photo: HTMLCanvasElement; name: string; onClose(): void }) {
  const { project, create, copy, setTool, setSurface } = useStore()
  const { gauge } = project
  const [shape, setShape] = useState<Shape>('whole')
  const [zoom, setZoom] = useState(1)
  const [centre, setCentre] = useState({ x: 0.5, y: 0.5 })
  const [wanted, setWanted] = useState(50)
  const [yarns, setYarns] = useState(4)
  const [tidy, setTidy] = useState(true)
  const source = useRef<HTMLCanvasElement>(null)
  const result = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)

  const crop = useMemo(() => cropOf(photo, shape, zoom, centre), [photo, shape, zoom, centre])
  const aspect = crop.width / crop.height
  const size = photoSize(wanted, aspect, gauge ? gauge.rows / gauge.stitches : 1 / ROW_RATIO, MAX_SIZE)
  // Sliders and dragging stay smooth: the chart catches up.
  const settings = useDeferredValue(useMemo(() => ({ crop, width: size.width, height: size.height, yarns, tidy }), [crop, size.width, size.height, yarns, tidy]))
  const { clip, color } = useMemo(() => clipFromPixels(pixelsOf(photo, settings.crop, settings.width, settings.height), settings), [photo, settings])
  const chart = useMemo((): Chart => ({ construction: 'flat', ...clip }), [clip])

  const shown = { width: aspect >= 1 ? BOX : BOX * aspect, height: aspect >= 1 ? BOX / aspect : BOX }
  useEffect(() => {
    const { ctx } = prepareCanvas(source.current!, shown.width, shown.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(photo, crop.x, crop.y, crop.width, crop.height, 0, 0, shown.width, shown.height)
  }, [photo, crop, shown.width, shown.height])
  useEffect(() => {
    const [w, h] = [settings.width, settings.height]
    const cell = Math.min(BOX / w, BOX / (h * ROW_RATIO))
    const { ctx } = prepareCanvas(result.current!, w * cell, h * cell * ROW_RATIO)
    result.current!.style.width = `${w * cell}px`
    drawFabricTile(ctx, chart, cell, color, { detail: cell >= 8 })
  }, [chart, color, settings])

  const move = (e: PointerEvent) => {
    if (!drag.current) return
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
            style={{ width: shown.width }}
            role="img"
            aria-label="Parte della foto usata"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerMove={move}
            onPointerUp={stop}
            onPointerCancel={stop}
          />
          <figcaption>{zoom > 1 || shape !== 'whole' ? 'Trascina per inquadrare' : 'La tua foto'}</figcaption>
        </figure>
        <figure>
          <canvas ref={result} role="img" aria-label="Anteprima del tessuto" />
          <figcaption>
            {settings.width} maglie × {settings.height} ferri
            {gauge && `, circa ${cm(widthInCm(gauge, settings.width))} × ${cm(heightInCm(gauge, settings.height))}`}
          </figcaption>
        </figure>
      </div>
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
      <Stepper label="Colori" min={2} max={MAX_PHOTO_YARNS} value={yarns} onChange={setYarns} />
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
      <Choice<Shape> legend="Inquadratura" value={shape} options={SHAPES} onChange={setShape} />
      <label className="slider">
        Ingrandisci
        <input type="range" min={1} max={6} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      </label>
      <p className="hint">
        Meno colori vuol dire meno fili da portare sul retro. Se lo aggiungi allo schema aperto, il colore più presente prende il posto del filo di base.
      </p>
    </>
  )
}
