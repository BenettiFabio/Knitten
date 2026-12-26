import { chartWidth, colorAt, COVERED, type Chart } from './chart'
import { cropChart } from './clip'
import { castOnText } from './instructions'
import { cm, piece, widthInCm, type Gauge } from './gauge'

export type GarmentKind = 'rectangle' | 'hat' | 'socks' | 'shawl' | 'sweater'

export interface Plan {
  kind: GarmentKind
  /** Centimetres, by measure. */
  sizes: Record<string, number>
}

export interface Measure {
  id: string
  label: string
  min: number
  max: number
}

const measure = (id: string, label: string, min: number, max: number): Measure => ({ id, label, min, max })

export const GARMENTS: Record<GarmentKind, { label: string; measures: Measure[]; presets: { label: string; sizes: Record<string, number> }[] }> = {
  rectangle: {
    label: 'Sciarpa o coperta',
    measures: [measure('width', 'Larghezza', 1, 400), measure('length', 'Lunghezza', 1, 400)],
    presets: [
      { label: 'Sciarpa', sizes: { width: 30, length: 160 } },
      { label: 'Copertina', sizes: { width: 75, length: 90 } },
      { label: 'Plaid', sizes: { width: 120, length: 160 } },
    ],
  },
  hat: {
    label: 'Cappello',
    measures: [measure('head', 'Giro testa', 30, 70), measure('height', 'Altezza totale', 10, 40), measure('rib', 'Bordo a coste', 1, 15)],
    presets: [
      { label: 'Bambini', sizes: { head: 51, height: 19, rib: 4 } },
      { label: 'Adulti', sizes: { head: 56, height: 22, rib: 5 } },
      { label: 'Grande', sizes: { head: 60, height: 24, rib: 5 } },
    ],
  },
  socks: {
    label: 'Calze',
    measures: [
      measure('around', 'Giro piede', 12, 40),
      measure('foot', 'Lunghezza piede', 9, 36),
      measure('leg', 'Altezza gambale', 4, 45),
      measure('rib', 'Bordo a coste', 1, 15),
    ],
    presets: [
      { label: '28-31', sizes: { around: 18, foot: 19, leg: 12, rib: 3 } },
      { label: '36-38', sizes: { around: 22, foot: 24, leg: 16, rib: 4 } },
      { label: '39-41', sizes: { around: 24, foot: 26, leg: 17, rib: 4 } },
      { label: '42-44', sizes: { around: 26, foot: 28, leg: 18, rib: 4 } },
    ],
  },
  shawl: {
    label: 'Scialle a triangolo',
    measures: [measure('span', 'Apertura', 40, 260), measure('border', 'Bordo a legaccio', 1, 20)],
    presets: [
      { label: 'Piccolo', sizes: { span: 130, border: 3 } },
      { label: 'Medio', sizes: { span: 160, border: 4 } },
      { label: 'Grande', sizes: { span: 190, border: 4 } },
    ],
  },
  sweater: {
    label: 'Maglione',
    measures: [
      measure('chest', 'Giro petto', 40, 180),
      measure('ease', 'Agio in più', 0, 60),
      measure('length', 'Lunghezza totale', 25, 120),
      measure('armhole', 'Altezza giromanica', 10, 40),
      measure('reach', 'Da centro schiena al polso', 30, 110),
      measure('wrist', 'Giro polso', 10, 40),
      measure('neck', 'Larghezza scollo', 8, 40),
      measure('neckDepth', 'Profondità scollo', 3, 25),
      measure('rib', 'Bordi a coste', 1, 15),
    ],
    presets: [
      ['S', 84, 56, 20, 70],
      ['M', 94, 58, 21, 72],
      ['L', 104, 60, 22, 74],
      ['XL', 114, 62, 24, 76],
    ].map(([label, chest, length, armhole, reach]) => ({
      label: label as string,
      sizes: { chest, ease: 10, length, armhole, reach, wrist: 22, neck: 20, neckDepth: 8, rib: 5 } as Record<string, number>,
    })),
  },
}

export const defaultPlan = (kind: GarmentKind): Plan => ({ kind, sizes: GARMENTS[kind].presets[kind === 'rectangle' ? 0 : 1]!.sizes })

/** Fills in missing measures and keeps the others within reason: plans may come from a file. */
export function completePlan({ kind, sizes }: Plan): Plan {
  const standard = defaultPlan(kind).sizes
  return {
    kind,
    sizes: Object.fromEntries(GARMENTS[kind].measures.map(({ id, min, max }) => [id, Math.max(min, Math.min(max, sizes[id] ?? standard[id]!))])),
  }
}

export interface Piece {
  name: string
  /** Finished size in centimetres. */
  width: number
  height: number
  /** Outline in centimetres, from the bottom left corner. */
  outline: [number, number][]
  steps: string[]
  /** Stitches worked in all, to estimate the yarn. */
  stitches: number
}

export interface Garment {
  pieces: Piece[]
  finishing: string[]
  /** Stitches of borders worked afterwards. */
  extra: number
  /** Why these measures cannot work. The pieces are then empty. */
  problem?: string
}

const some = (n: number) => (n === 1 ? '1 maglia' : `${n} maglie`)
const often = (n: number) => (n === 1 ? '1 volta' : `${n} volte`)
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
const impossible = (problem: string): Garment => ({ pieces: [], finishing: [], extra: 0, problem })

/** How far a width may move from the wanted one to hold whole repeats, in centimetres. */
const TOLERANCE = 2

/**
 * Stitches for a width: whole repeats when they come close enough, otherwise
 * the exact width with the motif in the middle. `seam` stitches are added when the chart has no edges.
 */
function fit(chart: Chart, gauge: Gauge, wanted: number, { seam, multiple = 1 }: { seam: number; multiple?: number }) {
  const { across } = piece(chart, gauge, wanted, 10)
  let unit = across.unit
  while (unit % multiple) unit += across.unit
  const edge = seam && across.edge ? across.edge : seam
  const exact = (wanted / 10) * gauge.stitches
  const total = Math.max(1, Math.round((exact - edge) / unit)) * unit + edge
  if (Math.abs(total - exact) <= (TOLERANCE / 10) * gauge.stitches) return { stitches: total, note: edge && !across.edge ? `Lo schema, più ${some(1)} di vivagno per lato.` : '' }
  const step = Math.max(2, multiple)
  const stitches = Math.max(1, Math.round((exact - seam) / step)) * step + seam
  const room = stitches - seam
  return {
    stitches,
    note:
      room >= across.unit
        ? `Il motivo, largo ${some(across.unit)}, ci sta ${often(Math.floor(room / across.unit))}: centralo e lavora a maglia rasata le ${stitches - Math.floor(room / across.unit) * across.unit} maglie che avanzano.`
        : `Il motivo, largo ${some(across.unit)}, qui non ci sta tutto: usane solo la parte centrale.`,
  }
}

function rectangle(chart: Chart, gauge: Gauge, s: Record<string, number>): Garment {
  const { across, up } = piece(chart, gauge, s.width!, s.length!)
  const detail = ({ repeats, unit, edge }: typeof across, what: string) => `${repeats} ${repeats === 1 ? 'ripetizione' : 'ripetizioni'} da ${unit}${edge ? `, più ${edge} ${what}` : ''}`
  const [width, height] = [widthInCm(gauge, across.total), (up.total / gauge.rows) * 10]
  return {
    pieces: [
      {
        name: 'Rettangolo',
        width,
        height,
        outline: [[0, 0], [width, 0], [width, height], [0, height]],
        steps: [
          ...(chart.craft
            ? [castOnText({ ...chart, construction: 'flat' }, across.total), `In larghezza ci stanno ${detail(across, 'maglie di bordo')}.`]
            : [`Avvia ${some(across.total)}: ${detail(across, 'di bordo')}.`]),
          `Lavora ${up.total} ${chart.craft ? 'righe' : 'ferri'}: ${detail(up, 'fuori dalla ripetizione')}.`,
          chart.craft ? 'Taglia il filo e tiralo attraverso l’ultimo anello.' : 'Chiudi tutte le maglie, senza stringere.',
        ],
        stitches: across.total * up.total,
      },
    ],
    finishing: [chart.craft ? 'Per un bordo più regolare fai un giro di maglia bassa tutto intorno, con 3 maglie in ogni angolo.' : 'A maglia rasata i bordi si arrotolano: se dà fastidio, aggiungi qualche maglia e qualche ferro a legaccio tutto intorno.'],
    extra: 0,
  }
}

const WEDGES = 8

function hat(chart: Chart, gauge: Gauge, s: Record<string, number>): Garment {
  const round = chart.construction === 'round'
  const seam = round ? 0 : 2
  // Knitting stretches: a hat is made about a tenth smaller than the head.
  const { stitches, note } = fit(chart, gauge, s.head! * 0.9, { seam, multiple: 2 })
  const body = stitches - seam
  const wedge = Math.floor(body / WEDGES)
  if (wedge < 3) return impossible('Con questo campione le maglie sono troppo poche per una calotta. Controlla il giro testa e il campione.')
  const spare = body - wedge * WEDGES
  const rows = (v: number) => even((v / 10) * gauge.rows)
  const rib = rows(s.rib!)
  const crown = 2 * (wedge - 1)
  const straight = rows(s.height!) - rib - crown
  if (straight < 2) return impossible(`Il cappello è troppo basso: solo per bordo e calotta servono almeno ${cm(((rib + crown + 2) / gauge.rows) * 10)}.`)
  const word = round ? 'giri' : 'ferri'
  const One = round ? 'Giro' : 'Ferro'
  const steps = [
    `Avvia ${some(stitches)}${round ? ' e chiudi in tondo' : ''}.`,
    `Lavora ${rib} ${word} a coste 1/1.`,
    `Lavora ${straight} ${word} seguendo lo schema. ${note}`.trim(),
    ...(spare ? [`Nell’ultimo di questi ${word} diminuisci ${some(spare)}, ben distanziate: ne restano ${stitches - spare}.`] : []),
    `Calotta, a maglia rasata. ${round ? 'Quando le maglie sono poche passa ai ferri a doppia punta.' : `La prima e l’ultima maglia servono per la cucitura: lavorale sempre, fuori dagli asterischi.`}`,
  ]
  let used = stitches * (rib + straight)
  for (let left = wedge, row = 1; left > 1; left--, row += 2) {
    const plain = left - 2
    const count = (left - 1) * WEDGES + seam
    steps.push(`${One} ${row}: *${plain ? `${plain} ${plain === 1 ? 'diritto' : 'diritti'}, ` : ''}2 insieme a diritto* per ${WEDGES} volte. Restano ${some(count)}.`)
    used += count * 2
  }
  steps.push(round ? 'Dopo ogni giro di diminuzioni lavorane uno tutto a diritto.' : 'Dopo ogni ferro di diminuzioni torna indietro tutto a rovescio.', `Taglia il filo, passalo nelle ${WEDGES + seam} maglie rimaste e tira.`)
  const width = widthInCm(gauge, body) / 2
  const at = (r: number) => (r / gauge.rows) * 10
  const height = at(rib + straight + crown)
  const shoulder = at(rib + straight)
  return {
    pieces: [{ name: 'Cappello', width: width * 2, height, outline: [[0, 0], [width, 0], [width, shoulder], [width * 0.56, height], [width * 0.44, height], [0, shoulder]], steps, stitches: used }],
    finishing: round ? ['Nascondi i fili all’interno.'] : ['Cuci il lato e nascondi i fili all’interno.'],
    extra: 0,
  }
}

/**
 * Turning the heel, the usual way: short rows that take in one more stitch from each side.
 * Returns the stitches left, and how many are knitted before the first decreases.
 */
export function turnHeel(heel: number) {
  const firstRow = heel / 2 + 1
  // Slipped stitch, plain ones, two together, one more.
  let [left, right] = [heel - firstRow - 4, heel - firstRow - 4]
  let rows = 2
  let stitches = heel - 2
  while (left > 0 || right > 0) {
    if (left > 0) {
      left -= Math.min(2, left)
      stitches--
      rows++
    }
    if (right > 0) {
      right -= Math.min(2, right)
      stitches--
      rows++
    }
  }
  return { firstRow, stitches, rows }
}

/** Socks from the cuff down, with a flap heel, worked in the round. */
function socks(chart: Chart, gauge: Gauge, s: Record<string, number>): Garment {
  const { stitches: n, note } = fit(chart, gauge, s.around! * 0.9, { seam: 0, multiple: 4 })
  const heel = n / 2
  if (heel < 10) return impossible('Con questo campione le maglie sono troppo poche per una calza. Controlla il giro piede e il campione, oppure usa un filo più sottile.')
  const rows = (v: number) => even((v / 10) * gauge.rows)
  const tall = (r: number) => (r / gauge.rows) * 10
  const rib = rows(s.rib!)
  const leg = rows(s.leg!) - rib
  if (leg < 2) return impossible('Il gambale è più corto del bordo a coste: aumenta l’altezza o riduci il bordo.')
  const turned = turnHeel(heel)
  const side = heel / 2 + 1
  const wide = turned.stitches + side * 2 + heel
  const gusset = (wide - n) / 2

  const toe: string[] = []
  let left = n
  let toeRows = 0
  let toeStitches = 0
  const half = Math.max(16, n / 2)
  const slow = Math.max(0, Math.ceil((n - half) / 4))
  for (let i = 0; i < slow; i++) {
    left -= 4
    toeRows += 2
    toeStitches += left * 2
  }
  const fast = Math.max(0, Math.floor((left - 12) / 4))
  for (let i = 0; i < fast; i++) {
    left -= 4
    toeRows++
    toeStitches += left
  }
  if (slow) toe.push(`Ripeti questo giro ${slow === 1 ? 'una volta' : `in tutto ${often(slow)}`}, con un giro a diritto dopo ognuno: restano ${n - slow * 4} maglie.`)
  if (fast) toe.push(`Poi diminuisci così a ogni giro, ${often(fast)}: restano ${some(left)}.`)

  // From the back of the heel to the toe; the heel itself takes about the depth of its turn.
  const heelRows = rows(tall(turned.rows) / 2)
  const foot = rows(s.foot! * 0.95) - toeRows - heelRows
  if (foot < gusset * 2) return impossible('Il piede è troppo corto per queste maglie: controlla la lunghezza del piede, il giro piede e il campione.')
  let footStitches = 0
  for (let r = 0; r < foot; r++) footStitches += Math.max(n, wide - 2 * Math.floor(r / 2))
  const inStep = heel
  const width = widthInCm(gauge, n) / 2
  const height = tall(rib + leg)
  const long = tall(foot + toeRows + heelRows)
  return {
    pieces: [
      {
        name: 'Calze, due uguali',
        width: long,
        height: height + width,
        // Seen from the side: leg up, foot to the right.
        outline: [[0, width * 0.35], [width * 0.35, 0], [long - width * 0.5, 0], [long, width * 0.35], [long, width * 0.6], [long - width * 0.5, width], [width, width], [width, width + height], [0, width + height]],
        steps: [
          ...(chart.construction === 'flat' ? ['Le calze si lavorano in tondo: in Imposta scegli In tondo, così le istruzioni dello schema sono giuste.'] : []),
          `Avvia ${some(n)}, senza stringere, e chiudi in tondo.`,
          `Lavora ${rib} giri a coste 1/1.`,
          `Gambale: ${leg} giri seguendo lo schema. ${note}`.trim(),
          `Tallone: si lavora in piano sulle prime ${heel} maglie, le altre ${inStep} aspettano. Per ${heel} ferri, passa la prima maglia e lavora le altre a maglia rasata.`,
          `Giro del tallone, ferro 1: passa 1 maglia, ${turned.firstRow} diritti, accavallata semplice, 1 diritto, gira.`,
          'Ferro 2: passa 1 maglia, 5 rovesci, 2 insieme a rovescio, 1 rovescio, gira.',
          ...(turned.rows > 2
            ? [
                `Continua così, con una maglia in più a ogni ferro prima della diminuzione: a ogni ferro prendi insieme le due maglie ai lati dello spazio, poi una in più se c’è. In tutto sono ${turned.rows} ferri e restano ${some(turned.stitches)}.`,
              ]
            : [`Restano ${some(turned.stitches)}.`]),
          `Lavora a diritto le ${turned.stitches} maglie del tallone. Riprendi ${side} maglie lungo il suo fianco, lavora le ${inStep} del collo del piede, riprendi ${side} maglie dall’altro fianco: ora sono ${wide}, di nuovo in tondo. Sul collo del piede puoi continuare lo schema.`,
          `Un giro sì e uno no diminuisci 1 maglia per lato, dove le maglie riprese incontrano il collo del piede: 2 insieme a diritto prima, accavallata semplice dopo. Fallo ${often(gusset)}, fino a ${some(n)}.`,
          `Lavora dritto finché il piede, dal tallone, misura circa ${cm(s.foot! * 0.95 - tall(toeRows))}.`,
          `Punta, a maglia rasata. Dividi le maglie in due metà, sopra e sotto: in ognuna 1 diritto, accavallata semplice, diritti fino alle ultime 3 maglie, 2 insieme a diritto, 1 diritto.`,
          ...toe,
          'Unisci le maglie rimaste con la cucitura a punto maglia. Fai la seconda calza uguale.',
        ],
        stitches: 2 * (n * (rib + leg) + heel * heel + turned.stitches * turned.rows + footStitches + toeStitches),
      },
    ],
    finishing: ['Prova la prima calza prima di fare la seconda: è il momento giusto per correggere la lunghezza.'],
    extra: 0,
  }
}

/** Triangle from the middle of the top edge down: four more stitches every other row. */
function shawl(chart: Chart, gauge: Gauge, s: Record<string, number>): Garment {
  // Each half grows by a stitch a row. Its slanted side is both half of the top edge and the central line.
  const perRow = Math.hypot(10 / gauge.rows, 10 / gauge.stitches / 2)
  const rows = Math.max(12, even(s.span! / 2 / perRow))
  const start = 7
  const end = start + 2 * rows
  const border = Math.min(even((s.border! / 10) * gauge.rows), rows - 8)
  let stitches = 0
  for (let r = 1; r <= rows; r++) stitches += start + 4 * Math.ceil(r / 2)
  const side = rows * perRow
  return {
    pieces: [
      {
        name: 'Scialle',
        width: side * 2,
        height: side,
        outline: [[side, 0], [side * 2, side], [0, side]],
        steps: [
          ...(chart.construction === 'round' ? ['Lo scialle si lavora in piano: in Imposta scegli la lavorazione in piano.'] : []),
          `Avvia ${start} maglie e lavora un ferro a rovescio. Metti un segno sulla maglia centrale e spostalo man mano.`,
          `Ferro 1: 2 diritti, 1 gettato, diritti fino alla centrale, 1 gettato, 1 diritto, 1 gettato, diritti fino alle ultime 2, 1 gettato, 2 diritti. Sono ${start + 4} maglie.`,
          'Ferro 2: 2 diritti, rovesci fino alle ultime 2 maglie, 2 diritti.',
          `Ripeti questi due ferri fino a ${rows - border} ferri: hai ${some(start + 2 * (rows - border))}. Ogni due ferri le maglie aumentano di 4.`,
          'Per usare lo schema, fallo entrare nelle due metà quando le maglie bastano per una ripetizione, partendo dalla linea centrale. Se è il primo scialle, la maglia rasata è più semplice.',
          `Bordo: altri ${border} ferri tutti a diritto, con gli stessi aumenti sui ferri dispari. Arrivi a ${some(end)}.`,
          'Chiudi molto morbido, meglio con un ferro più grosso: il bordo deve potersi allargare.',
        ],
        stitches,
      },
    ],
    finishing: ['Bagnalo e fallo asciugare steso, fermandolo con gli spilli: prende la forma del triangolo e la misura scelta.'],
    extra: 0,
  }
}

/** Boxy sweater with dropped shoulders: four flat pieces, no armhole shaping. */
function sweater(chart: Chart, gauge: Gauge, s: Record<string, number>): Garment {
  const rows = (v: number) => even((v / 10) * gauge.rows)
  const tall = (r: number) => (r / gauge.rows) * 10
  const rib = rows(s.rib!)
  const total = rows(s.length!)
  const armhole = rows(s.armhole!)
  const deep = rows(s.neckDepth!)
  const body = fit(chart, gauge, (s.chest! + s.ease!) / 2, { seam: 2 })
  const width = widthInCm(gauge, body.stitches)
  const wanted = Math.round((s.neck! / 10) * gauge.stitches)
  // Same parity as the body, so that the shoulders match.
  const neck = wanted + ((body.stitches - wanted) % 2 ? 1 : 0)
  const shoulder = (body.stitches - neck) / 2
  if (rib + armhole >= total) return impossible('Il maglione è troppo corto per questo giromanica: aumenta la lunghezza o riduci il giromanica.')
  if (deep >= armhole) return impossible('Lo scollo è più profondo del giromanica: riducilo un po’.')
  if (widthInCm(gauge, shoulder) < 3) return impossible('Lo scollo è troppo largo: non resta spazio per le spalle.')
  const curve = Math.min(Math.floor(neck / 4), Math.floor((deep - 2) / 2))
  const centre = neck - curve * 2

  const cuff = fit(chart, gauge, s.wrist!, { seam: 2 })
  const long = s.reach! - width / 2
  const sleeve = rows(Math.max(1, long))
  const top = Math.max(cuff.stitches, (() => {
    const t = Math.round(((s.armhole! * 2) / 10) * gauge.stitches)
    return t + ((t - cuff.stitches) % 2 ? 1 : 0)
  })())
  const pairs = (top - cuff.stitches) / 2
  const flatTop = rows(3)
  const room = sleeve - rib - flatTop
  if (long < 10 || room < Math.max(2, pairs * 2)) return impossible('La manica viene troppo corta per arrivare al giromanica. Controlla la misura dal centro della schiena al polso, oppure riduci l’agio o il giromanica.')
  const every = pairs ? 2 * Math.floor(room / pairs / 2) : 0
  const slower = Math.min(pairs, Math.floor((room - every * pairs) / 2))
  const faster = pairs - slower
  let sleeveStitches = cuff.stitches * rib
  let now = cuff.stitches
  let worked = 0
  for (let i = 0; i < pairs; i++) {
    const step = i < slower ? every + 2 : every
    sleeveStitches += now * step
    worked += step
    now += 2
  }
  const last = sleeve - rib - worked
  sleeveStitches += now * last
  const increases = [slower && `ogni ${every + 2} ferri, ${often(slower)}`, faster && `ogni ${every} ferri, ${often(faster)}`].filter(Boolean).join(', poi ')

  const begin = [`Avvia ${some(body.stitches)}.`, `Lavora ${rib} ferri a coste 1/1.`]
  const mark = `Intanto, al ferro ${total - armhole} contando dall’avvio, metti un segno ai due lati: da lì in su si cuce la manica.`
  const height = tall(total)
  const flat = chart.construction === 'round' ? ['Il maglione si lavora in piano, a pezzi: in Imposta scegli la lavorazione in piano, così le istruzioni dello schema sono giuste anche sui ferri di ritorno.'] : []
  const x = (n: number) => widthInCm(gauge, n)
  const neckline = tall(total - deep)
  const sleeveW = x(top)
  const inset = (sleeveW - x(cuff.stitches)) / 2
  const cuffTop = tall(rib)
  // Three stitches for every four rows along the sides of the neck.
  const collar = even(neck + centre + 2 * deep * 0.75)
  const collarRows = rows(2.5)
  return {
    pieces: [
      {
        name: 'Dietro',
        width,
        height,
        outline: [[0, 0], [width, 0], [width, height], [0, height]],
        steps: [
          ...flat,
          ...begin,
          `Segui lo schema per ${total - rib} ferri. ${body.note}`.trim(),
          mark,
          `Chiudi tutte le maglie: ${shoulder} per una spalla, ${neck} per lo scollo, ${shoulder} per l’altra spalla.`,
        ],
        stitches: body.stitches * total,
      },
      {
        name: 'Davanti',
        width,
        height,
        outline: [[0, 0], [width, 0], [width, height], [x(shoulder + neck), height], [x(shoulder + curve + centre), neckline], [x(shoulder + curve), neckline], [x(shoulder), height], [0, height]],
        steps: [
          ...begin,
          `Segui lo schema per ${total - rib - deep} ferri. ${body.note}`.trim(),
          mark,
          `Scollo: lavora ${some(shoulder + curve)}, chiudi le ${centre} centrali e finisci il ferro. Da qui le due parti si lavorano una alla volta.`,
          ...(curve ? [`Diminuisci 1 maglia dal lato dello scollo ogni 2 ferri, ${often(curve)}: restano ${some(shoulder)}.`] : []),
          `Continua dritto fino a ${deep} ferri dall’inizio dello scollo e chiudi. Fai l’altra parte uguale, allo specchio.`,
        ],
        stitches: body.stitches * total - centre * deep - 2 * (curve * deep - curve * (curve + 1)),
      },
      {
        name: 'Maniche, due uguali',
        width: sleeveW,
        height: tall(sleeve),
        outline: [[inset, 0], [sleeveW - inset, 0], [sleeveW - inset, cuffTop], [sleeveW, tall(rib + worked)], [sleeveW, tall(sleeve)], [0, tall(sleeve)], [0, tall(rib + worked)], [inset, cuffTop]],
        steps: [
          `Avvia ${some(cuff.stitches)}.`,
          `Lavora ${rib} ferri a coste 1/1.`,
          `Segui lo schema. ${cuff.note}`.trim(),
          ...(pairs ? [`Intanto aumenta 1 maglia per lato ${increases}: arrivi a ${some(top)}. Le maglie nuove entrano nello schema quando ce ne sono abbastanza.`] : []),
          `Lavora dritto altri ${last} ferri e chiudi, senza stringere.`,
        ],
        stitches: sleeveStitches * 2,
      },
    ],
    finishing: [
      'Cuci le spalle.',
      `Collo: riprendi circa ${collar} maglie intorno allo scollo, lavora ${collarRows} giri a coste 1/1 e chiudi morbido.`,
      'Cuci le maniche tra i segni, poi i fianchi e il sotto delle maniche in un’unica cucitura.',
    ],
    extra: collar * collarRows,
  }
}

/** Charts often show the same motif several times across: the narrowest one fits more widths. */
function narrowed(chart: Chart): Chart {
  if (chart.repeat) return chart
  const width = chartWidth(chart)
  const same = (step: number) => chart.rows.every((row, r) => row[0] !== COVERED && row.every((id, c) => c < step || (id === row[c - step] && colorAt(chart, r, c) === colorAt(chart, r, c - step))))
  let step = 1
  while (step < width && (width % step || !same(step))) step++
  return step === width ? chart : cropChart(chart, { row: 0, col: 0, width: step, height: chart.rows.length })
}

/** Shaped pieces are only worked out for knitting. */
export const garmentKinds = (chart: Chart) => (chart.craft ? (['rectangle'] as const) : (Object.keys(GARMENTS) as GarmentKind[]))

/** The plan to show for a chart, whatever was saved. */
export const planFor = (chart: Chart, plan?: Plan) => completePlan(plan && garmentKinds(chart).some((k) => k === plan.kind) ? plan : defaultPlan('rectangle'))

export function garment(chart: Chart, gauge: Gauge, plan: Plan): Garment {
  const { kind, sizes } = planFor(chart, plan)
  return { rectangle, hat, socks, shawl, sweater }[kind](narrowed(chart), gauge, sizes)
}

export const stitchesIn = (g: Garment) => g.pieces.reduce((sum, p) => sum + p.stitches, g.extra)
