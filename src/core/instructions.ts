import { chartWidth, colorAt, isColorwork, isWrongSide, rowCounts, rowTerms, stitchesInRow, type Chart } from './chart'
import { stitch, type Stitch } from './stitches'

/** Equal stitches worked one after the other. `id` is what the hands do, already turned over on return rows. */
export interface Step {
  id: string
  count: number
  color: number
}

/** Steps to repeat a number of times. Lone steps are groups worked once. */
export interface Group {
  steps: Step[]
  times: number
}

export interface RowInstructions {
  row: number
  wrongSide: boolean
  /** Stitches outside the repeat frame come before and after it, in working order. */
  before: Group[]
  repeat: Group[] | null
  after: Group[]
  /** Stitches on the needle once the row is done. */
  stitches: number
}

/** How to work a stitch from the back so that it looks as charted on the right side. */
const FROM_BEHIND: Record<string, string> = {
  k: 'p',
  p: 'k',
  ktbl: 'ptbl',
  ptbl: 'ktbl',
  slwyb: 'slwyf',
  slwyf: 'slwyb',
  k2tog: 'p2tog',
  p2tog: 'k2tog',
  ssk: 'ssp',
  ssp: 'ssk',
  k3tog: 'p3tog',
  p3tog: 'k3tog',
  sk2p: 'sssp',
  sssp: 'sk2p',
  s2kp2: 's2kp2/ws',
  k1fb: 'k1fb/ws',
  m1r: 'm1r/ws',
  m1l: 'm1l/ws',
  m1p: 'm1p/ws',
  bobble: 'bobble/ws',
  k1w2: 'k1w2/ws',
  k1b: 'k1b/ws',
  bead: 'bead/ws',
  p1fb: 'p1fb/ws',
  kyok: 'kyok/ws',
  // Raised stitches stand out on one side only.
  fpdc: 'bpdc',
  bpdc: 'fpdc',
  scblo: 'scflo',
  scflo: 'scblo',
}

export const workedFromBehind = (id: string) => FROM_BEHIND[id] ?? (stitch(id).cable ? `${id}/ws` : id)

/** Finds the longest run of repeated steps from each point: "k2, p2, k2, p2" becomes one group. */
export function fold(steps: Step[]): Group[] {
  const same = (a: Step, b: Step) => a.id === b.id && a.count === b.count && a.color === b.color
  const groups: Group[] = []
  for (let i = 0; i < steps.length; ) {
    let best = { size: 1, times: 1 }
    for (let size = 2; i + size * 2 <= steps.length; size++) {
      let end = i + size
      while (end < steps.length && same(steps[end]!, steps[end - size]!)) end++
      const times = Math.floor((end - i) / size)
      if (times > 1 && size * times > best.size * best.times) best = { size, times }
    }
    groups.push({ steps: steps.slice(i, i + best.size), times: best.times })
    i += best.size * best.times
  }
  return groups
}

/** `wrongSide` can differ from the chart when an odd number of rows is repeated. */
export function rowInstructions(chart: Chart, row: number, wrongSide = isWrongSide(chart, row)): RowInstructions {
  const cells = chart.rows[row]!
  const read = (from: number, to: number) => {
    const inside = stitchesInRow(cells).filter(({ col, stitch: s }) => col >= from && col < to && s.id !== 'none')
    if (!wrongSide) inside.reverse()
    const steps: Step[] = []
    for (const { col, stitch: s } of inside) {
      const id = wrongSide ? workedFromBehind(s.id) : s.id
      const color = colorAt(chart, row, col)
      const last = steps.at(-1)
      if (last?.id === id && last.color === color) last.count++
      else steps.push({ id, color, count: 1 })
    }
    return fold(steps)
  }

  const width = chartWidth(chart)
  const stitches = rowCounts(cells).produces
  const f = chart.repeat
  const framed = f && f.width < width && row >= f.row && row < f.row + f.height
  // A cable across the edge of the frame cannot be split.
  const whole = framed && [f.col, f.col + f.width].every((c) => c === width || cells[c] !== '<')
  if (!whole) return { row, wrongSide, before: read(0, width), repeat: null, after: [], stitches }
  const [left, right] = [read(0, f.col), read(f.col + f.width, width)]
  return {
    row,
    wrongSide,
    before: wrongSide ? left : right,
    repeat: read(f.col, f.col + f.width),
    after: wrongSide ? right : left,
    stitches,
  }
}

/** [one, several] when Italian has a plural; a single form is followed by "per n volte". */
const WORDS: Record<string, [string, string?]> = {
  k: ['diritto', 'diritti'],
  p: ['rovescio', 'rovesci'],
  ktbl: ['diritto ritorto', 'diritti ritorti'],
  ptbl: ['rovescio ritorto', 'rovesci ritorti'],
  slwyb: ['maglia passata con il filo dietro', 'maglie passate con il filo dietro'],
  slwyf: ['maglia passata con il filo davanti', 'maglie passate con il filo davanti'],
  bobble: ['nocciolina', 'noccioline'],
  'bobble/ws': ['nocciolina', 'noccioline'],
  k1w2: ['diritto allungato', 'diritti allungati'],
  'k1w2/ws': ['rovescio allungato', 'rovesci allungati'],
  k1b: ['diritto nella maglia sotto', 'diritti nella maglia sotto'],
  'k1b/ws': ['rovescio nella maglia sotto', 'rovesci nella maglia sotto'],
  bead: ['maglia con perlina', 'maglie con perlina'],
  'bead/ws': ['maglia con perlina', 'maglie con perlina'],
  yo: ['gettato', 'gettati'],
  sc: ['maglia bassa', 'maglie basse'],
  hdc: ['mezza maglia alta', 'mezze maglie alte'],
  dc: ['maglia alta', 'maglie alte'],
  tr: ['maglia alta doppia', 'maglie alte doppie'],
  sl: ['maglia bassissima', 'maglie bassissime'],
  vst: ['punto V', 'punti V'],
  shell: ['ventaglio', 'ventagli'],
  scblo: ['maglia bassa nel filo dietro', 'maglie basse nel filo dietro'],
  scflo: ['maglia bassa nel filo davanti', 'maglie basse nel filo davanti'],
  fpdc: ['maglia alta in rilievo davanti', 'maglie alte in rilievo davanti'],
  bpdc: ['maglia alta in rilievo dietro', 'maglie alte in rilievo dietro'],
  cbobble: ['nocciolina', 'noccioline'],
  scinc: ['aumento a maglia bassa', 'aumenti a maglia bassa'],
  dcinc: ['aumento a maglia alta', 'aumenti a maglia alta'],
}

/** Name of a stitch that has an Italian plural, to follow a number. */
export const stitchWords = (id: string, count: number) => WORDS[id]![count === 1 ? 0 : 1]!

const PHRASES: Record<string, string> = {
  k2tog: '2 insieme a diritto',
  ssk: 'accavallata semplice',
  s2kp2: 'accavallata doppia centrale',
  k3tog: '3 insieme a diritto',
  sk2p: 'accavallata doppia',
  sc2tog: '2 maglie basse insieme',
  dc2tog: '2 maglie alte insieme',
  p2tog: '2 insieme a rovescio',
  ssp: '2 insieme a rovescio ritorto',
  p3tog: '3 insieme a rovescio',
  sssp: '3 insieme a rovescio ritorto',
  k1fb: 'aumento davanti e dietro',
  p1fb: 'aumento davanti e dietro a rovescio, visto dal diritto',
  kyok: 'aumento doppio (diritto, gettato, diritto)',
  'p1fb/ws': 'aumento davanti e dietro a diritto, sul ferro di ritorno',
  'kyok/ws': 'aumento doppio (rovescio, gettato, rovescio)',
  m1r: 'aumento intercalare destro',
  m1l: 'aumento intercalare sinistro',
  m1p: 'aumento intercalare a rovescio',
  's2kp2/ws': 'accavallata doppia centrale a rovescio',
  'k1fb/ws': 'aumento davanti e dietro a rovescio',
  'm1r/ws': 'aumento intercalare destro, lavorato a rovescio',
  'm1l/ws': 'aumento intercalare sinistro, lavorato a rovescio',
  'm1p/ws': 'aumento intercalare a diritto',
}

/** The chart stitch behind a worked one, which may only exist from the back. */
const charted = (id: string): Stitch => stitch(id.replace('/ws', ''))

const cableName = ({ cable }: Stitch) => `incrocio ${cable!.front}/${cable!.back} a ${cable!.lean === 'right' ? 'destra' : 'sinistra'}${cable!.purlBack ? ' con fondo rovescio' : ''}`

export const stitchPhrase = (id: string): string => (id === 'ch' ? 'catenella' : phrase(id))
const phrase = (id: string) => WORDS[id]?.[0] ?? PHRASES[id] ?? cableName(charted(id)) + (id.endsWith('/ws') ? ' visto dal diritto' : '')

function stepText({ id, count, color }: Step, colored: boolean) {
  const words = WORDS[id]
  const text = id === 'ch' ? (count > 1 ? `${count} catenelle (salta ${count} maglie)` : '1 catenella (salta 1 maglia)') : words ? `${count} ${count > 1 ? words[1] : words[0]}` : count > 1 ? `${stitchPhrase(id)} per ${count} volte` : stitchPhrase(id)
  return colored ? `${text} (filo ${color + 1})` : text
}

export function groupsText(groups: Group[], colored: boolean) {
  return groups
    .map(({ steps, times }) => {
      const text = steps.map((s) => stepText(s, colored)).join(', ')
      return times > 1 ? `*${text}* per ${times} volte` : text
    })
    .join(', ')
}

export function rowText(chart: Chart, r: RowInstructions) {
  const colored = isColorwork(chart)
  const parts = [groupsText(r.before, colored), r.repeat && `[${groupsText(r.repeat, colored)}]`, groupsText(r.after, colored)]
  return parts.filter(Boolean).join(', ') || 'nessuna maglia da lavorare'
}

/** Crochet: chains that bring the hook up to the height of a row. Zero when knitting. */
export const turningChains = (chart: Chart, row: number) => Math.max(0, ...stitchesInRow(chart.rows[row]!).map(({ stitch: s }) => s.crochet?.turn ?? 0))

export const chains = (n: number) => (n === 1 ? '1 catenella' : `${n} catenelle`)

/** How the work begins, for a number of stitches in the first row. */
export function castOnText(chart: Chart, stitches = rowCounts(chart.rows[0]!).consumes) {
  if (!chart.craft) return `Avvia ${some(stitches)}.`
  const turn = turningChains(chart, 0)
  if (chart.construction === 'round') return `Avvia ${chains(stitches)}, chiudi ad anello con 1 maglia bassissima e fai ${chains(turn)} per salire.`
  return `Avvia ${chains(stitches + turn)}: ${stitches} per le maglie e ${turn} per salire. Comincia nella ${turn + 1}ª catenella dall’uncinetto.`
}

export const rowWord = (chart: Chart) => rowTerms(chart).One

const HOW: Record<string, string> = {
  ktbl: 'lavora la maglia a diritto prendendo il filo dietro.',
  ptbl: 'lavora la maglia a rovescio prendendo il filo dietro.',
  slwyb: 'passa la maglia come a rovescio, senza lavorarla, con il filo dietro al lavoro.',
  slwyf: 'passa la maglia come a rovescio, senza lavorarla, con il filo davanti al lavoro.',
  hdc: 'prendi il filo sull’uncinetto, entra nella maglia, estrai il filo (3 anelli) e chiudi tutti gli anelli insieme.',
  dc: 'prendi il filo sull’uncinetto, entra nella maglia, estrai il filo (3 anelli), poi chiudi gli anelli a due a due.',
  tr: 'prendi il filo 2 volte sull’uncinetto, entra nella maglia, estrai il filo (4 anelli), poi chiudi gli anelli a due a due.',
  sl: 'entra nella maglia, prendi il filo e tiralo attraverso tutto.',
  ch: 'fai le catenelle e salta altrettante maglie. Nella riga dopo, sopra una catenella, lavora nello spazio vuoto.',
  vst: 'salta 1 maglia, lavora 1 maglia alta, 1 catenella e 1 maglia alta nella maglia dopo, salta 1 maglia.',
  shell: 'salta 2 maglie, lavora 5 maglie alte tutte nella maglia dopo, salta 2 maglie.',
  scblo: 'maglia bassa prendendo solo il filo della maglia più lontano da te.',
  scflo: 'maglia bassa prendendo solo il filo della maglia più vicino a te.',
  fpdc: 'maglia alta, ma l’uncinetto passa intorno al gambo della maglia sotto: entra da davanti ed esce davanti.',
  bpdc: 'maglia alta, ma l’uncinetto passa intorno al gambo della maglia sotto: entra da dietro ed esce dietro.',
  cbobble: '5 maglie alte nella stessa maglia, ognuna senza l’ultimo passaggio; poi chiudi tutti gli anelli insieme. Sporge dal lato opposto a chi lavora: se serve, spingila sul diritto.',
  scinc: '2 maglie basse nella stessa maglia.',
  dcinc: '2 maglie alte nella stessa maglia.',
  sc2tog: 'entra in 2 maglie una dopo l’altra estraendo ogni volta il filo (3 anelli), poi chiudi tutto insieme.',
  dc2tog: '2 maglie alte in 2 maglie diverse, ognuna senza l’ultimo passaggio; poi chiudi tutti gli anelli insieme.',
  yo: 'porta il filo sopra il ferro destro prima della maglia seguente. Crea una maglia e un foro.',
  k2tog: 'lavora 2 maglie insieme a diritto.',
  ssk: 'passa 1 maglia a diritto, lavora 1 diritto e accavalla la maglia passata.',
  s2kp2: 'passa 2 maglie insieme a diritto, lavora 1 diritto e accavalla le 2 maglie passate.',
  k3tog: 'lavora 3 maglie insieme a diritto.',
  sk2p: 'passa 1 maglia a diritto, lavora 2 maglie insieme a diritto e accavalla la maglia passata.',
  p2tog: 'lavora 2 maglie insieme a rovescio.',
  ssp: 'passa 2 maglie una alla volta a diritto, riportale sul ferro sinistro e lavorale insieme a rovescio prendendo il filo dietro.',
  p3tog: 'lavora 3 maglie insieme a rovescio.',
  sssp: 'passa 3 maglie una alla volta a diritto, riportale sul ferro sinistro e lavorale insieme a rovescio prendendo il filo dietro.',
  k1fb: 'lavora la maglia a diritto e, senza sfilarla, lavorala ancora a diritto prendendo il filo dietro. Da 1 maglia ne escono 2.',
  m1r: 'solleva con il ferro sinistro, da dietro in avanti, il filo tra due maglie e lavoralo a diritto prendendo il filo davanti.',
  m1l: 'solleva con il ferro sinistro, da davanti a dietro, il filo tra due maglie e lavoralo a diritto prendendo il filo dietro.',
  m1p: 'solleva con il ferro sinistro il filo tra due maglie e lavoralo a rovescio, ritorto per non lasciare un foro.',
  k1w2: 'lavora a diritto avvolgendo il filo 2 volte sul ferro destro. Nel ferro dopo lavora un solo avvolgimento e lascia cadere l’altro: la maglia si allunga.',
  'k1w2/ws': 'lavora a rovescio avvolgendo il filo 2 volte sul ferro destro. Nel ferro dopo lavora un solo avvolgimento e lascia cadere l’altro: la maglia si allunga.',
  k1b: 'infila il ferro destro nella maglia che sta sotto la prima del ferro sinistro, lavorala a diritto e lascia cadere quella sopra. Non farlo nel primo ferro.',
  'k1b/ws': 'infila il ferro destro, a rovescio, nella maglia che sta sotto la prima del ferro sinistro, lavorala e lascia cadere quella sopra.',
  bead: 'con un uncinetto sottile infila la perlina sulla maglia, rimettila sul ferro sinistro e lavorala a diritto.',
  'bead/ws': 'con un uncinetto sottile infila la perlina sulla maglia, rimettila sul ferro sinistro e lavorala a rovescio, spingendo la perlina verso il diritto del lavoro.',
  p1fb: 'lavora la maglia a rovescio e, senza sfilarla, lavorala ancora a rovescio prendendo il filo dietro. Da 1 maglia ne escono 2.',
  'p1fb/ws': 'lavora la maglia a diritto e, senza sfilarla, lavorala ancora a diritto prendendo il filo dietro. Da 1 maglia ne escono 2.',
  kyok: 'nella stessa maglia lavora 1 diritto, 1 gettato e 1 diritto, poi sfilala. Da 1 maglia ne escono 3.',
  'kyok/ws': 'nella stessa maglia lavora 1 rovescio, 1 gettato e 1 rovescio, poi sfilala. Da 1 maglia ne escono 3.',
  bobble: 'un modo comune: nella stessa maglia lavora 1 diritto, 1 gettato, 1 diritto, 1 gettato, 1 diritto; gira, 5 rovesci; gira, accavalla le altre 4 maglie sulla prima e lavorala a diritto.',
  'bobble/ws': 'come sul diritto del lavoro, poi spingila in modo che sporga dal lato diritto.',
  's2kp2/ws': 'passa 2 maglie una alla volta a diritto, riportale sul ferro sinistro, passale insieme prendendo il filo dietro, lavora 1 rovescio e accavalla le 2 maglie passate.',
  'k1fb/ws': 'lavora la maglia a rovescio e, senza sfilarla, lavorala ancora a rovescio prendendo il filo dietro.',
  'm1r/ws': "come l'aumento intercalare destro, ma lavorando a rovescio il filo sollevato.",
  'm1l/ws': "come l'aumento intercalare sinistro, ma lavorando a rovescio il filo sollevato.",
  'm1p/ws': 'solleva con il ferro sinistro il filo tra due maglie e lavoralo a diritto, ritorto per non lasciare un foro.',
}

const some = (n: number) => (n === 1 ? '1 maglia' : `${n} maglie`)

function howTo(id: string): string {
  const { cable } = charted(id)
  if (!cable) return HOW[id]!
  if (id.endsWith('/ws')) return 'di solito gli incroci si fanno sui ferri di andata: valuta se spostarlo di un ferro.'
  const { front, back, lean, purlBack } = cable
  const behind = `${back} ${purlBack ? (back > 1 ? 'rovesci' : 'rovescio') : back > 1 ? 'diritti' : 'diritto'}`
  const ahead = `${front} ${front > 1 ? 'diritti' : 'diritto'}`
  return lean === 'right'
    ? `metti ${some(back)} in sospeso dietro al lavoro, lavora ${ahead}, poi ${behind} dal ferro ausiliario.`
    : `metti ${some(front)} in sospeso davanti al lavoro, lavora ${behind}, poi ${ahead} dal ferro ausiliario.`
}

export interface Written {
  castOn: number
  /** The sentence that starts the work. */
  start: string
  rows: { row: number; label: string; text: string }[]
  /** Only stitches that need an explanation, in order of appearance. */
  glossary: { name: string; how: string }[]
}

/** The whole pattern in words. Rows already described are referred to by number. */
export function writeInstructions(chart: Chart): Written {
  const { One: word, the } = rowTerms(chart)
  const seen = new Map<string, number>()
  const used = new Set<string>()
  let before = rowCounts(chart.rows[0]!).consumes
  const castOn = before
  const rows = chart.rows.map((_, row) => {
    const r = rowInstructions(chart, row)
    for (const g of [...r.before, ...(r.repeat ?? []), ...r.after]) for (const s of g.steps) used.add(s.id)
    const full = rowText(chart, r)
    // The chains before row 1 are part of the start.
    const turn = row ? turningChains(chart, row) : 0
    const climb = turn ? `${chains(turn)}, ` : ''
    const key = `${r.wrongSide} ${turn} ${full}`
    const first = seen.get(key)
    if (first === undefined) seen.set(key, row)
    const long = full.includes(',')
    const count = r.stitches === before ? '' : ` (${some(r.stitches)})`
    before = r.stitches
    const side = chart.construction === 'round' ? '' : r.wrongSide ? ' (rovescio del lavoro)' : ' (diritto del lavoro)'
    return {
      row,
      // Sides alternate: saying it on the first two rows is enough.
      label: `${word} ${row + 1}${row < 2 ? side : ''}`,
      text: (first !== undefined && long ? `come ${the} ${first + 1}` : climb + full) + count + '.',
    }
  })
  const glossary = [...used].filter((id) => id !== 'k' && id !== 'p' && id !== 'sc').map((id) => ({ name: stitchPhrase(id), how: howTo(id) }))
  return { castOn, start: castOnText(chart), rows, glossary }
}
