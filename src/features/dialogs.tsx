import { useEffect, useRef, useState } from 'react'
import { chartWidth, craftOf, createChart, MAX_SIZE, rowTerms, type Construction } from '../core/chart'
import { CROCHET_LIBRARY } from '../core/crochet-library'
import { LIBRARY, type Pattern } from '../core/library'
import type { Craft } from '../core/stitches'
import type { SymbolStyle } from '../render/glyphs'
import { renderSheet, SHEET_PIXELS } from '../render/sheet'
import { canvasToPdf, canvasToPng, fileName, saveFile } from '../storage/files'
import { listProjects } from '../storage/projects'
import { isBackup, readBackup, toBackup } from '../storage/backup'
import { parseFile, readRecipe, RecipeError, toRecipe, type Project } from '../storage/recipe'
import { Dialog } from '../ui/Dialog'
import { applyAppearance, MOODS, readAppearance, type Appearance } from '../ui/appearance'
import { instructionLines } from './InstructionsDialog'
import { measureLines } from './MeasuresDialog'
import { Choice } from './Choice'
import { PhotoDialog } from './PhotoDialog'
import { Stepper } from './Stepper'
import { Swatch } from './Swatch'
import { patternAsChart, saveNow, useStore } from './store'

interface Props {
  onClose(): void
}

const GROUPS: Pattern['group'][] = ['Base e coste', 'Rilievo', 'Trine', 'Trecce', 'Jacquard']
const CRAFTS: [Craft, string][] = [
  ['knit', 'Ai ferri'],
  ['crochet', 'A uncinetto'],
]

export function LibraryDialog({ onClose }: Props) {
  const color = useStore((s) => s.project.color)
  const create = useStore((s) => s.create)
  const [craft, setCraft] = useState<Craft>(craftOf(useStore((s) => s.project.chart)))
  const patterns = craft === 'crochet' ? CROCHET_LIBRARY : LIBRARY
  const { project, ownPatterns, addPattern, removePattern } = useStore()
  const own = ownPatterns.filter((p) => craftOf(p.chart) === craft)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const keep = () => {
    const name = project.name.trim() || 'Senza nome'
    setMessage(addPattern() ? `“${name}” è tra i tuoi schemi.` : `“${name}” c’è già, uguale a questo.`)
    setCraft(craftOf(project.chart))
  }
  return (
    <Dialog title="Schemi pronti" onClose={onClose}>
      <div className="segments" role="group" aria-label="Tipo di lavoro">
        {CRAFTS.map(([id, label]) => (
          <button key={id} aria-pressed={craft === id} onClick={() => setCraft(id)}>
            {label}
          </button>
        ))}
      </div>
      <p>Scegline uno per iniziare un nuovo progetto. Quello aperto resta salvato.</p>
      <section>
        <h3>I miei schemi</h3>
        <div className="actions">
          <button className="secondary" onClick={keep}>
            Salva tra i miei schemi
          </button>
        </div>
        <p className="hint" role="status">
          {message || 'Conserva una copia dello schema aperto, da cui iniziare altri lavori.'}
        </p>
        {own.length > 0 && (
          <div className="gallery">
            {own.map((p) => (
              <div key={p.id} className="own-pattern">
                <button
                  onClick={() => {
                    create({ name: p.name, chart: p.chart, color: p.color })
                    onClose()
                  }}
                >
                  <Swatch chart={p.chart} color={p.color} />
                  <span>{p.name}</span>
                </button>
                <button
                  className="text-button"
                  aria-label={confirming === p.id ? `Togli per sempre ${p.name}` : `Togli ${p.name}`}
                  onClick={() => (confirming === p.id ? removePattern(p.id) : setConfirming(p.id))}
                >
                  {confirming === p.id ? 'Togli per sempre' : 'Togli'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      {GROUPS.filter((g) => patterns.some((p) => p.group === g)).map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          <div className="gallery">
            {patterns.filter((p) => p.group === g).map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  create({ name: p.name, chart: patternAsChart(p), color: p.color })
                  onClose()
                }}
              >
                <Swatch chart={p.chart} color={p.color ?? color} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </Dialog>
  )
}

export function ProjectsDialog({ onClose, onLink }: Props & { onLink(address: string): void }) {
  const { project, open, create, remove, restore, ownMotifs, ownPatterns } = useStore()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [photo, setPhoto] = useState(false)
  const [pasting, setPasting] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const refresh = () =>
    saveNow()
      .then(listProjects)
      .then(setProjects, () => {
        setProjects([])
        setError('Non riesco a leggere i progetti salvati su questo dispositivo.')
      })
  useEffect(() => void refresh(), [])

  const importFile = async (f: File) => {
    setError('')
    setMessage('')
    try {
      const data = parseFile(await f.text())
      if (!isBackup(data)) {
        create(readRecipe(data))
        onClose()
        return
      }
      await saveNow()
      const added = await restore(readBackup(data))
      await refresh()
      const parts = [`Figure aggiunte: ${added.motifs}.`]
      if (added.motifs) parts.push('Le trovi in Figure.')
      if (added.patterns) parts.push(`Schemi tuoi aggiunti: ${added.patterns}.`)
      if (added.projects) parts.unshift(`Progetti aggiunti: ${added.projects}.`)
      if (added.already) parts.push(`Progetti che avevi già: ${added.already}.`)
      setMessage(parts.join(' '))
    } catch (e) {
      setError(e instanceof RecipeError ? e.message : 'Non riesco a leggere questo file. Riprova.')
    }
  }

  const exportAll = async () => {
    setError('')
    try {
      await saveNow()
      const now = new Date()
      const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => `${n}`.padStart(2, '0')).join('-')
      await saveFile(`knitten-copia-${day}.knit.json`, new Blob([toBackup(await listProjects(), ownMotifs, ownPatterns)], { type: 'application/json' }))
      setMessage('Copia pronta: contiene tutti i progetti, i tuoi schemi e le tue figure.')
    } catch {
      setError('La copia non è stata salvata. Riprova.')
    }
  }

  if (photo) return <PhotoDialog onClose={onClose} />
  return (
    <Dialog title="Progetti" onClose={onClose}>
      <div className="actions">
        <button
          className="primary"
          onClick={() => {
            create({ name: 'Nuovo schema', chart: createChart(20, 20) })
            onClose()
          }}
        >
          Nuovo schema
        </button>
        <button
          className="secondary"
          onClick={() => {
            create({ name: 'Nuovo schema a uncinetto', chart: createChart(20, 14, 'flat', 'crochet') })
            onClose()
          }}
        >
          Nuovo a uncinetto
        </button>
        <button className="secondary" onClick={() => setPhoto(true)}>
          Da una foto
        </button>
        <button className="secondary" onClick={() => file.current!.click()}>
          Apri un file
        </button>
        <button className="secondary" aria-expanded={pasting} onClick={() => setPasting(!pasting)}>
          Apri un link
        </button>
        <button className="secondary" onClick={() => void exportAll()}>
          Esporta tutto
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="File della ricetta"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void importFile(f)
          }}
        />
      </div>
      {pasting && (
        <form
          className="name-motif"
          onSubmit={(e) => {
            e.preventDefault()
            onLink(new FormData(e.currentTarget).get('link') as string)
          }}
        >
          <label htmlFor="link">Incolla qui il link ricevuto</label>
          <input id="link" name="link" autoFocus required autoComplete="off" />
          <button className="primary">Apri</button>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <ul className="projects">
        {projects?.map((p) => (
          <li key={p.id}>
            <button
              className="project"
              onClick={() => {
                if (p.id !== project.id) open(p)
                onClose()
              }}
            >
              <Swatch chart={p.chart} color={p.color} />
              <span>
                <strong>{p.name || 'Senza nome'}</strong>
                <small>
                  {p.chart.craft && 'Uncinetto · '}
                  {p.id === project.id
                    ? 'Aperto adesso'
                    : new Date(p.updatedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}
                </small>
              </span>
            </button>
            {p.id !== project.id && (
              <button
                className="text-button"
                onClick={() => {
                  if (confirming !== p.id) return setConfirming(p.id)
                  void remove(p.id).then(refresh)
                }}
              >
                {confirming === p.id ? 'Elimina per sempre' : 'Elimina'}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="hint">
        I progetti restano solo su questo dispositivo. Ogni tanto usa Esporta tutto e conserva il file: con Apri un file ritrovi progetti, schemi e figure,
        anche su un altro dispositivo.
      </p>
    </Dialog>
  )
}

export function ExportDialog({ onClose }: Props) {
  const { project, style } = useStore()
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const preview = useRef<HTMLDivElement>(null)
  // One sheet for the preview and for the files: two would be too much for some phones.
  const drawn = useRef<Promise<HTMLCanvasElement>>(null)

  useEffect(() => {
    let current = true
    drawn.current = renderSheet(project.name, project.chart, project.color, style)
    drawn.current.then((sheet) => {
      if (!current) return
      sheet.setAttribute('role', 'img')
      sheet.setAttribute('aria-label', 'Anteprima del foglio con tessuto, schema e legenda')
      preview.current?.replaceChildren(sheet)
    }, () => current && setMessage('Non riesco a mostrare l’anteprima. Puoi comunque provare a scaricare.'))
    return () => {
      current = false
    }
  }, [project, style])

  const run = async (label: string, extension: string, make: () => Promise<Blob>) => {
    setBusy(label)
    setMessage('')
    try {
      await saveFile(fileName(project.name, extension), await make())
      setMessage(`${label}: file pronto.`)
    } catch (e) {
      setMessage(`${label}: il file non è stato salvato. Chiudi l’app, riaprila e riprova. Dettaglio: ${e instanceof Error ? e.message : String(e)}`)
    }
    setBusy('')
  }
  const fromSheet = async (make: (sheet: HTMLCanvasElement) => Blob | Promise<Blob>) => {
    try {
      return await make(await drawn.current!)
    } catch {
      // Most likely out of memory: a smaller sheet is better than none.
      return make(await renderSheet(project.name, project.chart, project.color, style, SHEET_PIXELS / 4))
    }
  }

  return (
    <Dialog title="Scarica" onClose={onClose}>
      <div className="export">
        <div className="sheet-preview" ref={preview} />
        <div className="export-options">
          <button className="primary" disabled={!!busy} onClick={() => run('Immagine', 'png', () => fromSheet(canvasToPng))}>
            Scarica immagine
          </button>
          <p>Tessuto, schema e legenda in un PNG. Comoda da tenere sul telefono.</p>
          <button className="secondary" disabled={!!busy} onClick={() => run('PDF', 'pdf', () => fromSheet((s) => canvasToPdf(s, [...instructionLines(project), ...measureLines(project)])))}>
            Scarica PDF
          </button>
          <p>Lo stesso foglio in A4, seguito dalle istruzioni scritte e da quello che hai messo in Capi.</p>
          <button
            className="secondary"
            disabled={!!busy}
            onClick={() => run('Ricetta', 'knit.json', async () => new Blob([toRecipe(project)], { type: 'application/json' }))}
          >
            Scarica ricetta
          </button>
          <p>Il file per continuare su un altro dispositivo. Aprilo da Progetti, Apri un file.</p>
          <p role="status" className="message">
            {busy ? `${busy}: preparo il file…` : message}
          </p>
        </div>
      </div>
    </Dialog>
  )
}

export function SettingsDialog({ onClose }: Props) {
  const { project, setSize, setConstruction, style, setStyle } = useStore()
  const w = chartWidth(project.chart)
  const h = project.chart.rows.length
  const { Many, many } = rowTerms(project.chart)
  const crochet = !!project.chart.craft
  const [look, setLook] = useState(readAppearance)
  const changeLook = (change: Partial<Appearance>) => {
    const next = { ...look, ...change }
    setLook(next)
    applyAppearance(next)
  }
  return (
    <Dialog title="Impostazioni" onClose={onClose}>
      <h3>Dimensioni</h3>
      <Stepper label="Maglie" max={MAX_SIZE} value={w} onChange={(v) => setSize(v, h)} />
      <Stepper label={Many} max={MAX_SIZE} value={h} onChange={(v) => setSize(w, v)} />
      <p className="hint">Le maglie si aggiungono a sinistra e {many === 'righe' ? 'le' : 'i'} {many} in alto. Puoi sempre annullare.</p>
      <Choice<Construction>
        legend="Lavorazione"
        value={project.chart.construction}
        onChange={setConstruction}
        options={[
          ['flat', 'In piano, andata e ritorno'],
          ['round', 'In tondo'],
        ]}
      />
      <Choice<SymbolStyle>
        legend="Simboli"
        value={crochet && style === 'dot' ? 'dash' : style}
        onChange={setStyle}
        options={
          crochet
            ? [
                ['dash', 'Simboli internazionali'],
                ['letters', 'Sigle al posto dei simboli'],
              ]
            : [
                ['dash', 'Rovescio con il trattino'],
                ['dot', 'Rovescio con il punto'],
                ['letters', 'Lettere al posto dei simboli'],
              ]
        }
      />
      <fieldset className="moods">
        <legend>Tema dell'app</legend>
        {MOODS.map((m) => (
          <label key={m.id} data-mood={m.id}>
            <input type="radio" name="mood" checked={look.mood === m.id} onChange={() => changeLook({ mood: m.id })} />
            <i aria-hidden="true" />
            {m.name}
          </label>
        ))}
      </fieldset>
      <Choice<Appearance['mode']>
        legend="Luce"
        value={look.mode}
        onChange={(mode) => changeLook({ mode })}
        options={[
          ['auto', 'Come il dispositivo'],
          ['light', 'Chiaro'],
          ['dark', 'Scuro'],
        ]}
      />
    </Dialog>
  )
}
