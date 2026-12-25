import { useMemo, useState } from 'react'
import { validate, type Chart } from '../core/chart'
import { rowWord, writeInstructions } from '../core/instructions'
import { loopOf } from '../core/progress'
import type { TextLine } from '../storage/files'
import type { Project } from '../storage/recipe'
import { Dialog } from '../ui/Dialog'
import { useStore } from './store'

const NOTE = 'La parte tra asterischi si ripete per le volte indicate. Quella tra parentesi quadre è il motivo da ripetere in larghezza.'

const ODD = 'I ferri da ripetere sono dispari: a ogni ripetizione diritto e rovescio del lavoro si scambiano. Con Lavora l’app li inverte da sola.'
const isOdd = (chart: Chart) => chart.construction === 'flat' && (loopOf(chart).last - loopOf(chart).first) % 2 === 0

/** The written pattern as plain lines, for the PDF and the clipboard. */
export function instructionLines({ name, chart, gauge }: Project): TextLine[] {
  const { castOn, rows, glossary } = writeInstructions(chart)
  const flat = chart.construction === 'flat'
  return [
    { text: name, title: true },
    { text: flat ? 'Lavoro in piano, andata e ritorno.' : 'Lavoro in tondo.' },
    ...(gauge ? [{ text: `Campione: ${gauge.stitches} maglie e ${gauge.rows} ferri in 10 cm.` }] : []),
    { text: `Avvia ${castOn} maglie.` },
    ...(chart.repeat ? [{ text: `Motivo da ripetere in altezza: dal ${rowWord(chart).toLowerCase()} ${chart.repeat.row + 1} al ${chart.repeat.row + chart.repeat.height}.` }] : []),
    { text: NOTE },
    ...(isOdd(chart) ? [{ text: ODD }] : []),
    { text: flat ? 'Ferri' : 'Giri', title: true },
    ...rows.map((r) => ({ text: `${r.label}: ${r.text}` })),
    ...(glossary.length ? [{ text: 'Come si lavorano i punti', title: true }] : []),
    ...glossary.map((g) => ({ text: `${g.name}: ${g.how}` })),
  ]
}

export function InstructionsDialog({ onClose }: { onClose(): void }) {
  const project = useStore((s) => s.project)
  const { chart } = project
  const { castOn, rows, glossary } = useMemo(() => writeInstructions(chart), [chart])
  const wrong = useMemo(() => validate(chart), [chart])
  const [copied, setCopied] = useState('')
  const copy = () =>
    navigator.clipboard.writeText(instructionLines(project).map((l) => (l.title ? `\n${l.text}` : l.text)).join('\n').trim()).then(
      () => setCopied('Testo copiato: puoi incollarlo in un messaggio.'),
      () => setCopied('Non riesco a copiare il testo. Lo trovi anche nel PDF, da Scarica.'),
    )
  return (
    <Dialog title="Istruzioni" onClose={onClose}>
      {wrong.length > 0 && (
        <p className="error">
          Ferro {wrong[0]!.row + 1}: {wrong[0]!.message}
        </p>
      )}
      <div className="actions">
        <button className="primary" onClick={() => void copy()}>
          Copia il testo
        </button>
      </div>
      <p role="status" className="hint">
        {copied || NOTE}
      </p>
      {isOdd(chart) && <p className="notice">{ODD}</p>}
      <p>
        <strong>Avvia {castOn} maglie.</strong>
      </p>
      <ol className="instructions">
        {rows.map((r) => (
          <li key={r.row}>
            <strong>{r.label}:</strong> {r.text}
          </li>
        ))}
      </ol>
      {glossary.length > 0 && (
        <section>
          <h3>Come si lavorano i punti</h3>
          {glossary.map((g) => (
            <p key={g.name}>
              <strong>{g.name}:</strong> {g.how}
            </p>
          ))}
        </section>
      )}
    </Dialog>
  )
}
