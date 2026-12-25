import { chartWidth, COLOR_LIMIT, colorAt, yarnWithColor, type Chart } from './chart'

export interface Motif {
  id: string
  name: string
  /** Rows from top to bottom. "x" takes the chosen yarn; "a", "b"… take the motif's own yarns. */
  art: string[]
  /** Hex colours, for motifs that keep their own. */
  yarns?: string[]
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
    id: 'cat-tuxedo',
    name: 'Micio bianco e nero',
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
    id: 'frog-sitting',
    name: 'Ranocchia seduta',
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
