import { useState } from 'react'
import { cm, castOn, GAUGE_LIMIT, heightInCm, piece, widthInCm } from '../core/gauge'
import { Stepper } from './Stepper'
import { useStore } from './store'

/** Centimetres, once the person has knitted a swatch. */
export function GaugeSection() {
  const { project, setGauge } = useStore()
  const { gauge, chart } = project
  const [width, setWidth] = useState(40)
  const [height, setHeight] = useState(50)
  if (!gauge) {
    return (
      <section>
        <h3>Centimetri</h3>
        <p className="hint">Lavora un campione, conta maglie e ferri in 10 cm e scrivili qui: l’app calcola le misure.</p>
        <div className="actions">
          <button className="secondary" onClick={() => setGauge({ stitches: 22, rows: 30 })}>
            Inserisci il campione
          </button>
        </div>
      </section>
    )
  }
  const { across, up } = piece(chart, gauge, width, height)
  const detail = ({ repeats, unit, edge }: typeof across, what: string) =>
    `${repeats} ${repeats === 1 ? 'ripetizione' : 'ripetizioni'} da ${unit}${edge ? `, più ${edge} ${what}` : ''}`
  return (
    <section>
      <h3>Centimetri</h3>
      <p className="hint">Nel tuo campione, in 10 cm:</p>
      <Stepper label="Maglie in 10 cm" max={GAUGE_LIMIT} value={gauge.stitches} onChange={(stitches) => setGauge({ ...gauge, stitches })} />
      <Stepper label="Ferri in 10 cm" max={GAUGE_LIMIT} value={gauge.rows} onChange={(rows) => setGauge({ ...gauge, rows })} />
      <p>
        Lo schema misura circa <strong>{cm(widthInCm(gauge, castOn(chart)))}</strong> di larghezza e <strong>{cm(heightInCm(gauge, chart.rows.length))}</strong> di
        altezza.
      </p>
      <h3>Quante maglie mi servono?</h3>
      <Stepper label="Larghezza in cm" max={999} value={width} onChange={setWidth} />
      <Stepper label="Altezza in cm" max={999} value={height} onChange={setHeight} />
      <div className="pieces" role="status">
        <p>
          <strong>Avvia {across.total} maglie</strong> ({cm(widthInCm(gauge, across.total))}): {detail(across, 'di bordo')}.
        </p>
        <p>
          <strong>Lavora {up.total} ferri</strong> ({cm(heightInCm(gauge, up.total))}): {detail(up, 'fuori dalla ripetizione')}.
        </p>
      </div>
      {!chart.repeat && <p className="hint">Conto l’intero schema come ripetizione. Se hai dei bordi, segna la parte da ripetere con Seleziona.</p>}
      <div className="actions">
        <button className="text-button" onClick={() => setGauge(undefined)}>
          Togli il campione
        </button>
      </div>
    </section>
  )
}
