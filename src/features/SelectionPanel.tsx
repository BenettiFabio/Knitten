import { useState } from 'react'
import { clearArea, copyArea, mirrorArea, motifFromArea } from '../core/clip'
import { chartWidth, rowTerms } from '../core/chart'
import { Icon } from '../ui/Icon'
import { useSelectedArea, useStore } from './store'

export function SelectionPanel() {
  const area = useSelectedArea()
  const { project, clip, pasting, moving, copy, setPasting, setMoving, edit, addMotif } = useStore()
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const chart = project.chart
  const motif = area && motifFromArea(chart, area)
  const r = chart.repeat
  const isRepeat = !!r && !!area && r.row === area.row && r.col === area.col && r.width === area.width && r.height === area.height

  const hint = pasting
    ? 'Tocca lo schema dove vuoi incollare. Tocca di nuovo Incolla per finire.'
    : moving && area
      ? area.width === chartWidth(chart) && area.height === chart.rows.length
        ? 'Hai selezionato tutto lo schema: non c’è spazio per spostarlo. Seleziona solo il disegno.'
        : 'Trascina sullo schema per spostare l’area, o usa le frecce. Tocca di nuovo Sposta area per finire.'
      : area
        ? `Selezionati: ${area.width} × ${area.height} (maglie × ${rowTerms(chart).many}).`
        : 'Trascina sullo schema per selezionare un’area.'

  if (naming && motif) {
    return (
      <form
        className="name-motif"
        onSubmit={(e) => {
          e.preventDefault()
          addMotif({ ...motif, name: name.trim() || 'La mia figura' })
          setNaming(false)
          setName('')
        }}
      >
        <label htmlFor="motif-name">Nome della figura{motif.yarns ? ` (${motif.yarns.length} colori, li porta con sé)` : ''}</label>
        <input id="motif-name" autoFocus value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        <button className="primary">Salva figura</button>
        <button type="button" className="text-button" onClick={() => setNaming(false)}>
          Lascia stare
        </button>
      </form>
    )
  }
  return (
    <>
      <p className="palette-hint" role="status">
        {hint}
      </p>
      <div className="stitches" role="group" aria-label="Azioni sulla selezione">
        <button className="stitch yarn-choice" disabled={!area} aria-pressed={moving} onClick={() => setMoving(!moving)}>
          <Icon name="shift" />
          <span>Sposta area</span>
        </button>
        <button className="stitch yarn-choice" disabled={!area} onClick={() => area && copy(copyArea(chart, area))}>
          <Icon name="copy" />
          <span>Copia</span>
        </button>
        <button className="stitch yarn-choice" disabled={!clip} aria-pressed={pasting} onClick={() => setPasting(!pasting)}>
          <Icon name="paste" />
          <span>Incolla</span>
        </button>
        <button className="stitch yarn-choice" disabled={!area} onClick={() => area && edit((c) => mirrorArea(c, area))}>
          <Icon name="mirror" />
          <span>Specchia</span>
        </button>
        <button className="stitch yarn-choice" disabled={!motif} onClick={() => setNaming(true)}>
          <Icon name="star" />
          <span>Crea figura</span>
        </button>
        <button
          className="stitch yarn-choice"
          disabled={!area && !r}
          aria-pressed={isRepeat}
          onClick={() => edit((c) => ({ ...c, repeat: isRepeat || !area ? undefined : area }))}
        >
          <Icon name="repeat" />
          <span>{isRepeat || !area ? 'Togli ripetizione' : 'Segna ripetizione'}</span>
        </button>
        <button
          className="stitch yarn-choice"
          disabled={!area}
          onClick={() => area && edit((c) => clearArea(c, area))}
        >
          <Icon name="erase" />
          <span>Svuota</span>
        </button>
      </div>
    </>
  )
}
