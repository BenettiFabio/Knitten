import { useMemo } from 'react'
import { create } from 'zustand'
import { addYarn, changeYarn, chartWidth, craftOf, isColorwork, removeYarn, resize, tile, type Cell, type Chart, type Construction } from '../core/chart'
import { areaBetween, farCorner, moveArea, wholeStitches, type Area, type Clip } from '../core/clip'
import { LIBRARY, type Pattern } from '../core/library'
import { fitsCraft } from '../core/stitches'
import { MOTIFS, type Motif } from '../core/motifs'
import type { Shape } from '../core/shapes'
import type { Progress } from '../core/progress'
import type { SymbolStyle } from '../render/glyphs'
import { deleteMotif, deletePattern, deleteProject, listMotifs, listPatterns, listProjects, saveMotif, savePattern, saveProject } from '../storage/projects'
import type { Backup } from '../storage/backup'
import { toRecipe, type OwnPattern, type Project, type Recipe } from '../storage/recipe'

export type Tool = 'draw' | 'fill' | 'erase' | 'select' | 'move'

export const YARNS = [
  { name: 'Rosa', hex: '#d4708f' },
  { name: 'Ciliegia', hex: '#b8233f' },
  { name: 'Senape', hex: '#d9a02c' },
  { name: 'Salvia', hex: '#7d9a78' },
  { name: 'Petrolio', hex: '#23707a' },
  { name: 'Glicine', hex: '#9a86c4' },
  { name: 'Panna', hex: '#e9dfcd' },
  { name: 'Bianco', hex: '#f7f4ef' },
  { name: 'Antracite', hex: '#5a5660' },
  { name: 'Nero', hex: '#2b282d' },
]

/** What can be placed on the fabric with one cell; the rest has its own gestures. */
export const FABRIC_STITCHES = ['k', 'p', 'bobble']

const HISTORY = 200

/** Moves of the same area in a row are one undo step. */
const MOVE_KEY = 'move-area'

/** Repeats a library pattern until it is comfortable to look at and edit. */
export function patternAsChart(p: Pattern): Chart {
  const across = Math.max(1, Math.ceil(12 / chartWidth(p.chart)))
  const up = Math.max(1, Math.ceil(12 / p.chart.rows.length))
  return tile(p.chart, across, up)
}

const newProject = ({ color = YARNS[0]!.hex, ...recipe }: Omit<Recipe, 'color'> & { color?: string }): Project => ({
  ...recipe,
  id: crypto.randomUUID(),
  color,
  updatedAt: Date.now(),
})

const readStyle = (): SymbolStyle => {
  try {
    const saved = localStorage.getItem('symbol-style')
    return saved === 'dot' || saved === 'letters' ? saved : 'dash'
  } catch {
    return 'dash'
  }
}

interface State {
  ready: boolean
  project: Project
  past: Chart[]
  future: Chart[]
  /** Chart before the current drag, so a whole stroke is one undo step. */
  strokeStart: Chart | null
  tool: Tool
  /** What the tools put on the chart: stitches, yarn colours or whole motifs. */
  mode: 'stitch' | 'color' | 'motif' | 'shape'
  /** What is being drawn on: symbols or the fabric itself. */
  surface: 'chart' | 'fabric'
  shape: Shape
  stitchId: string
  /** Selected yarn: 0 is the main one. Read it through activeYarn, since undo can remove yarns. */
  yarn: number
  motifId: string
  mirrored: boolean
  ownMotifs: Motif[]
  ownPatterns: OwnPattern[]
  /** Opposite corners of the selected area. */
  selection: { a: Cell; b: Cell } | null
  clip: Clip | null
  /** The next taps on the chart paste the clip. */
  pasting: boolean
  /** Dragging on the chart moves the selected area. */
  moving: boolean
  /** The latest move: always redone from the chart before it, so what the area passes over comes back. */
  move: { before: Chart; from: Area; after: Chart; to: Area } | null
  /** Edits sharing a key are one undo step, e.g. while dragging in the colour picker. */
  lastEditKey: string | null
  style: SymbolStyle
  saveFailed: boolean
  /** Only chart and tools on screen, to draw with more room. */
  wide: boolean
  /** On small screens the wide view tucks stitches and yarns away until asked for. */
  drawer: boolean
  /** Knitting along: the chart is read row by row and cannot be changed. */
  working: boolean
  start(): Promise<void>
  edit(change: (c: Chart) => Chart, key?: string): void
  beginStroke(): void
  strokeEdit(change: (c: Chart) => Chart): void
  endStroke(): void
  cancelStroke(): void
  undo(): void
  redo(): void
  setTool(t: Tool): void
  setWide(on: boolean): void
  setDrawer(open: boolean): void
  pickStitch(id: string): void
  pickShape(s: Shape): void
  setSurface(s: State['surface']): void
  setStyle(s: SymbolStyle): void
  rename(name: string): void
  setMode(m: State['mode']): void
  pickYarn(index: number): void
  pickMotif(id: string): void
  toggleMirrored(): void
  addMotif(m: Omit<Motif, 'id'>): void
  removeMotif(id: string): void
  /** Keeps a copy of the open chart among the ready-made ones. False if the same is already there. */
  addPattern(): boolean
  removePattern(id: string): void
  select(selection: State['selection']): void
  copy(clip: Clip): void
  setPasting(on: boolean): void
  setMoving(on: boolean): void
  /** Moves the selected area to a place inside the chart. */
  moveSelection(to: Cell): void
  setYarnColor(index: number, hex: string): void
  addYarn(): void
  removeYarn(index: number): void
  setSize(width: number, height: number): void
  setConstruction(c: Construction): void
  open(p: Project): void
  create(recipe: Omit<Recipe, 'color'> & { color?: string }): void
  /** Opens a project that comes from another device, taking the place of the same one here. */
  adopt(p: Project): void
  /** Everything about the project that is not the chart. Not part of undo. */
  update(change: Partial<Pick<Project, 'gauge' | 'plan' | 'yarn' | 'notes'>>): void
  setProgress(p: Progress): void
  setWorking(on: boolean): void
  /** Adds what a backup holds, never replacing anything. */
  restore(b: Backup): Promise<{ projects: number; motifs: number; patterns: number; already: number }>
  remove(id: string): Promise<void>
}

/** The yarn that tools and swatches act on: the main one while placing stitches. */
export const activeYarn = (s: Pick<State, 'mode' | 'yarn' | 'project'>) =>
  s.mode === 'stitch' || s.mode === 'shape' ? 0 : Math.min(s.yarn, s.project.chart.accents?.length ?? 0)

export const useStore = create<State>()((set, get) => {
  const opened = (project: Project) => ({ ...toolsFor(project), project, past: [], future: [], strokeStart: null, lastEditKey: null, yarn: 1, selection: null, pasting: false, moving: false, move: null, mode: isColorwork(project.chart) ? ('color' as const) : ('stitch' as const) })
  /** The stitch in hand must exist in the project being opened. Fabric gestures are for knitting. */
  function toolsFor({ chart }: Project) {
    const craft = craftOf(chart)
    const stitchId = get()?.stitchId ?? 'p'
    return { stitchId: fitsCraft(stitchId, craft) ? stitchId : craft === 'crochet' ? 'dc' : 'p', ...(craft === 'crochet' && { surface: 'chart' as const }) }
  }
  const withChart = (chart: Chart) => ({ project: { ...get().project, chart, updatedAt: Date.now() } })
  const around = (a: Area) => ({ a: { row: a.row, col: a.col }, b: farCorner(a) })
  const commit = (before: Chart) => ({ past: [...get().past.slice(1 - HISTORY), before], future: [], lastEditKey: null })

  return {
    ready: false,
    ...opened(newProject({ name: 'Rombi traforati', chart: patternAsChart(LIBRARY.find((p) => p.id === 'lace-diamonds')!) })),
    tool: 'draw',
    surface: 'chart',
    shape: 'hole',
    motifId: 'cat-sitting',
    mirrored: false,
    ownMotifs: [],
    ownPatterns: [],
    clip: null,
    style: readStyle(),
    saveFailed: false,
    wide: false,
    drawer: false,
    working: false,

    async start() {
      try {
        // An older copy of the app in another tab can hold the database: do not wait forever.
        const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('storage timeout')), 4000))
        const [latest] = await Promise.race([listProjects(), timeout])
        if (latest) set(opened(latest))
        set({ ownMotifs: await listMotifs(), ownPatterns: await listPatterns() })
      } catch {
        set({ saveFailed: true })
      }
      set({ ready: true })
    },
    edit(change, key) {
      const before = get().project.chart
      const after = change(before)
      if (after === before) return
      const same = !!key && key === get().lastEditKey
      set({ ...withChart(after), ...(!same && commit(before)), lastEditKey: key ?? null })
    },
    beginStroke: () => set({ strokeStart: get().project.chart }),
    strokeEdit(change) {
      const before = get().project.chart
      const after = change(before)
      if (after !== before) set(withChart(after))
    },
    endStroke() {
      const { strokeStart, project } = get()
      if (strokeStart && strokeStart !== project.chart) set(commit(strokeStart))
      set({ strokeStart: null })
    },
    cancelStroke() {
      const { strokeStart } = get()
      if (strokeStart) set({ ...withChart(strokeStart), strokeStart: null })
    },
    undo() {
      const { past, future, project, strokeStart, move } = get()
      const previous = past.at(-1)
      if (!previous || strokeStart) return
      // The frame goes back with its stitches.
      if (move?.after === project.chart && move.before === previous) set({ selection: around(move.from) })
      set({ ...withChart(previous), past: past.slice(0, -1), future: [project.chart, ...future], lastEditKey: null })
    },
    redo() {
      const { past, future, project, strokeStart, move } = get()
      const next = future[0]
      if (!next || strokeStart) return
      if (move?.before === project.chart && move.after === next) set({ selection: around(move.to) })
      set({ ...withChart(next), past: [...past, project.chart], future: future.slice(1), lastEditKey: null })
    },
    // Selecting is useless without its actions; every other tool wants the room.
    // Gestures cannot fill an area: go back to plain stitches.
    setTool: (tool) => set({ tool, pasting: false, moving: false, drawer: tool === 'select', ...(tool === 'fill' && get().mode === 'shape' && { mode: 'stitch' }) }),
    setWide: (wide) => set({ wide, drawer: wide && get().tool === 'select' }),
    setDrawer: (drawer) => set({ drawer }),
    pickStitch: (stitchId) => set({ stitchId, drawer: false, mode: 'stitch', tool: get().tool === 'fill' ? 'fill' : 'draw' }),
    pickShape: (shape) => set({ shape, drawer: false, mode: 'shape', tool: 'draw' }),
    setSurface(surface) {
      const { mode, stitchId } = get()
      const fits = surface === 'chart' || FABRIC_STITCHES.includes(stitchId)
      set({ surface, stitchId: fits ? stitchId : 'p', mode: surface === 'chart' && mode === 'shape' ? 'stitch' : mode })
    },
    setStyle(style) {
      set({ style })
      try {
        localStorage.setItem('symbol-style', style)
      } catch {
        // Only a convenience: the choice still holds for this visit.
      }
    },
    rename: (name) => set({ project: { ...get().project, name, updatedAt: Date.now() } }),
    setMode(mode) {
      set({ mode, ...(get().tool === 'select' && { tool: 'draw', pasting: false, moving: false }) })
      // Colouring needs a second yarn: have one ready.
      if ((mode === 'color' || mode === 'motif') && !get().project.chart.accents?.length) get().addYarn()
    },
    pickYarn: (yarn) => set({ yarn, drawer: false, tool: get().tool === 'fill' ? 'fill' : 'draw' }),
    pickMotif: (motifId) => set({ motifId, drawer: false, tool: 'draw' }),
    toggleMirrored: () => set({ mirrored: !get().mirrored }),
    addMotif(made) {
      const motif: Motif = { id: crypto.randomUUID(), ...made }
      set({ ownMotifs: [...get().ownMotifs, motif] })
      get().setMode('motif')
      get().pickMotif(motif.id)
      saveMotif(motif).catch(() => set({ saveFailed: true }))
    },
    removeMotif(id) {
      set({ ownMotifs: get().ownMotifs.filter((m) => m.id !== id), motifId: MOTIFS[0]!.id })
      deleteMotif(id).catch(() => set({ saveFailed: true }))
    },
    addPattern() {
      const { name, color, chart } = get().project
      const kept = { name: name.trim() || 'Senza nome', color, chart }
      const same = (p: OwnPattern) => toRecipe(p) === toRecipe(kept)
      if (get().ownPatterns.some(same)) return false
      const pattern = { id: crypto.randomUUID(), ...kept }
      set({ ownPatterns: [...get().ownPatterns, pattern] })
      savePattern(pattern).catch(() => set({ saveFailed: true }))
      return true
    },
    removePattern(id) {
      set({ ownPatterns: get().ownPatterns.filter((p) => p.id !== id) })
      deletePattern(id).catch(() => set({ saveFailed: true }))
    },
    select: (selection) => set({ selection, lastEditKey: null }),
    copy: (clip) => set({ clip, pasting: true, moving: false }),
    setPasting: (pasting) => set({ pasting: pasting && !!get().clip, moving: false }),
    setMoving(moving) {
      const { selection, project } = get()
      const area = selection && areaBetween(project.chart, selection.a, selection.b)
      set({ moving: moving && !!area, pasting: false, lastEditKey: null, ...(moving && area && { selection: around(wholeStitches(project.chart, area)) }) })
    },
    moveSelection({ row, col }) {
      const { selection, project, move, lastEditKey, past } = get()
      const area = selection && areaBetween(project.chart, selection.a, selection.b)
      if (!area || (area.row === row && area.col === col)) return
      const going = lastEditKey === MOVE_KEY && move?.after === project.chart ? move : null
      const { before, from } = going ?? { before: project.chart, from: area }
      const to = { ...from, row, col }
      const after = moveArea(before, from, to)
      // Back where it started: nothing to undo.
      if (after === before) set({ ...withChart(before), past: past.slice(0, -1), lastEditKey: null, move: null, selection: around(from) })
      else {
        get().edit(() => after, MOVE_KEY)
        set({ move: { before, from, after, to }, selection: around(to) })
      }
    },
    setYarnColor(index, hex) {
      if (index) get().edit((c) => changeYarn(c, index, hex), `yarn-${index}`)
      else set({ project: { ...get().project, color: hex, updatedAt: Date.now() } })
    },
    addYarn() {
      const { project } = get()
      const used = [project.color, ...(project.chart.accents ?? [])]
      const order = ['#2b282d', '#f7f4ef', ...YARNS.map((y) => y.hex)]
      get().edit((c) => addYarn(c, order.find((hex) => !used.includes(hex)) ?? '#5a5660'))
      set({ yarn: get().project.chart.accents!.length })
    },
    removeYarn(index) {
      get().edit((c) => removeYarn(c, index))
      set({ yarn: Math.max(0, index - 1) })
    },
    setSize: (w, h) => get().edit((c) => resize(c, w, h)),
    setConstruction: (construction) => get().edit((c) => (c.construction === construction ? c : { ...c, construction })),
    open: (p) => set(opened(p)),
    create: (recipe) => set(opened(newProject({ ...recipe, color: recipe.color ?? get().project.color }))),
    adopt(p) {
      // Pending changes to the copy being replaced must not come back.
      if (unsaved?.id === p.id) unsaved = undefined
      set(opened(p))
      saveProject(p).catch(() => set({ saveFailed: true }))
    },
    update: (change) => set({ project: { ...get().project, ...change, updatedAt: Date.now() } }),
    setProgress: (progress) => set({ project: { ...get().project, progress, updatedAt: Date.now() } }),
    setWorking: (working) => set({ working }),
    async restore(backup) {
      const known = new Map((await listProjects()).map((p) => [p.id, p]))
      let already = 0
      for (const p of backup.projects) {
        const mine = known.get(p.id)
        if (mine?.updatedAt === p.updatedAt) already++
        // Same project, changed since: keep both.
        else await saveProject(mine ? { ...p, id: crypto.randomUUID(), name: `${p.name.slice(0, 72)} (copia)` } : p)
      }
      const own = new Set(get().ownMotifs.map((m) => m.id))
      const motifs = backup.motifs.filter((m) => !own.has(m.id))
      for (const m of motifs) await saveMotif(m)
      const kept = new Set(get().ownPatterns.map((p) => p.id))
      const patterns = backup.patterns.filter((p) => !kept.has(p.id))
      for (const p of patterns) await savePattern(p)
      set({ ownMotifs: [...get().ownMotifs, ...motifs], ownPatterns: [...get().ownPatterns, ...patterns] })
      return { projects: backup.projects.length - already, motifs: motifs.length, patterns: patterns.length, already }
    },
    remove: (id) => deleteProject(id),
  }
})

/** The motif in use, among the built-in ones and the person's own. */
export const activeMotif = (s: Pick<State, 'motifId' | 'ownMotifs'>): Motif =>
  s.ownMotifs.find((m) => m.id === s.motifId) ?? MOTIFS.find((m) => m.id === s.motifId) ?? MOTIFS[0]!

export function useSelectedArea() {
  const chart = useStore((s) => s.project.chart)
  const selection = useStore((s) => s.selection)
  return useMemo(() => selection && areaBetween(chart, selection.a, selection.b), [chart, selection])
}

let timer: ReturnType<typeof setTimeout> | undefined
let unsaved: Project | undefined
let askedToPersist = false

async function flush() {
  clearTimeout(timer)
  const project = unsaved
  if (!project) return
  unsaved = undefined
  try {
    await saveProject(project)
    if (useStore.getState().saveFailed) useStore.setState({ saveFailed: false })
    if (!askedToPersist) {
      askedToPersist = true
      void navigator.storage?.persist?.().catch(() => false)
    }
  } catch {
    useStore.setState({ saveFailed: true })
  }
}

/** Saves whatever changed, shortly after the last edit or when the page is hidden. */
export function autosave() {
  const stop = useStore.subscribe((now, before) => {
    if (!before.ready || now.project === before.project) return
    // Switching project: do not let the new one replace pending changes to the old one.
    if (unsaved && unsaved.id !== now.project.id) void flush()
    unsaved = now.project
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), 400)
  })
  const onHide = () => document.visibilityState === 'hidden' && void flush()
  document.addEventListener('visibilitychange', onHide)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', onHide)
  }
}

export { flush as saveNow }
