import { useEffect, useRef, useState } from 'react'
import { chartWidth, createChart, isColorwork, MAX_SIZE, type Chart, type Construction } from '../core/chart'
import { LIBRARY, type Pattern } from '../core/library'
import type { SymbolStyle } from '../render/glyphs'
import { paintFabric, renderSheet } from '../render/sheet'
import { canvasToPdf, canvasToPng, fileName, saveFile } from '../storage/files'
import { listProjects } from '../storage/projects'
import { fromRecipe, RecipeError, toRecipe, type Project } from '../storage/recipe'
import { Dialog } from '../ui/Dialog'
import { Icon } from '../ui/Icon'
import { applyAppearance, MOODS, readAppearance, type Appearance } from '../ui/appearance'
import { prepareCanvas } from '../ui/useSize'
import { patternAsChart, saveNow, useStore } from './store'

interface Props {
  onClose(): void
}

function Swatch({ chart, color, size = isColorwork(chart) ? 7 : 12 }: { chart: Chart; color: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const { ctx, ratio } = prepareCanvas(ref.current!, 180, 116)
    paintFabric(ctx, chart, color, size, { x: 0, y: 0, width: 180, height: 116 }, ratio)
  }, [chart, color, size])
  return <canvas ref={ref} aria-hidden="true" />
}

const GROUPS: Pattern['group'][] = ['Base e coste', 'Rilievo', 'Trine', 'Trecce', 'Jacquard']

export function LibraryDialog({ onClose }: Props) {
  const color = useStore((s) => s.project.color)
  const create = useStore((s) => s.create)
  return (
    <Dialog title="Schemi pronti" onClose={onClose}>
      <p>Scegline uno per iniziare un nuovo progetto. Quello aperto resta salvato.</p>
      {GROUPS.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          <div className="gallery">
            {LIBRARY.filter((p) => p.group === g).map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  create(p.name, patternAsChart(p), p.color)
                  onClose()
                }}
              >
                <Swatch chart={p.chart} color={p.color ?? color} size={p.group === 'Jacquard' ? 7 : 12} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </Dialog>
  )
}

export function ProjectsDialog({ onClose }: Props) {
  const { project, open, create, remove } = useStore()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState('')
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
    try {
      const recipe = fromRecipe(await f.text())
      create(recipe.name, recipe.chart, recipe.color)
      onClose()
    } catch (e) {
      setError(e instanceof RecipeError ? e.message : 'Non riesco a leggere questo file. Riprova.')
    }
  }

  return (
    <Dialog title="Progetti" onClose={onClose}>
      <div className="actions">
        <button
          className="primary"
          onClick={() => {
            create('Nuovo schema', createChart(20, 20))
            onClose()
          }}
        >
          Nuovo schema
        </button>
        <button className="secondary" onClick={() => file.current!.click()}>
          Apri una ricetta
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
      {error && (
        <p className="error" role="alert">
          {error}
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
        I progetti restano solo su questo dispositivo. Per portarli altrove, o per averne una copia, scarica la ricetta.
      </p>
    </Dialog>
  )
}

export function ExportDialog({ onClose }: Props) {
  const { project, style } = useStore()
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const preview = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current = true
    void renderSheet(project.name, project.chart, project.color, style).then((sheet) => {
      if (!current) return
      sheet.setAttribute('role', 'img')
      sheet.setAttribute('aria-label', 'Anteprima del foglio con tessuto, schema e legenda')
      preview.current?.replaceChildren(sheet)
    })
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
    } catch {
      setMessage(`${label}: il file non è stato salvato. Riprova.`)
    }
    setBusy('')
  }
  const sheet = () => renderSheet(project.name, project.chart, project.color, style)

  return (
    <Dialog title="Scarica" onClose={onClose}>
      <div className="export">
        <div className="sheet-preview" ref={preview} />
        <div className="export-options">
          <button className="primary" disabled={!!busy} onClick={() => run('Immagine', 'png', async () => canvasToPng(await sheet()))}>
            Scarica immagine
          </button>
          <p>Tessuto, schema e legenda in un PNG. Comoda da tenere sul telefono.</p>
          <button className="secondary" disabled={!!busy} onClick={() => run('PDF', 'pdf', async () => canvasToPdf(await sheet()))}>
            Scarica PDF
          </button>
          <p>Lo stesso foglio in A4, da stampare.</p>
          <button
            className="secondary"
            disabled={!!busy}
            onClick={() => run('Ricetta', 'knit.json', async () => new Blob([toRecipe(project)], { type: 'application/json' }))}
          >
            Scarica ricetta
          </button>
          <p>Il file per continuare su un altro dispositivo. Aprilo da Progetti, Apri una ricetta.</p>
          <p role="status" className="message">
            {busy ? `${busy}: preparo il file…` : message}
          </p>
        </div>
      </div>
    </Dialog>
  )
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange(v: number): void }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <button className="icon-button" disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label={`Meno ${label.toLowerCase()}`}>
        <Icon name="minus" />
      </button>
      <input
        type="number"
        min={1}
        max={MAX_SIZE}
        aria-label={label}
        key={value}
        defaultValue={value}
        onBlur={(e) => {
          const v = Math.round(Number(e.target.value))
          if (v >= 1 && v <= MAX_SIZE) onChange(v)
          else e.target.value = `${value}`
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <button className="icon-button" disabled={value >= MAX_SIZE} onClick={() => onChange(value + 1)} aria-label={`Più ${label.toLowerCase()}`}>
        <Icon name="plus" />
      </button>
    </div>
  )
}

function Choice<T extends string>({ legend, value, options, onChange }: { legend: string; value: T; options: [T, string][]; onChange(v: T): void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map(([id, label]) => (
        <label key={id}>
          <input type="radio" name={legend} checked={value === id} onChange={() => onChange(id)} />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

export function SettingsDialog({ onClose }: Props) {
  const { project, setSize, setConstruction, style, setStyle } = useStore()
  const w = chartWidth(project.chart)
  const h = project.chart.rows.length
  const [look, setLook] = useState(readAppearance)
  const changeLook = (change: Partial<Appearance>) => {
    const next = { ...look, ...change }
    setLook(next)
    applyAppearance(next)
  }
  return (
    <Dialog title="Impostazioni" onClose={onClose}>
      <h3>Misure</h3>
      <Stepper label="Maglie" value={w} onChange={(v) => setSize(v, h)} />
      <Stepper label="Ferri" value={h} onChange={(v) => setSize(w, v)} />
      <p className="hint">Le maglie si aggiungono a sinistra e i ferri in alto. Puoi sempre annullare.</p>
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
        value={style}
        onChange={setStyle}
        options={[
          ['dash', 'Rovescio con il trattino'],
          ['dot', 'Rovescio con il punto'],
          ['letters', 'Lettere al posto dei simboli'],
        ]}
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
