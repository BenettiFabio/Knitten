import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { chartWidth, colorAt, fillRect, headOf, isColorwork, landingCol, paintColor, placeStitch, validate, type Cell, type Chart } from '../core/chart'
import { advise } from '../core/advice'
import { pasteClip } from '../core/clip'
import { motifSize, stampMotif } from '../core/motifs'
import { stitch } from '../core/stitches'
import { drawChart } from '../render/chart'
import { Icon } from '../ui/Icon'
import { prepareCanvas, useSize } from '../ui/useSize'
import { useChartTheme } from '../ui/useTheme'
import { activeMotif, activeYarn, useSelectedArea, useStore } from './store'

interface View {
  cell: number
  x: number
  y: number
}

const LABELS = { x: 36, top: 12, bottom: 28 }
const MIN_CELL = 6
const MAX_CELL = 72
/** How far a finger must travel, in pixels, before it draws: leaves time for a second finger to land. */
const TOUCH_SLOP = 8

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function fitView(chart: Chart, width: number, height: number): View {
  const w = chartWidth(chart)
  const h = chart.rows.length
  const roomW = width - LABELS.x * 2
  const roomH = height - LABELS.top - LABELS.bottom
  // Pictures must be seen whole; symbols must stay readable.
  const cell = clamp(Math.min(roomW / w, roomH / h), isColorwork(chart) ? 8 : 18, 44)
  // When it does not all fit, start from row 1, stitch 1.
  const x = cell * w > roomW ? width - LABELS.x - cell * w : (width - cell * w) / 2
  const y = cell * h > roomH ? height - LABELS.bottom - cell * h : LABELS.top + (roomH - cell * h) / 2
  return { cell, x, y }
}

/** Keeps at least a corner of the chart in sight. */
function keepVisible(v: View, chart: Chart, width: number, height: number): View {
  const edge = 60
  return {
    ...v,
    x: clamp(v.x, edge - chartWidth(chart) * v.cell, width - edge),
    y: clamp(v.y, edge - chart.rows.length * v.cell, height - edge),
  }
}

/** A view chosen by the person, with the pane it was chosen in. */
interface Moved {
  projectId: string
  view: View
  width: number
  height: number
}

type Gesture =
  | { kind: 'draw'; start: Cell; last: Cell; waiting: { x: number; y: number } | null }
  | { kind: 'fill'; start: Cell }
  | { kind: 'stamp' }
  | { kind: 'select'; start: Cell }
  | { kind: 'pan'; x: number; y: number }
  | { kind: 'pinch'; distance: number; x: number; y: number }

const HINT_KEY = 'two-fingers-known'
const readHint = () => {
  try {
    return !localStorage.getItem(HINT_KEY)
  } catch {
    return true
  }
}

export function ChartCanvas() {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = useSize(box)
  const theme = useChartTheme()
  const chart = useStore((s) => s.project.chart)
  const projectId = useStore((s) => s.project.id)
  const color = useStore((s) => s.project.color)
  const { style, tool, mode, stitchId, mirrored, clip, select } = useStore()
  const motif = useStore(activeMotif)
  const selected = useSelectedArea()
  const pasting = useStore((s) => s.pasting && s.tool === 'select')
  const activeColor = useStore(activeYarn)
  const { wide, setWide, undo, redo } = useStore()
  const [canUndo, canRedo] = [useStore((s) => s.past.length > 0), useStore((s) => s.future.length > 0)]
  const [moved, setMoved] = useState<Moved | null>(null)
  const [hint, setHint] = useState(readHint)
  const [cursor, setCursor] = useState<Cell | null>(null)
  const [area, setArea] = useState<{ a: Cell; b: Cell } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture | null>(null)

  // Until the person pans or zooms, the chart stays fitted to the pane.
  const viewFrom = useCallback(
    (m: Moved | null): View => {
      if (m?.projectId !== projectId) return fitView(chart, size.width, size.height)
      // When menus open or close, what was in the middle stays in the middle.
      const [dx, dy] = [(size.width - m.width) / 2, (size.height - m.height) / 2]
      return dx || dy ? keepVisible({ ...m.view, x: m.view.x + dx, y: m.view.y + dy }, chart, size.width, size.height) : m.view
    },
    [projectId, chart, size],
  )
  const view = useMemo(() => viewFrom(moved), [viewFrom, moved])
  const issues = useMemo(() => validate(chart), [chart])
  const advice = useMemo(() => advise(chart), [chart])
  const badRows = useMemo(() => new Set(issues.map((i) => i.row)), [issues])
  // Colour and motif modes work on single cells, whatever stitch lies there.
  const brush = tool === 'erase' || mode !== 'stitch' ? 'k' : stitchId
  const ink = tool === 'erase' ? 0 : activeColor
  const stamping = pasting || (mode === 'motif' && tool === 'draw')

  /** Applies the current tool to the area between two cells. */
  const apply = (c: Chart, a: Cell, b: Cell) => (mode === 'stitch' ? fillRect(c, a, b, brush) : paintColor(c, a, b, ink))
  /** Bottom-left cell of what is being placed, centred on the pointer. */
  const stampOrigin = (at: Cell): Cell => {
    const { width, height } = pasting && clip ? { width: clip.rows[0]!.length, height: clip.rows.length } : motifSize(motif)
    return { row: at.row - Math.floor(height / 2), col: at.col - Math.floor(width / 2) }
  }
  const stamp = (at: Cell) => {
    const o = stampOrigin(at)
    useStore.getState().edit((c) => (pasting && clip ? pasteClip(c, clip, o) : stampMotif(c, motif, o.row, o.col, ink, mirrored)))
  }

  // Each change starts from the latest view, not the drawn one: two fingers send two moves per frame.
  const changeView = useCallback(
    (change: (v: View) => View) =>
      setMoved((m) => ({ projectId, ...size, view: keepVisible(change(viewFrom(m)), chart, size.width, size.height) })),
    [projectId, chart, size, viewFrom],
  )
  const zoomAt = useCallback(
    (factor: number, px: number, py: number, dx = 0, dy = 0) =>
      changeView((from) => {
        const cell = clamp(from.cell * factor, MIN_CELL, MAX_CELL)
        const k = cell / from.cell
        return { cell, x: px - (px - from.x) * k + dx, y: py - (py - from.y) * k + dy }
      }),
    [changeView],
  )

  useEffect(() => {
    if (!canvas.current || !size.width) return
    const { ctx } = prepareCanvas(canvas.current, size.width, size.height)
    drawChart(ctx, chart, { ...view, style, theme, color, badRows, viewport: size })
    const outline = (a: Cell, b: Cell) => {
      const left = view.x + Math.min(a.col, b.col) * view.cell
      const top = view.y + (chart.rows.length - 1 - Math.max(a.row, b.row)) * view.cell
      ctx.strokeStyle = theme.accent
      ctx.lineWidth = 3
      ctx.strokeRect(left, top, (Math.abs(a.col - b.col) + 1) * view.cell, (Math.abs(a.row - b.row) + 1) * view.cell)
    }
    if (area) outline(area.a, area.b)
    else if (selected && tool === 'select' && !pasting) {
      outline(selected, { row: selected.row + selected.height - 1, col: selected.col + selected.width - 1 })
    }
    if (area) return
    if (cursor && pasting && clip) {
      const o = stampOrigin(cursor)
      outline(o, { row: o.row + clip.rows.length - 1, col: o.col + clip.rows[0]!.length - 1 })
    } else if (cursor && stamping) {
      const { width, height } = motifSize(motif)
      const o = stampOrigin(cursor)
      const ghost = stampMotif({ construction: 'flat', rows: Array.from({ length: height }, () => Array<string>(width).fill('k')) }, motif, 0, 0, 1, mirrored)
      ctx.globalAlpha = 0.45
      ctx.fillStyle = theme.accent
      ghost.colors!.forEach((row, r) =>
        row.forEach((on, c) => {
          if (on) ctx.fillRect(view.x + (o.col + c) * view.cell, view.y + (chart.rows.length - 1 - o.row - r) * view.cell, view.cell, view.cell)
        }),
      )
      ctx.globalAlpha = 1
    } else if (cursor && tool !== 'move' && tool !== 'select' && cursor.row < chart.rows.length) {
      const col = landingCol(chartWidth(chart), brush, cursor.col)
      if (col !== null) outline({ row: cursor.row, col }, { row: cursor.row, col: col + stitch(brush).width - 1 })
    }
  }, [chart, view, size, style, theme, badRows, cursor, area, tool, brush, color, stamping, motif, mirrored, selected, pasting, clip])

  // Wheel needs a non-passive listener to stop the page from zooming.
  useEffect(() => {
    const el = canvas.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.004), e.offsetX, e.offsetY)
      else changeView((v) => ({ ...v, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX), y: v.y - (e.shiftKey ? 0 : e.deltaY) }))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt, changeView])

  const cellAt = (x: number, y: number, clamped = false): Cell | null => {
    const w = chartWidth(chart)
    const h = chart.rows.length
    const col = Math.floor((x - view.x) / view.cell)
    const row = h - 1 - Math.floor((y - view.y) / view.cell)
    if (clamped) return { row: clamp(row, 0, h - 1), col: clamp(col, 0, w - 1) }
    return col >= 0 && col < w && row >= 0 && row < h ? { row, col } : null
  }
  const local = (e: PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const pinchState = () => {
    const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }]
    return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  /** Paints from one cell to the next without gaps, keeping wide stitches aligned to where the drag began. */
  const paint = (start: Cell, from: Cell, to: Cell) => {
    const w = stitch(brush).width
    const steps = Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row), 1)
    useStore.getState().strokeEdit((c) => {
      let next = c
      for (let i = 0; i <= steps; i++) {
        const row = Math.round(from.row + ((to.row - from.row) * i) / steps)
        const raw = Math.round(from.col + ((to.col - from.col) * i) / steps)
        const col = start.col + Math.floor((raw - start.col) / w) * w
        const dragged = col !== start.col || row !== start.row
        if (w > 1 && dragged && (col < 0 || col + w > chartWidth(c))) continue
        next = mode === 'stitch' ? placeStitch(next, row, col, brush) : paintColor(next, { row, col }, { row, col }, ink)
      }
      return next
    })
  }

  const dismissHint = () => {
    if (!hint) return
    setHint(false)
    try {
      localStorage.setItem(HINT_KEY, 'yes')
    } catch {
      // It will just be shown again next time.
    }
  }

  const beginDrawing = (start: Cell) => {
    useStore.getState().beginStroke()
    paint(start, start, start)
  }

  const onPointerDown = (e: PointerEvent) => {
    const p = local(e)
    canvas.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size === 2) {
      // The first finger may have started drawing: a pinch is never an edit.
      useStore.getState().cancelStroke()
      setArea(null)
      setCursor(null)
      gesture.current = { kind: 'pinch', ...pinchState() }
      dismissHint()
      return
    }
    if (pointers.current.size > 2) return
    const cell = cellAt(p.x, p.y)
    if (tool === 'move' || e.button === 1 || !cell) {
      gesture.current = { kind: 'pan', ...p }
    } else if (e.button === 0) {
      setCursor(cell)
      if (tool === 'fill') {
        gesture.current = { kind: 'fill', start: cell }
        setArea({ a: cell, b: cell })
      } else if (stamping) {
        // Placed on release, so it can be positioned first and a pinch never stamps.
        gesture.current = { kind: 'stamp' }
      } else if (tool === 'select') {
        gesture.current = { kind: 'select', start: cell }
        setArea({ a: cell, b: cell })
      } else {
        const start = { row: cell.row, col: landingCol(chartWidth(chart), brush, cell.col) ?? cell.col }
        const waiting = e.pointerType === 'touch' ? p : null
        gesture.current = { kind: 'draw', start, last: cell, waiting }
        if (!waiting) beginDrawing(start)
      }
    }
  }

  const onPointerMove = (e: PointerEvent) => {
    const p = local(e)
    if (!pointers.current.has(e.pointerId)) {
      if (e.pointerType === 'mouse') setCursor(cellAt(p.x, p.y))
      return
    }
    pointers.current.set(e.pointerId, p)
    const g = gesture.current
    if (g?.kind === 'pinch' && pointers.current.size >= 2) {
      const now = pinchState()
      zoomAt(now.distance / g.distance, g.x, g.y, now.x - g.x, now.y - g.y)
      gesture.current = { kind: 'pinch', ...now }
    } else if (g?.kind === 'pan') {
      changeView((v) => ({ ...v, x: v.x + p.x - g.x, y: v.y + p.y - g.y }))
      gesture.current = { kind: 'pan', ...p }
    } else if (g?.kind === 'fill' || g?.kind === 'select') {
      setArea({ a: g.start, b: cellAt(p.x, p.y, true)! })
    } else if (g?.kind === 'stamp') {
      setCursor(cellAt(p.x, p.y, true))
    } else if (g?.kind === 'draw') {
      if (g.waiting) {
        if (Math.hypot(p.x - g.waiting.x, p.y - g.waiting.y) < TOUCH_SLOP) return
        g.waiting = null
        beginDrawing(g.start)
      }
      const cell = cellAt(p.x, p.y)
      if (!cell || (cell.row === g.last.row && cell.col === g.last.col)) return
      setCursor(cell)
      paint(g.start, g.last, cell)
      g.last = cell
    }
  }

  const finish = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.current.delete(e.pointerId)) return
    const g = gesture.current
    const store = useStore.getState()
    if (g?.kind === 'draw') {
      if (g.waiting && !cancelled) beginDrawing(g.start)
      if (cancelled) store.cancelStroke()
      else store.endStroke()
    }
    if (g?.kind === 'stamp' && !cancelled) {
      const p = local(e)
      stamp(cellAt(p.x, p.y, true)!)
    }
    if (g?.kind === 'select') {
      const p = local(e)
      if (!cancelled) select({ a: g.start, b: cellAt(p.x, p.y, true)! })
      setArea(null)
    }
    if (g?.kind === 'fill') {
      const p = local(e)
      const end = cellAt(p.x, p.y, true)!
      if (!cancelled) store.edit((c) => apply(c, g.start, end))
      setArea(null)
    }
    // Lifting one finger of a pinch must not start drawing with the other.
    gesture.current = null
    if (e.pointerType !== 'mouse') setCursor(null)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
    const here = cursor ?? { row: 0, col: chartWidth(chart) - 1 }
    if (step) {
      e.preventDefault()
      const next = cursor
        ? {
            row: clamp(here.row + step[0]!, 0, chart.rows.length - 1),
            col: clamp(here.col + step[1]!, 0, chartWidth(chart) - 1),
          }
        : here
      setCursor(next)
      // In selection, arrows move a one-cell area and Shift stretches it.
      if (tool === 'select' && !pasting) select({ a: (e.shiftKey && useStore.getState().selection?.a) || next, b: next })
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (stamping) stamp(here)
      else if (tool === 'select') select({ a: here, b: here })
      else if (mode === 'stitch') useStore.getState().edit((c) => placeStitch(c, here.row, here.col, brush))
      else useStore.getState().edit((c) => paintColor(c, here, here, ink))
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      useStore.getState().edit((c) => (mode === 'stitch' ? placeStitch(c, here.row, here.col, 'k') : paintColor(c, here, here, 0)))
    }
  }

  const cursorRow = cursor && chart.rows[cursor.row]
  const described =
    cursorRow && cursor.col < cursorRow.length
      ? `Ferro ${cursor.row + 1}, maglia ${cursorRow.length - cursor.col}: ${stitch(cursorRow[headOf(cursorRow, cursor.col)]!).name}${isColorwork(chart) ? `, filo ${colorAt(chart, cursor.row, cursor.col) + 1}` : ''}`
      : ''
  const zoomCentre = (factor: number) => zoomAt(factor, size.width / 2, size.height / 2)

  return (
    <section className="chart-pane" aria-label="Schema">
      <div className="chart-box" ref={box}>
        <canvas
          ref={canvas}
          className={`tool-${tool}`}
          tabIndex={0}
          role="application"
          aria-label="Griglia dello schema. Frecce per spostarti, Invio per usare lo strumento scelto, Canc per cancellare."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => finish(e, false)}
          onPointerCancel={(e) => finish(e, true)}
          onPointerLeave={() => !pointers.current.size && setCursor(null)}
          onKeyDown={onKeyDown}
        />
        {hint && (
          <button className="touch-hint" onClick={dismissHint}>
            Un dito disegna, due dita spostano e ingrandiscono.
            <Icon name="close" />
          </button>
        )}
      </div>
      <div className={issues.length ? 'status has-issues' : 'status'}>
        <p role="status">
          {issues.length ? (
            <>
              <strong>Ferro {issues[0]!.row + 1}.</strong> {issues[0]!.message}
              {issues.length > 1 && ` (${issues.length - 1} ${issues.length === 2 ? 'altro avviso' : 'altri avvisi'})`}
            </>
          ) : (
            <>
              {advice.floats || advice.crowded ? 'Tutti i ferri tornano.' : 'Tutti i ferri tornano: lo schema si può lavorare.'}
              {advice.floats && (
                <>
                  {' '}
                  <strong>
                    Fili lunghi sul retro in {advice.floats.rows} {advice.floats.rows === 1 ? 'ferro' : 'ferri'}
                  </strong>
                  , fino a {advice.floats.longest} maglie (ferro {advice.floats.row + 1}).
                </>
              )}
              {advice.crowded && (
                <>
                  {' '}
                  <strong>Più di due fili</strong> in {advice.crowded.rows} {advice.crowded.rows === 1 ? 'ferro' : 'ferri'}.
                </>
              )}
            </>
          )}
        </p>
        <div className="zoom" role="group" aria-label="Vista dello schema">
          {wide && (
            <>
              <button className="icon-button" onClick={undo} disabled={!canUndo} aria-label="Annulla">
                <Icon name="undo" />
              </button>
              <button className="icon-button" onClick={redo} disabled={!canRedo} aria-label="Ripristina">
                <Icon name="redo" />
              </button>
            </>
          )}
          <button className="icon-button" onClick={() => zoomCentre(1.3)} aria-label="Ingrandisci schema">
            <Icon name="plus" />
          </button>
          <button className="icon-button" onClick={() => zoomCentre(1 / 1.3)} aria-label="Rimpicciolisci schema">
            <Icon name="minus" />
          </button>
          <button className="icon-button" onClick={() => setMoved(null)} aria-label="Adatta allo schermo">
            <Icon name="fit" />
          </button>
          <button className="icon-button widen" onClick={() => setWide(!wide)} aria-label={wide ? 'Mostra menu e tessuto' : 'Schema a tutto schermo'}>
            <Icon name={wide ? 'shrink' : 'expand'} />
          </button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {described}
      </p>
    </section>
  )
}
