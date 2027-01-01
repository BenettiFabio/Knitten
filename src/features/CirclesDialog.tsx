import { useMemo, useRef, useState } from 'react'
import { craftOf } from '../core/chart'
import { CIRCLE_STITCHES, diameter, GROUP_LIMIT, namesOf, NOT_A_ROUND, OWN, OWN_NAME, planCircle, rateOf, ROUND_LIMIT, writeCircle, type Circle, type CircleGroup } from '../core/circle'
import { cm, GAUGE_LIMIT, TYPICAL_GAUGE, type Gauge } from '../core/gauge'
import type { Craft } from '../core/stitches'
import { readCircleChoices, saveCircleChoices, type CircleChoices } from '../storage/circle'
import { Dialog } from '../ui/Dialog'
import { Stepper } from './Stepper'
import { useStore } from './store'

const CRAFTS: [Craft, string][] = [
  ['knit', 'Ai ferri'],
  ['crochet', 'A uncinetto'],
]

const rateText = (craft: Craft, rate: number, estimate = false) => `${estimate ? 'circa ' : ''}${craft === 'knit' ? `${rate * 2} ogni 2 giri` : `${rate} a giro`}`

/** Half the side of the drawing, and the narrowest stitch worth a line of its own. */
const RADIUS = 98
const NARROWEST = 3.5

/** Seen from the right side, worked anticlockwise from the top. */
function CircleDrawing({ circle, label }: { circle: Circle; label: string }) {
  const rings = useMemo(() => {
    // The ring, or the cast-on, at the centre.
    const hole = circle.rounds[0]!.rate * 0.4
    const scale = RADIUS / (circle.edge + hole)
    let inner = hole * scale
    return circle.rounds.map((round) => {
      const from = inner
      const to = (inner += round.rate * scale)
      const at = (stitch: number, r: number) => {
        const angle = (stitch / round.total) * 2 * Math.PI
        return `${(-Math.sin(angle) * r).toFixed(2)} ${(-Math.cos(angle) * r).toFixed(2)}`
      }
      let increases = ''
      let position = 0
      for (const { parts, times } of round.parts) {
        for (let i = 0; i < times; i++) {
          for (const { into, count } of parts) {
            for (let c = 0; into > 1 && c < count; c++) {
              const [a, b] = [position + c * into, position + (c + 1) * into]
              const large = into > round.total / 2 ? 1 : 0
              increases += `M${at(a, from)}L${at(a, to)}A${to} ${to} 0 ${large} 0 ${at(b, to)}L${at(b, from)}A${from} ${from} 0 ${large} 1 ${at(a, from)}Z`
            }
            position += count * into
          }
        }
      }
      let divisions = ''
      if ((2 * Math.PI * to) / round.total >= NARROWEST) for (let s = 0; s < round.total; s++) divisions += `M${at(s, from)}L${at(s, to)}`
      return { to, increases, divisions, odd: round.group % 2 === 1 }
    })
  }, [circle])
  return (
    <svg className="circle" viewBox="-100 -100 200 200" role="img" aria-label={label}>
      {/* From the outside in, each disc covering the middle of the one before. */}
      {rings.toReversed().map((r) => (
        <circle key={r.to} r={r.to} className={r.odd ? 'other' : undefined} />
      ))}
      {rings.map((r) => (
        <g key={r.to}>
          <path className="more" d={r.increases} />
          <path d={r.divisions} />
        </g>
      ))}
    </svg>
  )
}

export function CirclesDialog({ onClose }: { onClose(): void }) {
  const project = useStore((s) => s.project)
  const opened = craftOf(project.chart)
  const [choices, setChoices] = useState(readCircleChoices)
  const [copied, setCopied] = useState('')
  const addButton = useRef<HTMLButtonElement>(null)
  const change = (next: Partial<CircleChoices>) => {
    const all = { ...choices, ...next }
    setChoices(all)
    saveCircleChoices(all)
    setCopied('')
  }

  const craft = (choices.openedFrom === opened && choices.craft) || opened
  const groups = choices.groups[craft]
  const gauge: Gauge = choices.gauge[craft] ?? (craft === opened ? project.gauge : undefined) ?? TYPICAL_GAUGE[craft]
  const setGroups = (next: CircleGroup[]) => change({ groups: { ...choices.groups, [craft]: next } })
  const setGauge = (next: Partial<Gauge>) => change({ gauge: { ...choices.gauge, [craft]: { ...gauge, ...next } } })

  const stitches = CIRCLE_STITCHES[craft]
  const own = groups.some((g) => g.stitch === OWN)
  const ownRate = rateOf(craft, OWN, gauge)
  const estimated = groups.some((g) => stitches.find((s) => s.id === g.stitch)?.estimate)
  const total = groups.reduce((sum, g) => sum + g.rounds, 0)
  const circle = useMemo(() => planCircle(craft, groups, gauge), [craft, groups, gauge.stitches, gauge.rows])
  const written = useMemo(() => circle && writeCircle(circle), [circle])
  const size = circle && `${total === 1 ? 'Dopo 1 giro' : `Dopo ${total} giri`}: ${circle.rounds.at(-1)!.total} maglie, diametro circa ${cm(diameter(circle, gauge.stitches))}`

  const add = () => {
    const [first, second] = craft === 'knit' ? ['stockinette', 'garter'] : ['sc', 'dc']
    setGroups([...groups, { stitch: groups.at(-1)!.stitch === second ? first! : second!, rounds: Math.min(2, ROUND_LIMIT - total) }])
  }
  const copy = () => {
    const { start, notes, rounds } = written!
    const text = [craft === 'knit' ? 'Cerchio ai ferri' : 'Cerchio a uncinetto', `${size}.`, '', ...notes, '', start, ...rounds.map((r) => `${r.label}: ${r.text}`)].join('\n')
    navigator.clipboard.writeText(text).then(
      () => setCopied('Testo copiato: puoi incollarlo in un messaggio.'),
      () => setCopied('Non riesco a copiare il testo.'),
    )
  }

  let last = 0
  return (
    <Dialog title="Cerchi" onClose={onClose}>
      <p>Un cerchio resta piatto se a ogni giro aggiungi le maglie giuste. Scegli i punti: i conti li fa l’app.</p>
      <div className="circles">
        <div className="measures">
          <div className="segments" role="group" aria-label="Tipo di lavoro">
            {CRAFTS.map(([id, label]) => (
              <button key={id} aria-pressed={craft === id} onClick={() => change({ craft: id, openedFrom: opened })}>
                {label}
              </button>
            ))}
          </div>
          <section>
            <h3>Giri</h3>
            {groups.map((g, i) => {
              const from = last + 1
              last += g.rounds
              const set = (next: Partial<CircleGroup>) => setGroups(groups.map((old, n) => (n === i ? { ...old, ...next } : old)))
              return (
                <div className="circle-group" key={i}>
                  <label htmlFor={`circle-stitch-${i}`}>Punto {i + 1}</label>
                  <small>{from === last ? `giro ${from}` : `dal giro ${from} al ${last}`}</small>
                  <select id={`circle-stitch-${i}`} value={g.stitch} onChange={(e) => set({ stitch: e.target.value })}>
                    {stitches.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}, {rateText(craft, s.rate, s.estimate)}
                      </option>
                    ))}
                    <option value={OWN}>{ownRate ? `${OWN_NAME}, ${rateText(craft, ownRate)}` : OWN_NAME}</option>
                  </select>
                  <Stepper label={`Giri, punto ${i + 1}`} max={ROUND_LIMIT - total + g.rounds} value={g.rounds} onChange={(rounds) => set({ rounds })} />
                  {groups.length > 1 && (
                    <button
                      className="text-button"
                      onClick={() => {
                        setGroups(groups.filter((_, n) => n !== i))
                        // Once enabled again, if the limit had been reached.
                        setTimeout(() => addButton.current?.focus())
                      }}
                    >
                      Togli il punto {i + 1}
                    </button>
                  )}
                </div>
              )
            })}
            <div className="actions">
              <button ref={addButton} className="secondary" disabled={groups.length >= GROUP_LIMIT || total >= ROUND_LIMIT} onClick={add}>
                Aggiungi un altro punto
              </button>
            </div>
            {(groups.length >= GROUP_LIMIT || total >= ROUND_LIMIT) && (
              <p className="hint">
                Si arriva fino a {GROUP_LIMIT} punti e {ROUND_LIMIT} giri.
              </p>
            )}
            {estimated && <p className="hint">Dove c’è scritto “circa” il numero è una stima: prova i primi giri e guarda se il cerchio resta piatto.</p>}
          </section>
          <section>
            <h3>Il tuo campione</h3>
            {own && <p>Lavora un quadrato di prova con il tuo punto, poi conta maglie e giri in 10 cm.</p>}
            <Stepper label="Maglie in 10 cm" max={GAUGE_LIMIT} value={gauge.stitches} onChange={(n) => setGauge({ stitches: n })} />
            {own && <Stepper label="Giri in 10 cm" max={GAUGE_LIMIT} value={gauge.rows} onChange={(n) => setGauge({ rows: n })} />}
            {!own && <p className="hint">Serve solo per stimare la grandezza.</p>}
          </section>
        </div>

        {circle ? (
          <figure>
            <p role="status">
              <strong>{size}</strong>
            </p>
            <CircleDrawing circle={circle} label={`Disegno del cerchio. ${size}. Gli aumenti sono evidenziati: sono gli stessi scritti giro per giro.`} />
            <figcaption>
              <span>
                <i /> Zone piene: gli aumenti
              </span>
              {groups.length > 1 && <span className="hint">Lo sfondo cambia quando cambia il punto.</span>}
              <span className="hint">La grandezza è una stima: dipende dalla tua mano.</span>
            </figcaption>
          </figure>
        ) : (
          <p className="error" role="alert">
            Con questi numeri non viene un cerchio. Ricontrolla maglie e giri in 10 cm.
          </p>
        )}
      </div>

      {written && (
        <section>
          <h3>Giro per giro</h3>
          <div className="actions">
            <button className="primary" onClick={copy}>
              Copia il testo
            </button>
          </div>
          <p role="status" className="hint">
            {copied}
          </p>
          {written.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
          <p>
            <strong>{written.start}</strong>
          </p>
          <ol className="instructions">
            {written.rounds.map((r) => (
              <li key={r.label}>
                <strong>{r.label}:</strong> {r.text}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="measures">
        <h3>Perché</h3>
        <p>Ogni giro sta intorno a quello prima, quindi deve essere più lungo. Più il punto è alto, più maglie servono.</p>
        <p>
          <strong>Pochi aumenti:</strong> il bordo tira e il cerchio diventa una ciotola.
        </p>
        <p>
          <strong>Troppi aumenti:</strong> il bordo si arriccia e fa le onde.
        </p>
        <p>Conta anche la tua mano. Se il cerchio si alza o si arriccia, scegli “{OWN_NAME}” e scrivi i tuoi numeri.</p>
      </section>

      <details className="own-sizes circle-list">
        <summary>Tutti i punti</summary>
        <ul>
          {stitches.map((s) => (
            <li key={s.id}>
              <strong>{s.name}:</strong> {rateText(craft, s.rate, s.estimate)}
              {s.estimate && ' (stima)'}.
            </li>
          ))}
          {NOT_A_ROUND[craft].map((r) => (
            <li key={r.ids[0]}>
              <strong>{namesOf(craft, r)}:</strong> {r.why}
            </li>
          ))}
        </ul>
      </details>
    </Dialog>
  )
}
