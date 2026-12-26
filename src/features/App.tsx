import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { ChartCanvas } from './ChartCanvas'
import { ExportDialog, LibraryDialog, ProjectsDialog, SettingsDialog } from './dialogs'
import { FabricPane } from './FabricPane'
import { GuideDialog } from './GuideDialog'
import { MeasuresDialog } from './MeasuresDialog'
import { Palette } from './Palette'
import { WorkPanel } from './WorkPanel'
import { autosave, useStore } from './store'

const DIALOGS = { library: LibraryDialog, projects: ProjectsDialog, export: ExportDialog, settings: SettingsDialog, measures: MeasuresDialog, guide: GuideDialog }

export function App() {
  const { ready, start, project, rename, undo, redo, past, future, saveFailed, wide, setWide, working, setWorking } = useStore()
  const [dialog, setDialog] = useState<keyof typeof DIALOGS | null>(null)

  useEffect(() => {
    void start()
    return autosave()
  }, [start])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog) setWide(false)
      if (working || !(e.ctrlKey || e.metaKey) || dialog || (e.target as HTMLElement).matches('input, textarea')) return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [dialog, undo, redo, setWide, working])

  const Open = dialog && DIALOGS[dialog]
  return (
    <div className="app" data-ready={ready} data-wide={wide && !working} data-working={working} inert={!ready}>
      <header className="top">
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
        <button className="icon-button" onClick={() => setDialog('guide')} aria-label="Guida" title="Guida">
          <Icon name="help" />
        </button>
        <nav aria-label="Menu">
          <button onClick={() => setDialog('library')}>
            <Icon name="library" />
            Schemi pronti
          </button>
          <button onClick={() => setDialog('projects')}>
            <Icon name="folder" />
            Progetti
          </button>
          <button onClick={() => setDialog('settings')}>
            <Icon name="settings" />
            Imposta
          </button>
          <button onClick={() => setDialog('measures')}>
            <Icon name="ruler" />
            Misure
          </button>
          <button onClick={() => setDialog('export')}>
            <Icon name="download" />
            Scarica
          </button>
          <button onClick={() => setWorking(true)}>
            <Icon name="work" />
            Lavora
          </button>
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
      {Open && <Open onClose={() => setDialog(null)} />}
    </div>
  )
}
