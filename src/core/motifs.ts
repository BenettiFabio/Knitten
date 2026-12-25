import { chartWidth, COLOR_LIMIT, colorAt, type Chart } from './chart'

export interface Motif {
  id: string
  name: string
  /** Rows from top to bottom; "x" is a coloured stitch. */
  art: string[]
}

const art = (text: string) => text.trim().split(/\s+/)

/** Eight-pointed Nordic star: eight slanted petals around empty axes and diagonals. */
const star = Array.from({ length: 15 }, (_, r) =>
  Array.from({ length: 15 }, (_, c) => {
    const near = Math.min(Math.abs(r - 7), Math.abs(c - 7))
    const far = Math.max(Math.abs(r - 7), Math.abs(c - 7))
    return near >= 1 && near <= 3 && far > near && far <= near + 4 ? 'x' : '.'
  }).join(''),
)

export const MOTIFS: Motif[] = [
  {
    id: 'cat-sitting',
    name: 'Gatto seduto',
    art: art(`
      ..x...x....
      ..xx.xx....
      ..xxxxx....
      ..xxxxx....
      ..xxxxx....
      ...xxx.....
      ..xxxxx....
      ..xxxxxx...
      .xxxxxxx...
      .xxxxxxxx..
      .xxxxxxxx..
      .xxxxxxxx.x
      .xxxxxxxx.x
      .xxxxxxxxxx
      ..xxxxxxxx.`),
  },
  {
    id: 'cat-walking',
    name: 'Gatto a passeggio',
    art: art(`
      .xx........x..x.
      x..........xxxx.
      x..........xxxx.
      xx.........xxxxx
      .xx.......xxxxx.
      ..xxxxxxxxxxxx..
      ..xxxxxxxxxxxx..
      ..xxxxxxxxxxxx..
      ..xxxxxxxxxxx...
      ..xxx.....xxx...
      ..xx.......xx...
      ..xx.......xx...
      ..xxx......xxx..`),
  },
  {
    id: 'cat-stretching',
    name: 'Gatto che si stira',
    art: art(`
      .xx...............
      x.................
      x.................
      xx.xxxx...........
      .xxxxxxxx.........
      ..xxxxxxxx........
      ..xxxxxxxxx..x...x
      ..xxxxxxxxxx.xx.xx
      ..xxxx.xxxxxxxxxxx
      ..xxx...xxxxxxxxxx
      ..xx......xxxxxxxx
      ..xx.......xxxxxx.
      ..xx......xxxxx...
      ..xxx...xxxxxx....`),
  },
  {
    id: 'cat-face',
    name: 'Musetto',
    art: art(`
      x.........x
      xx.......xx
      xxx.....xxx
      xxxxxxxxxxx
      xxxxxxxxxxx
      xx..xxx..xx
      xx..xxx..xx
      xxxxx.xxxxx
      xxxx.x.xxxx
      .xxxxxxxxx.
      ..xxxxxxx..`),
  },
  {
    id: 'paw',
    name: 'Zampetta',
    art: art(`
      ..x.x..
      x.x.x.x
      x.....x
      ..xxx..
      .xxxxx.
      .xxxxx.
      ..x.x..`),
  },
  {
    id: 'fish',
    name: 'Pesciolino',
    art: art(`
      ....xxxx...x
      ..xxxxxxx.xx
      .xx.xxxxxxxx
      xxxxxxxxxxx.
      .xxxxxxxxxxx
      ..xxxxxxx.xx
      ....xxxx...x`),
  },
  {
    id: 'heart',
    name: 'Cuore',
    art: art(`
      .xx.xx.
      xxxxxxx
      xxxxxxx
      .xxxxx.
      ..xxx..
      ...x...`),
  },
  { id: 'star', name: 'Stella nordica', art: star },
  {
    id: 'tree',
    name: 'Abete',
    art: art(`
      ....x....
      ...xxx...
      ..xxxxx..
      ...xxx...
      ..xxxxx..
      .xxxxxxx.
      ..xxxxx..
      .xxxxxxx.
      xxxxxxxxx
      ....x....
      ....x....`),
  },
]

export const motifById = (id: string) => MOTIFS.find((m) => m.id === id) ?? MOTIFS[0]!

export const motifSize = (m: Motif) => ({ width: m.art[0]!.length, height: m.art.length })

/** Colours the motif with its bottom-left corner at the given cell. Parts outside the chart are left out. */
export function stampMotif(chart: Chart, m: Motif, row: number, col: number, color: number, mirrored = false): Chart {
  if (color < 0 || color >= COLOR_LIMIT) return chart
  const { width, height } = motifSize(m)
  const colors = chart.rows.map((_, r) =>
    Array.from({ length: chartWidth(chart) }, (_, c) => {
      const line = m.art[height - 1 - (r - row)]
      const x = mirrored ? width - 1 - (c - col) : c - col
      return line?.[x] === 'x' ? color : colorAt(chart, r, c)
    }),
  )
  return { ...chart, colors }
}
