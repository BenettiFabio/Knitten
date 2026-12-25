import { create } from 'zustand'
import { chartWidth, resize, tile, type Chart, type Construction } from '../core/chart'
import { LIBRARY, type Pattern } from '../core/library'
import type { SymbolStyle } from '../render/glyphs'
import { deleteProject, listProjects, saveProject } from '../storage/projects'
import type { Project } from '../storage/recipe'

export type Tool = 'draw' | 'fill' | 'erase' | 'move'

export const YARNS = [
  { name: 'Rosa', hex: '#d4708f' },
  { name: 'Ciliegia', hex: '#b8233f' },
  { name: 'Senape', hex: '#d9a02c' },
  { name: 'Salvia', hex: '#7d9a78' },
  { name: 'Petrolio', hex: '#23707a' },
  { name: 'Glicine', hex: '#9a86c4' },
  { name: 'Panna', hex: '#e9dfcd' },
  { name: 'Antracite', hex: '#5a5660' },
]

const HISTORY = 200

/** Repeats a library pattern until it is comfortable to look at and edit. */
export function patternAsChart(p: Pattern): Chart {
  const across = Math.max(1, Math.ceil(12 / chartWidth(p.chart)))
  const up = Math.max(1, Math.ceil(12 / p.chart.rows.length))
  return tile(p.chart, across, up)
}

const newProject = (name: string, chart: Chart, color = YARNS[0]!.hex): Project => ({
  id: crypto.randomUUID(),
  name,
  color,
  chart,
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
  stitchId: string
  style: SymbolStyle
  saveFailed: boolean
  start(): Promise<void>
  edit(change: (c: Chart) => Chart): void
  beginStroke(): void
  strokeEdit(change: (c: Chart) => Chart): void
  endStroke(): void
  cancelStroke(): void
  undo(): void
  redo(): void
  setTool(t: Tool): void
  pickStitch(id: string): void
  setStyle(s: SymbolStyle): void
  rename(name: string): void
  setColor(hex: string): void
  setSize(width: number, height: number): void
  setConstruction(c: Construction): void
  open(p: Project): void
  create(name: string, chart: Chart, color?: string): void
  remove(id: string): Promise<void>
}

export const useStore = create<State>()((set, get) => {
  const opened = (project: Project) => ({ project, past: [], future: [], strokeStart: null })
  const withChart = (chart: Chart) => ({ project: { ...get().project, chart, updatedAt: Date.now() } })
  const commit = (before: Chart) => ({ past: [...get().past.slice(1 - HISTORY), before], future: [] })

  return {
    ready: false,
    ...opened(newProject('Rombi traforati', patternAsChart(LIBRARY.find((p) => p.id === 'lace-diamonds')!))),
    tool: 'draw',
    stitchId: 'p',
    style: readStyle(),
    saveFailed: false,

    async start() {
      try {
        const [latest] = await listProjects()
        if (latest) set(opened(latest))
      } catch {
        set({ saveFailed: true })
      }
      set({ ready: true })
    },
    edit(change) {
      const before = get().project.chart
      const after = change(before)
      if (after !== before) set({ ...withChart(after), ...commit(before) })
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
      const { past, future, project, strokeStart } = get()
      const previous = past.at(-1)
      if (!previous || strokeStart) return
      set({ ...withChart(previous), past: past.slice(0, -1), future: [project.chart, ...future] })
    },
    redo() {
      const { past, future, project, strokeStart } = get()
      const next = future[0]
      if (!next || strokeStart) return
      set({ ...withChart(next), past: [...past, project.chart], future: future.slice(1) })
    },
    setTool: (tool) => set({ tool }),
    pickStitch: (stitchId) => set({ stitchId, tool: get().tool === 'fill' ? 'fill' : 'draw' }),
    setStyle(style) {
      set({ style })
      try {
        localStorage.setItem('symbol-style', style)
      } catch {
        // Only a convenience: the choice still holds for this visit.
      }
    },
    rename: (name) => set({ project: { ...get().project, name, updatedAt: Date.now() } }),
    setColor: (color) => set({ project: { ...get().project, color, updatedAt: Date.now() } }),
    setSize: (w, h) => get().edit((c) => resize(c, w, h)),
    setConstruction: (construction) => get().edit((c) => (c.construction === construction ? c : { ...c, construction })),
    open: (p) => set(opened(p)),
    create: (name, chart, color) => set(opened(newProject(name, chart, color ?? get().project.color))),
    remove: (id) => deleteProject(id),
  }
})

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
