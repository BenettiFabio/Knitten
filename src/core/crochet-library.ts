import { COVERED, createChart, paintColor, type Chart } from './chart'
import type { Pattern } from './library'
import { motifById, motifSize, stampMotif } from './motifs'
import { stitch } from './stitches'

/** Rows bottom to top, stitches left to right as seen from the right side. */
const crochet = (id: string, name: string, group: Pattern['group'], ...rows: string[]): Pattern => ({
  id,
  name,
  group,
  chart: {
    construction: 'flat',
    craft: 'crochet',
    rows: rows.map((r) => r.split(' ').flatMap((s) => [s, ...Array<string>(stitch(s).width - 1).fill(COVERED)])),
  },
})

const picture = (id: string, name: string, color: string, chart: Chart): Pattern => ({ id, name, group: 'Jacquard', color, chart })
const ground = (width: number, height: number, accents: string[]): Chart => ({ ...createChart(width, height, 'flat', 'crochet'), accents })

/** A motif with some plain stitches around it. */
const framed = (id: string, hex: string): Chart => {
  const motif = motifById(id)
  const { width, height } = motifSize(motif)
  return stampMotif(ground(width + 4, height + 4, [hex]), motif, 2, 2, 1)
}

const stripes = (): Chart => {
  let chart = ground(6, 12, ['#23707a', '#e9dfcd'])
  for (let row = 0; row < 12; row++) chart = paintColor(chart, { row, col: 0 }, { row, col: 5 }, Math.floor(row / 4))
  return chart
}

export const CROCHET_LIBRARY: Pattern[] = [
  crochet('c-sc', 'Maglia bassa', 'Base e coste', 'sc', 'sc'),
  crochet('c-hdc', 'Mezza maglia alta', 'Base e coste', 'hdc', 'hdc'),
  crochet('c-dc', 'Maglia alta', 'Base e coste', 'dc', 'dc'),
  crochet('c-mixed', 'Basse e alte alternate', 'Base e coste', 'sc', 'dc'),
  // Always the far strand for who is working: from the right side it changes at every row.
  crochet('c-ridges', 'Costa a maglia bassa', 'Base e coste', 'scblo', 'scflo'),

  crochet('c-rib', 'Coste in rilievo', 'Rilievo', 'fpdc fpdc bpdc bpdc', 'fpdc fpdc bpdc bpdc'),
  crochet('c-basket', 'Canestro in rilievo', 'Rilievo', ...Array<string>(3).fill('fpdc fpdc fpdc bpdc bpdc bpdc'), ...Array<string>(3).fill('bpdc bpdc bpdc fpdc fpdc fpdc')),
  // On return rows, so that they stand out on the right side.
  crochet('c-bobbles', 'Noccioline', 'Rilievo', 'sc sc sc sc', 'sc sc cbobble sc', 'sc sc sc sc', 'cbobble sc sc sc'),

  crochet('c-linen', 'Punto lino', 'Trine', 'sc ch', 'ch sc'),
  crochet('c-filet', 'Rete filet', 'Trine', 'dc ch', 'dc ch'),
  crochet('c-filet-check', 'Filet a quadretti', 'Trine', ...Array<string>(2).fill('dc dc dc dc dc ch dc ch'), ...Array<string>(2).fill('dc ch dc ch dc dc dc dc')),
  crochet('c-v', 'Punto V', 'Trine', 'vst', 'vst'),
  crochet('c-shells', 'Ventagli', 'Trine', 'sc shell sc shell sc', 'dc dc dc sc shell sc dc dc dc'),

  picture('c-stripes', 'Righe a tre colori', '#d4708f', stripes()),
  picture('c-hearts', 'Cuoricini', '#f7f4ef', framed('heart', '#b8233f')),
  picture('c-cats', 'Gattini', '#e9dfcd', framed('cat-sitting', '#2b282d')),
  picture('c-cat-face', 'Musetto', '#7d9a78', framed('cat-face', '#2b282d')),
  picture('c-frog', 'Ranocchia', '#f7f4ef', framed('frog-sitting', '#7d9a78')),
]
