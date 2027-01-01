import { useCallback, useEffect, useState } from 'react'
import { fromLink, type Shared } from '../storage/link'
import { Dialog } from '../ui/Dialog'
import { Icon, type IconName } from '../ui/Icon'
import { ChartCanvas } from './ChartCanvas'
import { CirclesDialog } from './CirclesDialog'
import { ExportDialog, LibraryDialog, ProjectsDialog, SettingsDialog } from './dialogs'
import { FabricPane } from './FabricPane'
import { GuideDialog } from './GuideDialog'
import { IncomingDialog } from './IncomingDialog'
import { MeasuresDialog } from './MeasuresDialog'
import { Palette } from './Palette'
import { ShareDialog } from './ShareDialog'
import { WorkPanel } from './WorkPanel'
import { autosave, useStore } from './store'

const DIALOGS = { library: LibraryDialog, projects: ProjectsDialog, export: ExportDialog, settings: SettingsDialog, measures: MeasuresDialog, circles: CirclesDialog, guide: GuideDialog, share: ShareDialog }

type MenuId = keyof typeof DIALOGS | 'work'
const MENU: { id: MenuId; label: string; about: string; icon: IconName }[] = [
  { id: 'library', label: 'Schemi pronti', about: 'Punti, trine, trecce, jacquard e i tuoi', icon: 'library' },
  { id: 'projects', label: 'Progetti', about: 'I tuoi schemi, nuovi e salvati', icon: 'folder' },
  { id: 'work', label: 'Lavora', about: 'Contaferri e istruzioni, riga per riga', icon: 'work' },
  { id: 'measures', label: 'Capi', about: 'Cappello, calze, maglione: taglie e lana', icon: 'ruler' },
  { id: 'circles', label: 'Cerchi', about: 'Quanti aumenti a ogni giro, per farli piatti', icon: 'circles' },
  { id: 'share', label: 'Condividi', about: 'Un link per altri o per un altro dispositivo', icon: 'share' },
  { id: 'export', label: 'Scarica', about: 'Immagine, PDF e ricetta', icon: 'download' },
  { id: 'settings', label: 'Imposta', about: 'Dimensioni, simboli e tema', icon: 'settings' },
  { id: 'guide', label: 'Guida', about: 'Come funziona ogni cosa', icon: 'help' },
]

export function App() {
  const { ready, start, project, rename, undo, redo, past, future, saveFailed, wide, setWide, working, setWorking } = useStore()
  const [dialog, setDialog] = useState<keyof typeof DIALOGS | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [incoming, setIncoming] = useState<{ shared: Shared | null; problem: string } | null>(null)

  const choose = (id: MenuId) => {
    setMenuOpen(false)
    if (id === 'work') setWorking(true)
    else setDialog(id)
  }

  const receive = useCallback(async (address: string) => {
    setDialog(null)
    setMenuOpen(false)
    try {
      const shared = await fromLink(address)
      setIncoming({ shared, problem: shared ? '' : 'Questo non è un link di Knitten.' })
    } catch (e) {
      setIncoming({ shared: null, problem: (e as Error).message })
    }
  }, [])

  // A link can open the app or reach it while it is already open.
  useEffect(() => {
    if (!ready) return
    const read = () => {
      if (!location.hash.startsWith('#s=')) return
      const address = location.href
      history.replaceState(null, '', location.pathname + location.search)
      setWorking(false)
      void receive(address)
    }
    read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [ready, receive, setWorking])

  useEffect(() => {
    void start()
    return autosave()
  }, [start])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog && !menuOpen) setWide(false)
      if (working || !(e.ctrlKey || e.metaKey) || dialog || menuOpen || (e.target as HTMLElement).matches('input, textarea')) return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [dialog, menuOpen, undo, redo, setWide, working])

  const Open = dialog && DIALOGS[dialog]
  return (
    <div className="app" data-ready={ready} data-wide={wide && !working} data-working={working} inert={!ready}>
      <header className="top">
        <button className="icon-button menu-button" onClick={() => setMenuOpen(true)} aria-label="Menu">
          <Icon name="list" />
        </button>
        <input
          className="name"
          value={project.name}
          maxLength={80}
          aria-label="Nome del progetto"
          onChange={(e) => rename(e.target.value)}
        />
        <button className="icon-button" onClick={undo} disabled={!past.length} aria-label="Annulla">
          <Icon name="undo" />
        </button>
        <button className="icon-button" onClick={redo} disabled={!future.length} aria-label="Ripristina">
          <Icon name="redo" />
        </button>
        <nav aria-label="Menu">
          {MENU.map((m) => (
            <button key={m.id} onClick={() => choose(m.id)}>
              <Icon name={m.icon} />
              {m.label}
            </button>
          ))}
        </nav>
      </header>
      {saveFailed && (
        <p className="save-warning" role="alert">
          Non riesco a salvare su questo dispositivo. Scarica la ricetta per non perdere il lavoro.
        </p>
      )}
      <main>
        {working ? (
          <>
            <ChartCanvas key="work" />
            <WorkPanel />
          </>
        ) : (
          <>
            <FabricPane />
            <ChartCanvas key="edit" />
            <Palette />
          </>
        )}
      </main>
      {menuOpen && (
        <Dialog title="Menu" className="menu" onClose={() => setMenuOpen(false)}>
          <ul>
            {MENU.map((m) => (
              <li key={m.id}>
                <button onClick={() => choose(m.id)}>
                  <Icon name={m.icon} />
                  <span>
                    <strong>{m.label}</strong>
                    <small>{m.about}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
      {Open && <Open onClose={() => setDialog(null)} onLink={(address) => void receive(address)} />}
      {incoming && <IncomingDialog {...incoming} onClose={() => setIncoming(null)} />}
    </div>
  )
}
