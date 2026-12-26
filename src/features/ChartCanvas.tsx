import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { chartWidth, colorAt, createChart, fillRect, headOf, isColorwork, landingCol, paintColor, placeStitch, plainOf, rowTerms, validate, type Cell, type Chart } from '../core/chart'
import { pasteClip, shiftArea, type Area } from '../core/clip'
import { motifSize, stampMotif } from '../core/motifs'
import { addHole, holeRow, isHole, removeHole, traceShape, type Shaped } from '../core/shapes'
import { onWrongSide, placeIn } from '../core/progress'
import { stitch } from '../core/stitches'
import { fabricLoops } from '../core/topology'
import { drawChart, drawPiece } from '../render/chart'
import { ROW_RATIO } from '../render/fabric'
import { Icon } from '../ui/Icon'
import { prepareCanvas, useSize } from '../ui/useSize'
import { useChartTheme } from '../ui/useTheme'
import { ChartStatus } from './ChartStatus'
import { activeMotif, activeYarn, useSelectedArea, useStore } from './store'

interface View {
  cell: number
  x: number
  y: number
}

const LABELS = { x: 36, top: 12, bottom: 28 }
const MIN_CELL = 3
const MAX_CELL = 72
/** How far a finger must travel, in pixels, before it draws: leaves time for a second finger to land. */
const TOUCH_SLOP = 8

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** `ratio` is the height of a row compared to the width of a cell. */
function fitView(chart: Chart, width: number, height: number, ratio: number): View {
  const w = chartWidth(chart)
  const h = chart.rows.length
  const roomW = width - LABELS.x * 2
  const roomH = height - LABELS.top - LABELS.bottom
  // Pictures must be seen whole; symbols must stay readable.
  const cell = clamp(Math.min(roomW / w, roomH / h / ratio), isColorwork(chart) ? MIN_CELL : 18, 44)
  // When it does not all fit, start from row 1, stitch 1.
  const x = cell * w > roomW ? width - LABELS.x - cell * w : (width - cell * w) / 2
  const tall = cell * h * ratio
  const y = tall > roomH ? height - LABELS.bottom - tall : LABELS.top + (roomH - tall) / 2
  return { cell, x, y }
}

/** Keeps at least a corner of the chart in sight. */
function keepVisible(v: View, chart: Chart, width: number, height: number, ratio: number): View {
  const edge = 60
  return {
    ...v,
    x: clamp(v.x, edge - chartWidth(chart) * v.cell, width - edge),
    y: clamp(v.y, edge - chart.rows.length * v.cell * ratio, height - edge),
  }
}

/** A view chosen by the person, with the pane it was chosen in. */
interface Moved {
  projectId: string
  view: View
  width: number
  height: number
  ratio: number
}

/** Gestures that change the chart while the finger moves. `waiting` holds where a touch landed, until it is sure to be one. */
type Stroke = { last: Cell; waiting: { x: number; y: number } | null } & (
  | { kind: 'draw'; start: Cell }
  | { kind: 'hole'; closing: boolean; placed: Cell | null }
  | { kind: 'trace'; path: Cell[] }
)

type Gesture =
  | Stroke
  | { kind: 'fill'; start: Cell }
  | { kind: 'stamp' }
  | { kind: 'select'; start: Cell }
  | { kind: 'lift'; start: Cell; from: Area; waiting: { x: number; y: number } | null }
  | { kind: 'pan'; x: number; y: number }
  | { kind: 'pinch'; distance: number; x: number; y: number }

const isStroke = (g: Gesture | null): g is Stroke => g?.kind === 'draw' || g?.kind === 'hole' || g?.kind === 'trace'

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
  const { style, mode, stitchId, mirrored, clip, select, surface, setSurface, shape, working } = useStore()
  // While knitting the chart can only be moved.
  const tool = useStore((s) => (s.working ? 'move' : s.tool))
  const progress = useStore((s) => s.project.progress)
  const place = useMemo(() => (working ? placeIn(chart, progress) : null), [working, chart, progress])
  const current = place?.row
  const fromLeft = !!place && onWrongSide(chart, place)
  const onFabric = surface === 'fabric' && !working
  const ratio = onFabric ? ROW_RATIO : 1
  const motif = useStore(activeMotif)
  const selected = useSelectedArea()
  const pasting = useStore((s) => s.pasting && s.tool === 'select')
  const moving = useStore((s) => s.moving && s.tool === 'select' && !s.working)
  const activeColor = useStore(activeYarn)
  const { wide, setWide, undo, redo } = useStore()
  const [canUndo, canRedo] = [useStore((s) => s.past.length > 0), useStore((s) => s.future.length > 0)]
  const [moved, setMoved] = useState<Moved | null>(null)
  const [hint, setHint] = useState(readHint)
  const [cursor, setCursor] = useState<Cell | null>(null)
  const [area, setArea] = useState<{ a: Cell; b: Cell } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture | null>(null)
  /** What the last gesture could not do. Forgotten as soon as the chart changes. */
  const [refused, setRefused] = useState<Shaped | null>(null)
  const problem = refused?.chart === chart ? refused.problem : null
  /** Where a strand drawn with the keyboard starts. */
  const [anchor, setAnchor] = useState<Cell | null>(null)

  // Until the person pans or zooms, the chart stays fitted to the pane.
  const viewFrom = useCallback(
    (m: Moved | null): View => {
      if (m?.projectId !== projectId) return fitView(chart, size.width, size.height, ratio)
      // When menus open or close, what was in the middle stays in the middle.
      if (m.width === size.width && m.height === size.height && m.ratio === ratio) return m.view
      const x = m.view.x + (size.width - m.width) / 2
      const y = size.height / 2 - ((m.height / 2 - m.view.y) * ratio) / m.ratio
      return keepVisible({ ...m.view, x, y }, chart, size.width, size.height, ratio)
    },
    [projectId, chart, size, ratio],
  )
  const view = useMemo(() => viewFrom(moved), [viewFrom, moved])
  const issues = useMemo(() => validate(chart), [chart])
  const badRows = useMemo(() => new Set(issues.map((i) => i.row)), [issues])
  const fabric = useMemo(() => (onFabric ? fabricLoops(chart) : null), [chart, onFabric])
  // Colour and motif modes work on single cells, whatever stitch lies there.
  const onStitches = mode === 'stitch' || mode === 'shape'
  const shaping = mode === 'shape' && tool === 'draw'
  const brush = tool === 'erase' || mode !== 'stitch' ? plainOf(chart) : stitchId
  const rowH = view.cell * ratio
  const ink = tool === 'erase' ? 0 : activeColor
  const stamping = pasting || (mode === 'motif' && tool === 'draw')

  /** Applies the current tool to the area between two cells. */
  const apply = (c: Chart, a: Cell, b: Cell) => (onStitches ? fillRect(c, a, b, brush) : paintColor(c, a, b, ink))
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
      setMoved((m) => ({ projectId, ...size, ratio, view: keepVisible(change(viewFrom(m)), chart, size.width, size.height, ratio) })),
    [projectId, chart, size, ratio, viewFrom],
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

  // Brings the row being knitted to the middle, from the side where it starts.
  useEffect(() => {
    if (current === undefined || !size.width) return
    changeView((v) => {
      const w = chartWidth(chart) * v.cell
      const room = size.width - LABELS.x * 2
      const x = w <= room ? (size.width - w) / 2 : fromLeft ? LABELS.x : size.width - LABELS.x - w
      return { ...v, x, y: size.height / 2 - (chart.rows.length - current - 0.5) * v.cell }
    })
  }, [current, fromLeft, chart, size, changeView])

  useEffect(() => {
    if (!canvas.current || !size.width) return
    const { ctx } = prepareCanvas(canvas.current, size.width, size.height)
    const drawing = { ...view, style, theme, color, badRows, viewport: size }
    if (fabric) drawPiece(ctx, chart, fabric, drawing)
    else drawChart(ctx, chart, drawing)
    const topOf = (row: number) => view.y + (chart.rows.length - 1 - row) * rowH
    if (current !== undefined) {
      const [left, width] = [view.x, chartWidth(chart) * view.cell]
      ctx.fillStyle = theme.paper
      ctx.globalAlpha = 0.62
      ctx.fillRect(left, view.y, width, topOf(current) - view.y)
      ctx.fillRect(left, topOf(current) + rowH, width, current * rowH)
      ctx.globalAlpha = 1
      ctx.strokeStyle = theme.accent
      ctx.lineWidth = 3
      ctx.strokeRect(left, topOf(current), width, rowH)
    }
    if (problem) {
      ctx.fillStyle = theme.alert
      ctx.strokeStyle = theme.paper
      ctx.lineWidth = 1
      for (const { row, col } of problem.cells) {
        ctx.globalAlpha = 0.7
        ctx.fillRect(view.x + col * view.cell, topOf(row), view.cell, rowH)
        ctx.globalAlpha = 1
        ctx.strokeRect(view.x + col * view.cell, topOf(row), view.cell, rowH)
      }
    }
    const outline = (a: Cell, b: Cell) => {
      const [c0, c1] = [Math.min(a.col, b.col), Math.max(a.col, b.col)]
      // On fabric a single stitch is framed where it really lies.
      const loop = c0 === c1 && a.row === b.row ? fabric?.rows[a.row]?.find((l) => l.col === c0) : undefined
      const left = view.x + (loop ? loop.x - 0.5 : c0) * view.cell
      ctx.strokeStyle = theme.accent
      ctx.lineWidth = 3
      ctx.strokeRect(left, topOf(Math.max(a.row, b.row)), (c1 - c0 + 1) * view.cell, (Math.abs(a.row - b.row) + 1) * rowH)
    }
    if (anchor) outline(anchor, anchor)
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
      const ghost = stampMotif(createChart(width, height), motif, 0, 0, 1, mirrored)
      ctx.globalAlpha = 0.45
      ctx.fillStyle = theme.accent
      ghost.colors!.forEach((row, r) =>
        row.forEach((on, c) => {
          if (on) ctx.fillRect(view.x + (o.col + c) * view.cell, topOf(o.row + r), view.cell, rowH)
        }),
      )
      ctx.globalAlpha = 1
    } else if (cursor && tool !== 'move' && tool !== 'select' && cursor.row < chart.rows.length) {
      const col = landingCol(chartWidth(chart), brush, cursor.col)
      if (shaping && shape === 'hole') outline({ row: holeRow(chart, cursor.row), col: cursor.col }, { row: holeRow(chart, cursor.row), col: cursor.col })
      else if (col !== null) outline({ row: cursor.row, col }, { row: cursor.row, col: col + stitch(brush).width - 1 })
    }
  }, [chart, view, size, style, theme, badRows, cursor, area, tool, brush, color, stamping, motif, mirrored, selected, pasting, clip, fabric, rowH, problem, anchor, shaping, shape, current])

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
    const across = (x - view.x) / view.cell
    const col = Math.floor(across)
    const row = h - 1 - Math.floor((y - view.y) / rowH)
    if (!clamped && !(col >= 0 && col < w && row >= 0 && row < h)) return null
    const cell = { row: clamp(row, 0, h - 1), col: clamp(col, 0, w - 1) }
    // Lace and cables push stitches aside: on fabric, take the one under the finger.
    // Areas and strands follow the plain grid instead, which does not move while they are drawn.
    if (clamped || (shaping && shape !== 'hole')) return cell
    const nearest = fabric?.rows[cell.row]?.reduce<{ col: number; far: number } | null>((best, l) => {
      const far = Math.abs(l.x - across)
      return !best || far < best.far ? { col: l.col, far } : best
    }, null)
    return nearest ? { ...cell, col: nearest.col } : cell
  }
  /** An open hole under the finger: it looks wider than its cell. */
  const holeNear = (p: { x: number }, { row }: Cell): Cell | null => {
    const across = (p.x - view.x) / view.cell
    const holes = fabric?.rows[holeRow(chart, row)]?.filter((l) => l.stitch.id === 'yo' && Math.abs(l.x - across) < 0.9) ?? []
    const [closest] = holes.sort((a, b) => Math.abs(a.x - across) - Math.abs(b.x - across))
    return closest ? { row, col: closest.col } : null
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
        // Erasing a hole on the fabric takes its decrease away too.
        if (onFabric && tool === 'erase' && onStitches && isHole(next, { row, col })) next = removeHole(next, { row, col })
        else next = onStitches ? placeStitch(next, row, col, brush) : paintColor(next, { row, col }, { row, col }, ink)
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

  const showOutcome = (outcome: Shaped) => setRefused(outcome.problem && { ...outcome, chart: useStore.getState().project.chart })

  /** Opens or closes the holes between two cells, one stitch apart from each other. */
  const punch = (g: Stroke & { kind: 'hole' }, to: Cell) => {
    const steps = Math.max(Math.abs(to.col - g.last.col), Math.abs(to.row - g.last.row), 1)
    let next = useStore.getState().project.chart
    let failed: Shaped | null = null
    for (let i = 0; i <= steps; i++) {
      const row = holeRow(next, Math.round(g.last.row + ((to.row - g.last.row) * i) / steps))
      const at = { row, col: Math.round(g.last.col + ((to.col - g.last.col) * i) / steps) }
      if (g.closing) {
        next = removeHole(next, at)
        continue
      }
      if (g.placed && g.placed.row === row && Math.abs(at.col - g.placed.col) < 2) continue
      const outcome = addHole(next, at, g.placed ? Math.sign(at.col - g.placed.col) : 0)
      if (outcome.problem) failed = outcome
      next = outcome.chart
      g.placed = at
    }
    useStore.getState().strokeEdit(() => next)
    showOutcome(failed ?? { chart: next, problem: null })
  }

  const advance = (g: Stroke, to: Cell) => {
    if (g.kind === 'draw') paint(g.start, g.last, to)
    else if (g.kind === 'hole') punch(g, to)
    else if (shape !== 'hole') {
      g.path.push(to)
      // Always from the chart as it was: going back with the finger undoes the last bit.
      const outcome = traceShape(useStore.getState().strokeStart!, shape, g.path)
      useStore.getState().strokeEdit(() => outcome.chart)
      showOutcome(outcome)
    }
    g.last = to
  }

  const beginStroke = (g: Stroke) => {
    g.waiting = null
    useStore.getState().beginStroke()
    advance(g, g.last)
  }

  const onPointerDown = (e: PointerEvent) => {
    const p = local(e)
    setAnchor(null)
    canvas.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size === 2) {
      // The first finger may have started drawing: a pinch is never an edit.
      useStore.getState().cancelStroke()
      if (gesture.current?.kind === 'lift') useStore.getState().moveSelection(gesture.current.from)
      setArea(null)
      setCursor(null)
      setRefused(null)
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
      } else if (moving && selected) {
        gesture.current = { kind: 'lift', start: cellAt(p.x, p.y, true)!, from: selected, waiting: e.pointerType === 'touch' ? p : null }
      } else if (tool === 'select') {
        gesture.current = { kind: 'select', start: cell }
        setArea({ a: cell, b: cell })
      } else {
        const start = { row: cell.row, col: landingCol(chartWidth(chart), brush, cell.col) ?? cell.col }
        const waiting = e.pointerType === 'touch' ? p : null
        const stroke: Stroke = !shaping
          ? { kind: 'draw', start, last: start, waiting }
          : shape === 'hole'
            ? { kind: 'hole', last: holeNear(p, cell) ?? cell, waiting, closing: !!holeNear(p, cell), placed: null }
            : { kind: 'trace', last: cell, waiting, path: [] }
        gesture.current = stroke
        if (!waiting) beginStroke(stroke)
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
    } else if (g?.kind === 'lift') {
      if (g.waiting && Math.hypot(p.x - g.waiting.x, p.y - g.waiting.y) < TOUCH_SLOP) return
      g.waiting = null
      const at = cellAt(p.x, p.y, true)!
      useStore.getState().moveSelection(shiftArea(chart, g.from, at.row - g.start.row, at.col - g.start.col))
    } else if (g?.kind === 'stamp') {
      setCursor(cellAt(p.x, p.y, true))
    } else if (isStroke(g)) {
      if (g.waiting) {
        if (Math.hypot(p.x - g.waiting.x, p.y - g.waiting.y) < TOUCH_SLOP) return
        beginStroke(g)
      }
      const cell = cellAt(p.x, p.y, g.kind === 'trace')
      if (!cell || (cell.row === g.last.row && cell.col === g.last.col)) return
      setCursor(cell)
      advance(g, cell)
    }
  }

  const finish = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.current.delete(e.pointerId)) return
    const g = gesture.current
    const store = useStore.getState()
    if (isStroke(g)) {
      if (g.waiting && !cancelled) beginStroke(g)
      if (cancelled) store.cancelStroke()
      else store.endStroke()
    }
    if (g?.kind === 'lift' && cancelled) store.moveSelection(g.from)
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
    if (working) return
    const step = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
    const here = cursor ?? { row: 0, col: chartWidth(chart) - 1 }
    if (step) {
      e.preventDefault()
      if (moving && selected) {
        useStore.getState().moveSelection(shiftArea(chart, selected, step[0]!, step[1]!))
        return
      }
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
      if (moving) useStore.getState().setMoving(false)
      else if (stamping) stamp(here)
      else if (tool === 'select') select({ a: here, b: here })
      else if (shaping) {
        const now = useStore.getState().project.chart
        let outcome: Shaped | null = null
        if (shape === 'hole') outcome = isHole(now, here) ? { chart: removeHole(now, here), problem: null } : addHole(now, here)
        else if (anchor) outcome = traceShape(now, shape, [anchor, here])
        setAnchor(shape === 'hole' || anchor ? null : here)
        if (outcome) {
          const { chart: after } = outcome
          useStore.getState().edit(() => after)
          showOutcome(outcome)
        }
      } else if (mode === 'stitch') useStore.getState().edit((c) => placeStitch(c, here.row, here.col, brush))
      else useStore.getState().edit((c) => paintColor(c, here, here, ink))
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      useStore.getState().edit((c) => (onStitches ? placeStitch(c, here.row, here.col, plainOf(c)) : paintColor(c, here, here, 0)))
    }
  }

  const cursorRow = cursor && chart.rows[cursor.row]
  const described =
    cursorRow && cursor.col < cursorRow.length
      ? `${rowTerms(chart).One} ${cursor.row + 1}, maglia ${cursorRow.length - cursor.col}: ${stitch(cursorRow[headOf(cursorRow, cursor.col)]!).name}${isColorwork(chart) ? `, filo ${colorAt(chart, cursor.row, cursor.col) + 1}` : ''}`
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
          aria-label={working ? 'Schema con la riga in corso evidenziata' : `${onFabric ? 'Tessuto da disegnare' : 'Griglia dello schema'}. Frecce per spostarti, Invio per usare lo strumento scelto, Canc per cancellare.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => finish(e, false)}
          onPointerCancel={(e) => finish(e, true)}
          onPointerLeave={() => !pointers.current.size && setCursor(null)}
          onKeyDown={onKeyDown}
        />
        {!working && !chart.craft && <button className="surface" aria-label={onFabric ? 'Torna allo schema' : 'Disegna sul tessuto'} onClick={() => setSurface(onFabric ? 'chart' : 'fabric')}>
          <Icon name={onFabric ? 'grid' : 'fabric'} />
          <span>
            <span className="long">{onFabric ? 'Torna allo ' : 'Disegna sul '}</span>
            {onFabric ? 'schema' : 'tessuto'}
          </span>
        </button>}
        {hint && !working && (
          <p className="touch-hint">
            Un dito disegna, due dita spostano e ingrandiscono.
            <button className="icon-button" onClick={dismissHint} aria-label="Ho capito">
              <Icon name="close" />
            </button>
          </p>
        )}
      </div>
      <div className={!working && (issues.length || problem) ? 'status has-issues' : 'status'}>
        {!working && <ChartStatus chart={chart} issues={issues} problem={problem?.message} />}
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
          {!working && <button className="icon-button widen" onClick={() => setWide(!wide)} aria-label={wide ? 'Mostra menu e tessuto' : 'Schema a tutto schermo'}>
            <Icon name={wide ? 'shrink' : 'expand'} />
          </button>}
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {described}
      </p>
    </section>
  )
}
