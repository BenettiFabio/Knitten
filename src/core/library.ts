import { COVERED, createChart, paintColor, type Chart } from './chart'
import { motifById, stampMotif } from './motifs'
import { stitch } from './stitches'

export interface Pattern {
  id: string
  name: string
  group: 'Base e coste' | 'Rilievo' | 'Trine' | 'Trecce' | 'Jacquard'
  /** One repeat. */
  chart: Chart
  /** Main yarn, for patterns that need a given contrast. */
  color?: string
}

/** Expands ids into cells, adding the covered cells of wide stitches. */
const cells = (ids: string[]) =>
  ids.flatMap((id) => [id, ...Array<string>(stitch(id).width - 1).fill(COVERED)])

const times = (n: number, id: string) => Array<string>(n).fill(id)

/** Rows are listed bottom to top, each written left to right as seen on the chart. */
const pattern = (id: string, name: string, group: Pattern['group'], rows: string[][]): Pattern => ({
  id,
  name,
  group,
  chart: { construction: 'flat', rows: rows.map(cells) },
})

const text = (...rows: string[]) => rows.map((r) => r.split(' '))

/** Puts ids at given columns over a background row. */
function overlay(background: string[], placed: Record<number, string>): string[] {
  const out: string[] = []
  for (let c = 0; c < background.length; ) {
    const id = placed[c] ?? background[c]!
    out.push(id)
    c += stitch(id).width
  }
  return out
}

/** Follows each right-side row with a plain wrong-side row. */
const withPlainRows = (rows: string[][]) => rows.flatMap((r) => [r, times(cells(r).length, 'k')])

function reliefDiamonds() {
  return Array.from({ length: 8 }, (_, r) => {
    const offset = Math.min(r, 8 - r)
    return overlay(times(8, 'k'), { [(4 - offset + 8) % 8]: 'p', [(4 + offset) % 8]: 'p' })
  })
}

function laceZigzag() {
  const bg = times(8, 'k')
  return withPlainRows([
    ...[5, 4, 3, 2].map((c) => overlay(bg, { [c]: 'yo', [c + 1]: 'k2tog' })),
    ...[1, 2, 3, 4].map((c) => overlay(bg, { [c]: 'ssk', [c + 1]: 'yo' })),
  ])
}

function laceDiamonds() {
  const bg = times(10, 'k')
  return withPlainRows([
    ...[1, 2, 3].map((o) => overlay(bg, { [4 - o]: 'ssk', [5 - o]: 'yo', [5 + o]: 'yo', [6 + o]: 'k2tog' })),
    ...[3, 2].map((o) => overlay(bg, { [5 - o]: 'yo', [6 - o]: 'k2tog', [4 + o]: 'ssk', [5 + o]: 'yo' })),
    overlay(bg, { 4: 'yo', 5: 's2kp2', 6: 'yo' }),
  ])
}

/** Two 2-stitch strands that part and meet again on a purl ground. */
function aranDiamond() {
  const strands = (left: number) => {
    const row = times(12, 'p')
    for (const c of [left, left + 1, 10 - left, 11 - left]) row[c] = 'k'
    return row
  }
  const rows = [overlay(strands(4), { 4: '2/2 RC' }), strands(4)]
  for (const left of [3, 2, 1]) {
    rows.push(overlay(strands(left), { [left]: '2/1 LPC', [9 - left]: '2/1 RPC' }), strands(left))
  }
  for (const left of [2, 3, 4]) {
    rows.push(overlay(strands(left), { [left - 1]: '2/1 RPC', [10 - left]: '2/1 LPC' }), strands(left))
  }
  return rows
}

/** Cable rows separated by plain rows, with two purl stitches on each side. */
function cablePanel(width: number, rowsPerCross: number, crosses: string[][]) {
  const edge = ['p', 'p']
  const plain = [...edge, ...times(width, 'k'), ...edge]
  return crosses.flatMap((ids) => [
    plain,
    plain,
    [...edge, ...ids, ...edge],
    ...Array.from({ length: rowsPerCross - 3 }, () => plain),
  ])
}

const plainChart = (width: number, height: number, accents: string[]): Chart => ({ ...createChart(width, height), accents })

const jacquard = (id: string, name: string, color: string, chart: Chart): Pattern => ({ id, name, group: 'Jacquard', color, chart })

/** Adds full-width coloured rows. */
const bands = (chart: Chart, rows: Record<number, number>) =>
  Object.entries(rows).reduce(
    (c, [row, color]) => paintColor(c, { row: Number(row), col: 0 }, { row: Number(row), col: c.rows[0]!.length - 1 }, color),
    chart,
  )

const stamp = (chart: Chart, id: string, row: number, col: number, color = 1, mirrored = false) =>
  stampMotif(chart, motifById(id), row, col, color, mirrored)

const tricolorZigzag = (): Chart => ({
  ...plainChart(8, 12, ['#23707a', '#e9dfcd']),
  colors: Array.from({ length: 12 }, (_, r) => Array.from({ length: 8 }, (_, c) => Math.floor((r + Math.abs(c - 4)) / 4) % 3)),
})

const cats = () => {
  const base = bands(plainChart(26, 22, ['#2b282d', '#b8233f']), { 0: 1, 1: 1, 19: 2, 20: 2 })
  return stamp(stamp(base, 'cat-sitting', 2, 1), 'cat-sitting', 2, 14, 1, true)
}

/** Two parallel waves between plain rows. */
const waves = () => {
  const height = [0, 0, 1, 2, 3, 3, 4, 4, 4, 3, 3, 2, 1, 0]
  const line = (r: number, c: number, from: number) => {
    const [a, b] = [height[c]!, height[(c + 1) % height.length]!]
    return r - from >= Math.min(a, b) && r - from <= Math.max(a, b)
  }
  return {
    ...plainChart(height.length, 12, ['#f7f4ef', '#9a86c4']),
    colors: Array.from({ length: 12 }, (_, r) => height.map((_, c) => (line(r, c, 1) ? 1 : line(r, c, 6) ? 2 : 0))),
  }
}

/** Light hearts on a dark band. */
const heartBand = () => {
  const width = 8
  const band = paintColor(plainChart(width, 14, ['#2b282d']), { row: 1, col: 0 }, { row: 12, col: width - 1 }, 1)
  const thin = bands(band, { 2: 0, 11: 0 })
  return stamp(thin, 'heart', 4, 0, 0)
}

const facesAndPaws = () => {
  const base = bands(plainChart(22, 18, ['#2b282d']), { 0: 1, 17: 1 })
  return stamp(stamp(base, 'cat-face', 3, 1), 'paw', 6, 13)
}

export const LIBRARY: Pattern[] = [
  pattern('stockinette', 'Maglia rasata', 'Base e coste', text('k', 'k')),
  pattern('reverse', 'Rasata rovescia', 'Base e coste', text('p', 'p')),
  pattern('garter', 'Legaccio', 'Base e coste', text('k', 'p')),
  pattern('rib-1', 'Coste 1/1', 'Base e coste', text('k p', 'k p')),
  pattern('rib-2', 'Coste 2/2', 'Base e coste', text('k k p p', 'k k p p')),
  pattern('rib-twisted', 'Coste ritorte 1/1', 'Base e coste', text('ktbl p', 'ktbl p')),

  pattern('seed', 'Grana di riso', 'Rilievo', text('k p', 'p k')),
  pattern('double-seed', 'Grana di riso doppia', 'Rilievo', text('k p', 'k p', 'p k', 'p k')),
  pattern('basket', 'Punto cesto', 'Rilievo', [
    ...Array.from({ length: 4 }, () => [...times(4, 'k'), ...times(4, 'p')]),
    ...Array.from({ length: 4 }, () => [...times(4, 'p'), ...times(4, 'k')]),
  ]),
  pattern('relief-diamonds', 'Rombi a rilievo', 'Rilievo', reliefDiamonds()),

  pattern('eyelets', 'Fori semplici', 'Trine', withPlainRows(text('k k yo k2tog', 'yo k2tog k k'))),
  pattern('zigzag', 'Zigzag traforato', 'Trine', laceZigzag()),
  pattern('lace-diamonds', 'Rombi traforati', 'Trine', laceDiamonds()),
  pattern('feather-fan', 'Onde (feather and fan)', 'Trine', [
    times(18, 'k'),
    times(18, 'k'),
    [...times(3, 'k2tog'), ...Array.from({ length: 6 }, () => ['k', 'yo']).flat(), ...times(3, 'k2tog')],
    times(18, 'p'),
  ]),

  pattern('cable-right', 'Treccia 2/2 a destra', 'Trecce', cablePanel(4, 4, [['2/2 RC']])),
  pattern('cable-left', 'Treccia 2/2 a sinistra', 'Trecce', cablePanel(4, 4, [['2/2 LC']])),
  pattern('cable-6-right', 'Treccia 3/3 a destra', 'Trecce', cablePanel(6, 8, [['3/3 RC']])),
  pattern('cable-6-left', 'Treccia 3/3 a sinistra', 'Trecce', cablePanel(6, 8, [['3/3 LC']])),
  pattern('cable-wave', 'Treccia a onda', 'Trecce', cablePanel(4, 4, [['2/2 RC'], ['2/2 LC']])),
  pattern('horseshoe', 'Ferro di cavallo', 'Trecce', cablePanel(8, 4, [['2/2 RC', '2/2 LC']])),
  pattern('honeycomb', "Nido d'ape", 'Trecce', cablePanel(8, 4, [['2/2 RC', '2/2 LC'], ['2/2 LC', '2/2 RC']])),
  pattern('braid', 'Treccia a tre corde', 'Trecce', [
    ['p', 'p', '2/2 RC', 'k', 'k', 'p', 'p'],
    ['p', 'p', ...times(6, 'k'), 'p', 'p'],
    ['p', 'p', 'k', 'k', '2/2 LC', 'p', 'p'],
    ['p', 'p', ...times(6, 'k'), 'p', 'p'],
  ]),
  pattern('aran-diamond', 'Rombo aran', 'Trecce', aranDiamond()),

  jacquard('cats', 'Gattini', '#e9dfcd', cats()),
  jacquard('faces', 'Musetti e zampette', '#d4708f', facesAndPaws()),
  jacquard('hearts', 'Cuori', '#f7f4ef', stamp(stamp(plainChart(16, 16, ['#b8233f']), 'heart', 1, 0), 'heart', 9, 8)),
  jacquard('heart-band', 'Cuori in fila', '#f7f4ef', heartBand()),
  jacquard('waves', 'Onde a due fili', '#23707a', waves()),
  jacquard('nordic-star', 'Stella nordica', '#23707a', stamp(plainChart(16, 16, ['#f7f4ef']), 'star', 0, 0)),
  jacquard('trees', 'Abeti', '#f7f4ef', stamp(bands(plainChart(10, 16, ['#3f6b4c', '#b8233f']), { 0: 2, 1: 2 }), 'tree', 3, 0)),
  jacquard('zigzag-color', 'Zigzag a tre colori', '#d9a02c', tricolorZigzag()),
]
