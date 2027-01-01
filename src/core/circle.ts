import type { Gauge } from './gauge'
import { chains, fold, stitchWords } from './instructions'
import { CROCHET_STITCHES, stitch, STITCHES, type Craft } from './stitches'

/**
 * Flat circles. A round of height h adds 2πh to the edge, so with stitches w wide it needs 2π·h/w more of them:
 * the "rate" of a stitch. Stitches are taken as equally wide, so a round counts the rates of all rounds so far.
 */
export interface CircleStitch {
  id: string
  name: string
  /** Stitches added per round. Knitted circles add twice as many, every second round. */
  rate: number
  /** Sources disagree, or the number comes from a similar stitch. */
  estimate?: boolean
  /** Chart stitches this covers. */
  covers: string[]
}

const crochet = (id: string, rate: number, estimate = false): CircleStitch => ({ id, name: stitch(id).name, rate, estimate, covers: [id] })

/** Conventional numbers, see docs/CROCHET.md and docs/KNITTING.md. Not derived from the heights used for drawing. */
export const CIRCLE_STITCHES: Record<Craft, CircleStitch[]> = {
  crochet: [
    crochet('sc', 6),
    crochet('hdc', 8),
    crochet('dc', 12),
    crochet('tr', 16, true),
    crochet('scblo', 6),
    crochet('scflo', 6),
    crochet('fpdc', 12, true),
    crochet('bpdc', 12, true),
    crochet('cbobble', 6, true),
  ],
  knit: [
    { id: 'stockinette', name: 'Maglia rasata', rate: 4, covers: ['k'] },
    { id: 'reverse', name: 'Rasata rovescia', rate: 4, covers: ['p'] },
    { id: 'twisted', name: 'Maglia rasata ritorta', rate: 4, covers: ['ktbl'] },
    { id: 'garter', name: 'Legaccio', rate: 3, estimate: true, covers: [] },
  ],
}

/** Any other stitch, measured on a swatch. */
export const OWN = 'own'
export const OWN_NAME = 'Altro punto, dal mio campione'

/** Chart stitches that do not make a round of their own, and why. */
export const NOT_A_ROUND: Record<Craft, { ids: string[]; label?: string; why: string }[]> = {
  crochet: [
    { ids: ['sl'], why: 'serve a chiudere il giro o a rifinire il bordo. Non allarga il cerchio.' },
    { ids: ['ch'], why: 'è uno spazio al posto di una maglia. Conta come le maglie accanto.' },
    { ids: ['vst', 'shell'], why: 'sono fatti di maglie alte. Contano come quelle, 12 a giro.' },
    { ids: ['scinc', 'dcinc'], why: 'sono gli aumenti: si usano dentro il giro per allargarlo.' },
    { ids: ['sc2tog', 'dc2tog'], why: 'tolgono maglie. In un cerchio piatto non servono.' },
    { ids: ['none'], why: 'è solo una cella vuota dello schema.' },
  ],
  knit: [
    { ids: ['ptbl'], why: 'è la maglia rasata ritorta vista da dietro. Conta uguale, 8 ogni 2 giri.' },
    { ids: ['bobble', 'bead'], why: 'si lavorano in mezzo ad altre maglie. Contano come quelle accanto.' },
    { ids: ['slwyb', 'slwyf', 'k1b'], why: 'accorciano il lavoro. Usa il tuo campione.' },
    { ids: ['k1w2'], why: 'allunga il lavoro. Usa il tuo campione.' },
    { ids: ['k1fb', 'p1fb', 'kyok', 'm1r', 'm1l', 'm1p'], label: 'Aumenti', why: 'si usano dentro il giro per allargarlo.' },
    {
      ids: ['yo', 'k2tog', 'ssk', 's2kp2', 'k3tog', 'sk2p', 'p2tog', 'ssp', 'p3tog', 'sssp'],
      label: 'Gettati, diminuzioni e trine',
      why: 'cambiano la larghezza del lavoro. Usa il tuo campione.',
    },
    { ids: STITCHES.filter((s) => s.cable).map((s) => s.id), label: 'Trecce', why: 'stringono il lavoro. Usa il tuo campione.' },
    { ids: ['none'], why: 'è solo una cella vuota dello schema.' },
  ],
}

const ALL: Record<Craft, typeof STITCHES> = { knit: STITCHES, crochet: CROCHET_STITCHES }
/** Names of the chart stitches in a line of NOT_A_ROUND. */
export const namesOf = (craft: Craft, { ids, label }: { ids: string[]; label?: string }) =>
  label ?? ids.map((id) => ALL[craft].find((s) => s.id === id)!.name).join(', ')

export interface CircleGroup {
  /** From CIRCLE_STITCHES, or OWN. */
  stitch: string
  rounds: number
}

export const GROUP_LIMIT = 8
export const ROUND_LIMIT = 60

/** Fewer or more increases than this come from a mistake in counting, not from a stitch. */
const OWN_RANGE = [3, 24] as const

/** Stitches per round from a swatch, or null when its numbers make no circle. */
export function ownRate(craft: Craft, { stitches, rows }: Gauge): number | null {
  // Knitting increases every second round: that is the number that has to be whole.
  const every = craft === 'knit' ? 2 : 1
  const added = Math.round((every * 2 * Math.PI * stitches) / rows)
  return added >= OWN_RANGE[0] && added <= OWN_RANGE[1] ? added / every : null
}

export const rateOf = (craft: Craft, id: string, gauge: Gauge) => (id === OWN ? ownRate(craft, gauge) : (CIRCLE_STITCHES[craft].find((s) => s.id === id)?.rate ?? null))

/** `count` stitches of the round below, each receiving `into` stitches. */
export interface Part {
  into: number
  count: number
}

export interface PartGroup {
  parts: Part[]
  times: number
}

export interface Round {
  /** From 1. */
  number: number
  /** Index of its group. */
  group: number
  stitch: string
  rate: number
  /** Stitches of the round below; 0 when worked into the magic ring. */
  base: number
  total: number
  parts: PartGroup[]
}

export interface Circle {
  craft: Craft
  /** Stitches to cast on; 0 in crochet, which starts from a magic ring. */
  castOn: number
  rounds: Round[]
  /** Stitches the edge needs to lie flat. Knitting reaches it only on increase rounds. */
  edge: number
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** Works `total` stitches into `base`, increases evenly apart. `stagger` moves them, so that they do not pile up into corners. */
export function distribute(base: number, total: number, stagger = false): PartGroup[] {
  const low = Math.floor(total / base)
  const extra = total - low * base
  if (!extra) return [{ parts: [{ into: low, count: base }], times: 1 }]
  const times = gcd(extra, base)
  const more = extra / times
  const plain = (base - extra) / times
  const parts: Part[] = []
  const add = (into: number, count: number) => {
    const last = parts.at(-1)
    if (last?.into === into) last.count += count
    else if (count) parts.push({ into, count })
  }
  const longest = Math.ceil(plain / more)
  const moved = stagger ? longest - Math.floor(longest / 2) : 0
  for (let i = 0; i < more; i++) {
    const run = Math.ceil(((i + 1) * plain) / more) - Math.ceil((i * plain) / more)
    add(low, i ? run : run - moved)
    add(low + 1, 1)
  }
  add(low, moved)
  if (times > 1) return [{ parts, times }]
  // No exact repeat: shorten what can be.
  return fold(parts.map((p) => ({ id: `${p.into}`, count: p.count, color: 0 }))).map((g) => ({
    parts: g.steps.map((s) => ({ into: Number(s.id), count: s.count })),
    times: g.times,
  }))
}

/** Null when a group follows a swatch that makes no circle. */
export function planCircle(craft: Craft, groups: CircleGroup[], gauge: Gauge): Circle | null {
  const rates = groups.map((g) => rateOf(craft, g.stitch, gauge))
  if (rates.some((r) => r === null)) return null
  const knit = craft === 'knit'
  const castOn = knit ? rates[0]! * 2 : 0
  const rounds: Round[] = []
  let total = castOn
  let needed = 0
  let increases = 0
  let edge = 0
  groups.forEach(({ stitch: id, rounds: many }, group) => {
    const rate = rates[group]!
    for (let i = 0; i < many; i++) {
      const number = rounds.length + 1
      const base = total
      edge += rate
      needed += rate
      // An increase makes 2 stitches out of 1: what does not fit waits for the next increase round.
      const added = !knit ? rate : number % 2 ? 0 : Math.min(Math.floor(needed), base)
      needed -= added
      total += added
      if (base && added) increases++
      // The very first increase round has no plain stitches: staggering starts from the third.
      const parts = base ? distribute(base, total, increases % 2 === 1) : [{ parts: [{ into: 1, count: total }], times: 1 }]
      rounds.push({ number, group, stitch: id, rate, base, total, parts })
    }
  })
  return { craft, castOn, rounds, edge }
}

/** In centimetres, from the stitches in 10 cm. */
export const diameter = ({ edge }: Circle, stitches: number) => (edge * 10) / stitches / Math.PI

const some = (n: number) => `${n} ${n === 1 ? 'maglia' : 'maglie'}`

/** What the hands do in a round: the plain stitch, and how a whole round of it is called. */
function knitWords({ stitch: id, number }: Round) {
  // Garter stitch in the round: purl the odd rounds, knit the others.
  const purl = id === 'reverse' || (id === 'garter' && number % 2 === 1)
  if (id === OWN) return { word: (n: number) => (n === 1 ? 'maglia' : 'maglie'), whole: 'nel tuo punto, senza aumenti', by: '' }
  const key = purl ? 'p' : id === 'twisted' ? 'ktbl' : 'k'
  return { word: (n: number) => stitchWords(key, n), whole: `tutto a ${stitchWords(key, 1)}`, by: purl ? ' a rovescio' : '' }
}

function roundText(craft: Craft, round: Round): string {
  const { base, total, parts } = round
  const knit = craft === 'knit' ? knitWords(round) : null
  const word = knit?.word ?? ((n: number) => (round.stitch === OWN ? (n === 1 ? 'maglia' : 'maglie') : stitchWords(round.stitch, n)))
  if (!base) return `${total} ${word(total)} nell’anello magico`
  if (knit && base === total) return knit.whole
  // With two or more in every stitch, "increase" would not say how many.
  const crowded = total >= base * 2
  if (total % base === 0) return knit ? `1 aumento${knit.by} in ogni maglia` : `${total / base} ${word(total / base)} in ogni maglia`
  const partText = ({ into, count }: Part) => {
    if (into === 1) return `${count} ${word(count)}`
    if (!crowded) return `${count} ${count === 1 ? 'aumento' : 'aumenti'}${knit?.by ?? ''}`
    return `${into} ${word(into)} nella stessa maglia${count > 1 ? ` per ${count} volte` : ''}`
  }
  return parts.map(({ parts: p, times }) => (times > 1 ? `*${p.map(partText).join(', ')}* per ${times} volte` : p.map(partText).join(', '))).join(', ')
}

export interface WrittenCircle {
  start: string
  notes: string[]
  rounds: { label: string; text: string }[]
}

export function writeCircle({ craft, castOn, rounds }: Circle): WrittenCircle {
  const used = [...new Set(rounds.map((r) => r.stitch))]
  const written = rounds.map((r) => ({ label: `Giro ${r.number}`, text: `${roundText(craft, r)}. ${some(r.total)}.` }))
  const repeats = 'La parte tra asterischi si ripete per le volte indicate.'
  if (craft === 'knit') {
    return {
      start: `Avvia ${some(castOn)} e uniscile in tondo.`,
      notes: [
        'Aumento: lavora la stessa maglia due volte, prima davanti e poi dietro. Da 1 maglia ne escono 2.',
        ...(used.includes('garter') ? ['In tondo il legaccio alterna un giro a rovescio e uno a diritto.'] : []),
        'Se al centro resta un foro, chiudilo con il filo d’avvio.',
        repeats,
      ],
      rounds: written,
    }
  }
  const climbs = used.map((id) => (id === OWN ? 'quelle del tuo punto' : `${chains(stitch(id).crochet!.turn)} per la ${stitchWords(id, 1)}`))
  return {
    start: 'Comincia con un anello magico.',
    notes: [
      'Aumento: lavora due maglie nella stessa maglia.',
      'Chiudi ogni giro con 1 maglia bassissima nella prima maglia.',
      `All’inizio di ogni giro sali con le catenelle, che non contano come maglia: ${climbs.join(', ')}.`,
      repeats,
    ],
    rounds: written,
  }
}
