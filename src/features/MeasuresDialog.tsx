import { useMemo } from 'react'
import { cm, castOn, GAUGE_LIMIT, heightInCm, widthInCm, type Gauge } from '../core/gauge'
import { completePlan, defaultPlan, garment, GARMENTS, stitchesIn, type GarmentKind, type Piece, type Plan } from '../core/garment'
import { DEFAULT_SWATCH, yarnNeeded, type YarnNeed } from '../core/yarn'
import type { TextLine } from '../storage/files'
import type { Project } from '../storage/recipe'
import { Dialog } from '../ui/Dialog'
import { Choice } from './Choice'
import { Stepper } from './Stepper'
import { useStore } from './store'

const KINDS = (Object.keys(GARMENTS) as GarmentKind[]).map((k): [GarmentKind, string] => [k, GARMENTS[k].label])
export const NOTES_LIMIT = 2000

const yarnName = (n: number) => (n ? `Filo ${n + 1}` : 'Filo 1, base')
const needText = ({ grams, balls }: YarnNeed, ball: number) =>
  grams <= 5 ? 'basta un avanzo, meno di 5 g' : `circa ${grams} g, ${balls === 1 ? '1 gomitolo' : `${balls} gomitoli`} da ${ball} g`
const sizeText = (p: Piece) => `${cm(p.width)} × ${cm(p.height)}`

/** Measures, yarn and notes as plain lines, for the PDF. Only what the person has set up. */
export function measureLines({ chart, gauge, plan, yarn, notes }: Project): TextLine[] {
  const made = gauge && plan && garment(chart, gauge, plan)
  const lines: TextLine[] = []
  if (made && !made.problem) {
    lines.push({ text: `${GARMENTS[plan.kind].label}: come farlo`, title: true })
    lines.push({ text: `Misure in cm: ${GARMENTS[plan.kind].measures.map((m) => `${m.label.toLowerCase()} ${completePlan(plan).sizes[m.id]}`).join(', ')}.` })
    for (const p of made.pieces) {
      lines.push({ text: `${p.name}, ${sizeText(p)}` })
      p.steps.forEach((s, i) => lines.push({ text: `${i + 1}. ${s}` }))
    }
    made.finishing.forEach((text) => lines.push({ text }))
    if (yarn) {
      lines.push({ text: 'Lana, stima', title: true })
      for (const need of yarnNeeded(chart, gauge, yarn, stitchesIn(made))) lines.push({ text: `${yarnName(need.yarn)}: ${needText(need, yarn.ball)}.` })
    }
  }
  if (notes?.trim()) lines.push({ text: 'Note', title: true }, ...notes.trim().split('\n').map((text) => ({ text })))
  return lines
}

/** Outline with its real proportions. */
function Outline({ piece: p }: { piece: Piece }) {
  const [w, h] = [Math.max(...p.outline.map(([x]) => x)), Math.max(...p.outline.map(([, y]) => y))]
  const scale = 110 / Math.max(w, h)
  return (
    <svg className="outline" width={w * scale + 6} height={h * scale + 6} aria-hidden="true">
      <polygon points={p.outline.map(([x, y]) => `${x * scale + 3},${(h - y) * scale + 3}`).join(' ')} />
    </svg>
  )
}

export function MeasuresDialog({ onClose }: { onClose(): void }) {
  const { project, update } = useStore()
  const { gauge, chart, notes = '' } = project
  return (
    <Dialog title="Misure" onClose={onClose}>
      <div className="measures">
        <section>
          <h3>Il tuo campione</h3>
          {gauge ? (
            <>
              <p className="hint">In 10 cm ci sono:</p>
              <Stepper label="Maglie in 10 cm" max={GAUGE_LIMIT} value={gauge.stitches} onChange={(stitches) => update({ gauge: { ...gauge, stitches } })} />
              <Stepper label="Ferri in 10 cm" max={GAUGE_LIMIT} value={gauge.rows} onChange={(rows) => update({ gauge: { ...gauge, rows } })} />
              <p>
                Lo schema misura circa <strong>{cm(widthInCm(gauge, castOn(chart)))}</strong> di larghezza e{' '}
                <strong>{cm(heightInCm(gauge, chart.rows.length))}</strong> di altezza.
              </p>
              <div className="actions">
                <button className="text-button" onClick={() => update({ gauge: undefined })}>
                  Togli il campione
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="hint">Lavora un quadrato di prova, conta maglie e ferri in 10 cm e scrivili qui: l’app calcola misure, maglie e lana.</p>
              <div className="actions">
                <button className="primary" onClick={() => update({ gauge: { stitches: 22, rows: 30 } })}>
                  Inserisci il campione
                </button>
              </div>
            </>
          )}
        </section>
        {gauge && <GarmentSection project={project} gauge={gauge} />}
        <section>
          <h3>
            <label htmlFor="notes">Note</label>
          </h3>
          <textarea
            id="notes"
            rows={4}
            maxLength={NOTES_LIMIT}
            value={notes}
            placeholder="Ferri usati, marca della lana, per chi è…"
            onChange={(e) => update({ notes: e.target.value || undefined })}
          />
        </section>
      </div>
    </Dialog>
  )
}

function GarmentSection({ project, gauge }: { project: Project; gauge: Gauge }) {
  const update = useStore((s) => s.update)
  const { chart, yarn } = project
  const plan = useMemo((): Plan => completePlan(project.plan ?? defaultPlan('rectangle')), [project.plan])
  const { label, measures, presets } = GARMENTS[plan.kind]
  const made = useMemo(() => garment(chart, gauge, plan), [chart, gauge, plan])
  const yarns = [project.color, ...(chart.accents ?? [])]
  return (
    <>
      <section>
        <Choice<GarmentKind> legend="Cosa vuoi fare?" value={plan.kind} options={KINDS} onChange={(kind) => update({ plan: defaultPlan(kind) })} />
        <div className="actions" role="group" aria-label="Misure già pronte">
          {presets.map((p) => (
            <button
              key={p.label}
              className="secondary"
              aria-pressed={measures.every((m) => plan.sizes[m.id] === p.sizes[m.id])}
              onClick={() => update({ plan: { ...plan, sizes: p.sizes } })}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="hint">Sono misure indicative, in centimetri: correggile con le tue.</p>
        {measures.map((m) => (
          <Stepper
            key={m.id}
            label={m.label}
            min={m.min}
            max={m.max}
            value={plan.sizes[m.id]!}
            onChange={(v) => update({ plan: { ...plan, sizes: { ...plan.sizes, [m.id]: v } } })}
          />
        ))}
      </section>
      {made.problem ? (
        <p className="error" role="alert">
          {made.problem}
        </p>
      ) : (
        <section>
          <h3>{label}: come farlo</h3>
          {made.pieces.map((p) => (
            <div className="piece" key={p.name}>
              <Outline piece={p} />
              <div>
                <h4>
                  {p.name} <small>{sizeText(p)}</small>
                </h4>
                <ol>
                  {p.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            </div>
          ))}
          {made.finishing.map((f) => (
            <p key={f}>{f}</p>
          ))}
          <p className="hint">Lo stesso testo finisce nel PDF, in Scarica.</p>
        </section>
      )}
      <section>
        <h3>Quanta lana serve?</h3>
        {yarn ? (
          <>
            <p className="hint">Più grande è il campione che pesi, più precisa è la stima.</p>
            <Stepper label="Campione, larghezza in cm" max={100} value={yarn.width} onChange={(width) => update({ yarn: { ...yarn, width } })} />
            <Stepper label="Campione, altezza in cm" max={100} value={yarn.height} onChange={(height) => update({ yarn: { ...yarn, height } })} />
            <Stepper label="Campione, peso in g" max={999} value={yarn.grams} onChange={(grams) => update({ yarn: { ...yarn, grams } })} />
            <Stepper label="Un gomitolo, in g" max={999} value={yarn.ball} onChange={(ball) => update({ yarn: { ...yarn, ball } })} />
            {!made.problem && (
              <ul className="needs" role="status">
                {yarnNeeded(chart, gauge, yarn, stitchesIn(made)).map((n) => (
                  <li key={n.yarn}>
                    <i style={{ background: yarns[n.yarn] }} />
                    <span>
                      <strong>{yarnName(n.yarn)}:</strong> {needText(n, yarn.ball)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="hint">È una stima con il 10% in più di scorta. Nel dubbio prendi un gomitolo in più, dello stesso bagno di colore.</p>
          </>
        ) : (
          <>
            <p className="hint">Pesa il campione con la bilancia da cucina: l’app calcola i gomitoli per ogni colore.</p>
            <div className="actions">
              <button className="secondary" onClick={() => update({ yarn: DEFAULT_SWATCH })}>
                Inserisci il peso
              </button>
            </div>
          </>
        )}
      </section>
    </>
  )
}
