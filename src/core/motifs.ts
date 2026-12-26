import { chartWidth, COLOR_LIMIT, colorAt, yarnWithColor, type Chart } from './chart'

export type MotifGroup = 'cats' | 'animals' | 'nature' | 'other'

export interface Motif {
  id: string
  name: string
  /** Rows from top to bottom. "x" takes the chosen yarn; "a", "b"… take the motif's own yarns. */
  art: string[]
  /** Hex colours, for motifs that keep their own. */
  yarns?: string[]
  /** Only for the ones that come with the app. */
  group?: MotifGroup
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

/** Six-armed crystals do not fit a square grid: eight arms, with a fork at the end of the straight ones. */
const snowflake = Array.from({ length: 13 }, (_, r) =>
  Array.from({ length: 13 }, (_, c) => {
    const near = Math.min(Math.abs(r - 6), Math.abs(c - 6))
    const far = Math.max(Math.abs(r - 6), Math.abs(c - 6))
    return near === 0 || (near === far && far <= 4) || (near <= 2 && far === near + 4) ? 'x' : '.'
  }).join(''),
)

export const MOTIFS: Motif[] = [
  {
    id: 'cat-sitting',
    name: 'Gatto seduto',
    group: 'cats',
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
    id: 'cat-tuxedo',
    name: 'Micio bianco e nero',
    group: 'cats',
    yarns: ['#2b282d', '#f7f4ef', '#a9bd6f', '#e08a96'],
    art: art(`
      .a.................aa..
      .aa...............aaaa.
      .aaa.............aaa.a.
      .aaaa...........aaaaaa.
      .aaaaa.........aaaaaa..
      .aaaaaaaaaaaaaaaaaaaaa.
      .aaaaaaaaaaaaaaaaaaaaa.
      aaaaaaaaaaabaaaaaaaaaaa
      aaaaaaaaaaabaaaaaaaaaaa
      aaaaaaaaaabbbaaaaaaaaaa
      aaaacccaaabbbaaacccaaaa
      aaaccaccaabbbaaccaccaaa
      aaaccaccaabbbaaccaccaaa
      aaaccaccaabbbaaccaccaaa
      aaaacccaabbbbbaacccaaaa
      aaaaaaaaabbbbbaaaaaaaaa
      aaaaaaabbbbbbbbbaaaaaaa
      .aaaabbbbbbbbbbbbbaaaa.
      .aaabbbbbbdddbbbbbbaaa.
      .aaabbbbbbbdbbbbbbbaaa.
      ..aabbbbbbbabbbbbbbaa..
      ..aabbbbbabbbabbbbbaa..
      ...abbbbbbaaabbbbbba...
      ....bbbbbbbbbbbbbbb....
      ......bbbbbbbbbbb......`),
  },
  {
    id: 'cat-black',
    name: 'Micio nero',
    group: 'cats',
    yarns: ['#2b282d', '#f7f4ef', '#b9cc7a'],
    art: art(`
      ...............a....
      ........a.....aa....
      ........aa...aaa....
      ........aaaaaaaa....
      ........aaaaaaaaa...
      ........aaaaaaaaa...
      ........aaaaaacca...
      ........accaaacca...
      ........accaaaaaa...
      ........aaaaaaaa....
      .........aaaaaaa....
      .......aaaaaaaa.....
      .....aaaaaaaabba....
      ....aaaaaaaaabba....
      ...aaaaaaaaaabaa....
      ..aaaaaaaaaaaaaa....
      ..aaaaaaaaaaaaa.....
      .aaaaaaaaaaaaaa.....
      .aaaaaaaaaaaaaa.....
      .aaaaaaaaaaaab......
      .aaaaaaaaaaabba.....
      .aaaaaaaaaaabaa.....
      .aaaaaaaaaaaaa......
      .aaaaaaaaaaaaa......
      .aaaaaaaaaaaaa......
      ..aaaaaaaaaaaaa.....
      .a.aaaaaaaaa.aaa....
      aaa.aaaaaaaa.aaaa...
      aaaa......aaaaaa....
      .aaaaaaaaaaaaaa.....
      ..aaaaaaaaaaaa......
      ....aaaaaaaa........`),
  },
  {
    id: 'cat-walking',
    name: 'Gatto a passeggio',
    group: 'cats',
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
    group: 'cats',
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
    group: 'cats',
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
    group: 'cats',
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
    id: 'frog-sitting',
    name: 'Ranocchia seduta',
    group: 'animals',
    art: art(`
      ...xx...xx...
      ..xxxx.xxxx..
      ..x.xxxxx.x..
      ..xxxxxxxxx..
      ..xxxxxxxxx..
      ..x.......x..
      ..xxxxxxxxx..
      ...xxxxxxx...
      .xxxxxxxxxxx.
      xxx.xxxxx.xxx
      xxxx.xxx.xxxx
      xxxx.xxx.xxxx
      .xxx.xxx.xxx.
      xxxx.x.x.xxxx`),
  },
  {
    id: 'frog-face',
    name: 'Musetto di rana',
    group: 'animals',
    art: art(`
      ..xxx.....xxx..
      .xxxxx...xxxxx.
      .xx.xxxxxxx.xx.
      .xx.xxxxxxx.xx.
      .xxxxxxxxxxxxx.
      xxxxxxxxxxxxxxx
      xxxxxxxxxxxxxxx
      xx.xxxxxxxxx.xx
      xxx.........xxx
      .xxxxxxxxxxxxx.
      ...xxxxxxxxx...`),
  },
  {
    id: 'frog-above',
    name: "Ranocchia vista dall'alto",
    group: 'animals',
    yarns: ['#5fa05a', '#1f4a30'],
    art: art(`
      .b.b...aaa...b.b.
      ..bb..aaaaa..bb..
      .bbb.abaaaba.bbb.
      ...bbaaaaaaabb...
      ....bbaaaaabb....
      .....abaaaba.....
      ....aabaaabaa....
      ....aaababaaa....
      .b.b.aabbbaa.b.b.
      ..bb.aaabaaa.bb..
      .bbbbbaaaaabbbbb.
      ...bbbbaaabbbb...
      ....bbb.a.bbb....`),
  },
  {
    id: 'frog-jumping',
    name: 'Ranocchia che salta',
    group: 'animals',
    art: art(`
      ..........xxx...
      .........xx.xx..
      .......xxxxxxxx.
      .....xxxxxxxxxxx
      ....xxxxxxxxx...
      ...xxxxxxxxxxxx.
      ..xxxxxxxxxx....
      ..xxxxxxxx.xx...
      .xxxx.xxx...xx..
      .xxx...xx....xx.
      xxx.....xx......
      xx.......xx.....
      .xx.............
      ..xxx...........`),
  },
  {
    id: 'mouse',
    name: 'Topolino',
    group: 'animals',
    art: art(`
      ...........xx....
      ..........xxxx...
      ......xxx.xxxx...
      x...xxxxxxxxxxx..
      x..xxxxxxxxxx.xx.
      x..xxxxxxxxxxxxxx
      xx.xxxxxxxxxxxx..
      .xxxxxxxxxxxxx...
      ...xx.....xx.....`),
  },
  {
    id: 'mouse-face',
    name: 'Musetto di topo',
    group: 'animals',
    art: art(`
      .xxx.....xxx.
      xxxxx...xxxxx
      xxxxxxxxxxxxx
      xxxxxxxxxxxxx
      .xxxxxxxxxxx.
      ..xx.xxx.xx..
      ..xx.xxx.xx..
      ..xxxxxxxxx..
      ...xxx.xxx...
      ....xxxxx....`),
  },
  {
    id: 'snail',
    name: 'Lumaca',
    group: 'animals',
    art: art(`
      ............x..x
      ...xxxxxx...x..x
      ..xx....xx..xxxx
      .xx.xxxx.xx.x.xx
      .xx.x..x.xx.xxxx
      .xx.x.xx.xx.xxx.
      .xx.xx..xxx.xxx.
      ..xx.xxxxx.xxxx.
      ...xx.....xxxxx.
      .xxxxxxxxxxxxx..
      xxxxxxxxxxxxx...`),
  },
  {
    id: 'fish',
    name: 'Pesciolino',
    group: 'animals',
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
    id: 'bunny',
    name: 'Coniglietto',
    group: 'animals',
    art: art(`
      ..xx...xx..
      ..xx...xx..
      ..xx...xx..
      ..xx...xx..
      ..xxx.xxx..
      ..xxxxxxx..
      .xxxxxxxxx.
      .xx.xxx.xx.
      .xxxxxxxxx.
      .xxxx.xxxx.
      ..xxxxxxx..
      ...xxxxx...
      ..xxxxxxx..
      .xxxxxxxxx.
      .xxxxxxxxx.
      .xxxxxxxxx.
      .xxx...xxx.`),
  },
  {
    id: 'dog',
    name: 'Cagnolino',
    group: 'animals',
    art: art(`
      ..........xxxx..
      .........x.xxxx.
      x.......xx.x.xxx
      xx......xx.xxxxx
      .x......xx.xxx..
      .xx......xxxx...
      .xxxxxxxxxxxx...
      ..xxxxxxxxxxx...
      ..xxxxxxxxxxx...
      ..xxxxxxxxxx....
      ..xxx....xxx....
      ..xx......xx....
      ..xx......xx....
      ..xxx.....xxx...`),
  },
  {
    id: 'sheep',
    name: 'Pecorella',
    group: 'animals',
    art: art(`
      ...xx.xx.xx.....
      ..xxxxxxxxxxx...
      .xxxxxxxxxxxx...
      xxxxxxxxxxx..xx.
      xxxxxxxxxx.xxxxx
      xxxxxxxxxx.xx.xx
      xxxxxxxxxx.xxxxx
      xxxxxxxxxxx.xxx.
      .xxxxxxxxxxx....
      ..xxxxxxxxx.....
      ...xx...xx......
      ...xx...xx......`),
  },
  {
    id: 'hedgehog',
    name: 'Riccio',
    group: 'animals',
    art: art(`
      ...x.x.x.x......
      ..xxxxxxxxx.....
      .xxx.xxx.xxx....
      xxxxxxxxxxxxx...
      xx.xxx.xxx.xxx..
      xxxxxxxxxxx...x.
      xxx.xxx.xx..x..x
      .xxxxxxxxx....xx
      ..xxxxxxxxxxxxx.
      ...xx.....xx....`),
  },
  {
    id: 'owl',
    name: 'Gufetto',
    group: 'animals',
    art: art(`
      x.........x
      xxx.....xxx
      xxxxxxxxxxx
      x...xxx...x
      x.x.xxx.x.x
      x...x.x...x
      xxxxx.xxxxx
      xxxxxxxxxxx
      xx.x.x.x.xx
      xxx.x.x.xxx
      xx.x.x.x.xx
      .xxx.x.xxx.
      ..xxxxxxx..
      ...x...x...
      ..xx...xx..`),
  },
  {
    id: 'duck',
    name: 'Paperella',
    group: 'animals',
    art: art(`
      .........xxx...
      ........xxxxx..
      ........xx.xxxx
      ........xxxxx..
      .........xxx...
      x.......xxxx...
      xxx...xxxxxxx..
      xxxxxxxxxxxxx..
      .xxxxx...xxxx..
      .xxxxxx.xxxxx..
      ..xxxxxxxxxx...
      ....xxxxxxx....`),
  },
  {
    id: 'bird',
    name: 'Uccellino',
    group: 'animals',
    art: art(`
      .....xxx...
      ....xxxxx..
      ....xx.xxxx
      x...xxxxx..
      xxxxxxxxx..
      .xxxxxxxx..
      ..xxxxxxx..
      ...xxxxx...
      .....x.x...
      ....xx.xx..`),
  },
  {
    id: 'butterfly',
    name: 'Farfalla',
    group: 'animals',
    art: art(`
      ...x.....x...
      xxx.x...x.xxx
      xxxx.x.x.xxxx
      xx.xx.x.xx.xx
      xxxxxxxxxxxxx
      .xxxxxxxxxxx.
      ..xxxxxxxxx..
      .xxxxxxxxxxx.
      .xx.xxxxx.xx.
      .xxxxx.xxxxx.
      ..xxx...xxx..`),
  },
  {
    id: 'reindeer',
    name: 'Renna',
    group: 'animals',
    art: art(`
      .........x.x.x.
      .........x.x.x.
      .........xxxxx.
      ...........x...
      ..........xxxx.
      ..........xxxxx
      ..........xxx..
      x.........xxx..
      xxxxxxxxxxxxx..
      .xxxxxxxxxxxx..
      .xxxxxxxxxxx...
      .xxxxxxxxxx....
      .xx.....xxx....
      .x.x....x.x....
      .x.x....x.x....
      .x.x....x.x....
      .x.x....x.x....`),
  },
  {
    id: 'heart',
    name: 'Cuore',
    group: 'other',
    art: art(`
      .xx.xx.
      xxxxxxx
      xxxxxxx
      .xxxxx.
      ..xxx..
      ...x...`),
  },
  { id: 'star', name: 'Stella nordica', group: 'other', art: star },
  {
    id: 'house',
    name: 'Casetta',
    group: 'other',
    art: art(`
      .........xx..
      ......x..xx..
      .....xxx.xx..
      ....xxxxxxx..
      ...xxxxxxxx..
      ..xxxxxxxxx..
      .xxxxxxxxxxx.
      xxxxxxxxxxxxx
      .xxxxxxxxxxx.
      .xx..xxx..xx.
      .xx..xxx..xx.
      .xxxxxxxxxxx.
      .xxxx...xxxx.
      .xxxx...xxxx.
      .xxxx...xxxx.`),
  },
  {
    id: 'anchor',
    name: 'Ancora',
    group: 'other',
    art: art(`
      ....xxx....
      ....x.x....
      ....xxx....
      .....x.....
      ..xxxxxxx..
      .....x.....
      .....x.....
      x....x....x
      xx...x...xx
      xxx..x..xxx
      .xx..x..xx.
      ..xxxxxxx..
      ....xxx....`),
  },
  {
    id: 'tree',
    name: 'Abete',
    group: 'nature',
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
  {
    id: 'flower',
    name: 'Fiore',
    group: 'nature',
    art: art(`
      ..xx.xx..
      .xxx.xxx.
      xxxx.xxxx
      xxx.x.xxx
      ...xxx...
      xxx.x.xxx
      xxxx.xxxx
      .xxx.xxx.
      ..xx.xx..`),
  },
  {
    id: 'tulip',
    name: 'Tulipano',
    group: 'nature',
    art: art(`
      .x..x..x.
      .xx.x.xx.
      .xxxxxxx.
      .xxxxxxx.
      ..xxxxx..
      ...xxx...
      ....x....
      xx..x..xx
      .xx.x.xx.
      ..xxxxx..
      ...xxx...
      ....x....`),
  },
  {
    id: 'leaf',
    name: 'Foglia',
    group: 'nature',
    art: art(`
      .....x.....
      ....xxx....
      ...xx.xx...
      ..xxx.xxx..
      ..x.x.x.x..
      .xxx...xxx.
      .xxxx.xxxx.
      .x.xx.xx.x.
      .xx.x.x.xx.
      .xxx...xxx.
      ..xxx.xxx..
      ...xx.xx...
      .....x.....
      .....x.....`),
  },
  {
    id: 'mushroom',
    name: 'Funghetto',
    group: 'nature',
    art: art(`
      ....xxxxx....
      ..xxxxxxxxx..
      .xxx..xxxxxx.
      .xxx..xxx..x.
      xxxxxxxxx..xx
      xx.xxxxxxxxxx
      xxxxxx..xxxxx
      xxxxxx..xxxxx
      .............
      ....xxxxx....
      ....xxxxx....
      ....xxxxx....
      ...xxxxxxx...`),
  },
  {
    id: 'moon',
    name: 'Luna',
    group: 'nature',
    art: art(`
      ...xxxx..
      ..xxx....
      .xxx.....
      .xx......
      xxx......
      xxx......
      xxx......
      .xx.....x
      .xxx...xx
      ..xxxxxx.
      ...xxxx..`),
  },
  {
    id: 'little-star',
    name: 'Stellina',
    group: 'nature',
    art: art(`
      .....x.....
      .....x.....
      ....xxx....
      ....xxx....
      xxxxxxxxxxx
      .xxxxxxxxx.
      ..xxxxxxx..
      ..xxxxxxx..
      .xxxx.xxxx.
      .xxx...xxx.
      .x.......x.`),
  },
  { id: 'snowflake', name: 'Fiocco di neve', group: 'nature', art: snowflake },
]

export const motifById = (id: string) => MOTIFS.find((m) => m.id === id) ?? MOTIFS[0]!

/** Letter of a motif's own yarn, by index. */
export const yarnLetter = (index: number) => String.fromCharCode(97 + index)

export const motifSize = (m: Motif) => ({ width: m.art[0]!.length, height: m.art.length })

/** Colours the motif with its bottom-left corner at the given cell. Parts outside the chart are left out. */
export function stampMotif(chart: Chart, m: Motif, row: number, col: number, color: number, mirrored = false): Chart {
  if (color < 0 || color >= COLOR_LIMIT) return chart
  const { width, height } = motifSize(m)
  const inks = new Map([['x', color]])
  let next = chart
  m.yarns?.forEach((hex, i) => {
    const found = yarnWithColor(next, hex)
    next = found.chart
    inks.set(yarnLetter(i), found.color)
  })
  const colors = chart.rows.map((_, r) =>
    Array.from({ length: chartWidth(chart) }, (_, c) => {
      const line = m.art[height - 1 - (r - row)]
      const x = mirrored ? width - 1 - (c - col) : c - col
      return inks.get(line?.[x] ?? '.') ?? colorAt(chart, r, c)
    }),
  )
  return { ...next, colors }
}
