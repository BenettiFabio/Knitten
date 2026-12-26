export type Category = 'base' | 'lace' | 'shape' | 'cable'
export type Craft = 'knit' | 'crochet'
/** How a crochet stitch looks in the fabric. */
export type Look = 'sc' | 'hdc' | 'dc' | 'tr' | 'sl' | 'ch' | 'blo' | 'flo' | 'fp' | 'bp' | 'bobble'
export type Lean = 'left' | 'right' | 'center'

export interface Stitch {
  id: string
  /** Italian name shown in the UI and in legends. */
  name: string
  /** Short text used by the "letters" symbol style. */
  letter: string
  category: Category
  /** Chart cells occupied. */
  width: number
  /** Stitches taken from the row below. */
  consumes: number
  /** Stitches left on the needle. */
  produces: number
  /** Appears as purl on the right side. */
  purl?: boolean
  lean?: Lean
  /** Crochet only: height, 1 being a single crochet, and the chains that start a row this tall. */
  crochet?: { look: Look; height: number; turn: number; /** Several stitches worked into the same one, the middle of those it spans. */ fan?: Look[] }
  cable?: { front: number; back: number; lean: 'left' | 'right'; purlBack: boolean }
}

const st = (
  id: string,
  name: string,
  letter: string,
  category: Category,
  consumes: number,
  produces: number,
  extra: Partial<Stitch> = {},
): Stitch => ({ id, name, letter, category, width: 1, consumes, produces, ...extra })

const cable = (front: number, back: number, lean: 'left' | 'right', purlBack: boolean): Stitch => {
  const code = `${front}/${back} ${lean === 'right' ? 'R' : 'L'}${purlBack ? 'P' : ''}C`
  const side = lean === 'right' ? 'destra' : 'sinistra'
  const total = front + back
  return st(
    code,
    `Incrocio ${front}/${back} a ${side}${purlBack ? ', fondo rovescio' : ''}`,
    `${front}/${back} ${lean === 'right' ? 'dx' : 'sx'}${purlBack ? ' r' : ''}`,
    'cable',
    total,
    total,
    { width: total, cable: { front, back, lean, purlBack } },
  )
}

export const STITCHES: Stitch[] = [
  st('k', 'Diritto', 'D', 'base', 1, 1),
  st('p', 'Rovescio', 'R', 'base', 1, 1, { purl: true }),
  st('ktbl', 'Diritto ritorto', 'Dr', 'base', 1, 1),
  st('ptbl', 'Rovescio ritorto', 'Rr', 'base', 1, 1, { purl: true }),
  st('slwyb', 'Passata, filo dietro', 'Pd', 'base', 1, 1),
  st('slwyf', 'Passata, filo davanti', 'Pf', 'base', 1, 1),
  st('k1w2', 'Maglia allungata', 'Dl', 'base', 1, 1),
  st('k1b', 'Diritto nella maglia sotto', 'Ds', 'base', 1, 1),
  st('bead', 'Maglia con perlina', 'Pe', 'base', 1, 1),
  st('bobble', 'Nocciolina', 'N', 'base', 1, 1),
  st('none', 'Nessuna maglia', '', 'base', 0, 0),

  st('yo', 'Gettato', 'G', 'lace', 0, 1),
  st('k2tog', '2 insieme a diritto (destra)', '2D', 'lace', 2, 1, { lean: 'right' }),
  st('ssk', 'Accavallata semplice (sinistra)', 'A', 'lace', 2, 1, { lean: 'left' }),
  st('s2kp2', 'Accavallata doppia centrale', 'Ac', 'lace', 3, 1, { lean: 'center' }),
  st('k3tog', '3 insieme a diritto (destra)', '3D', 'lace', 3, 1, { lean: 'right' }),
  st('sk2p', 'Accavallata doppia (sinistra)', 'A3', 'lace', 3, 1, { lean: 'left' }),

  st('p2tog', '2 insieme a rovescio (destra)', '2R', 'shape', 2, 1, { lean: 'right', purl: true }),
  st('ssp', '2 insieme a rovescio (sinistra)', 'Ar', 'shape', 2, 1, { lean: 'left', purl: true }),
  st('p3tog', '3 insieme a rovescio (destra)', '3R', 'shape', 3, 1, { lean: 'right', purl: true }),
  st('sssp', '3 insieme a rovescio (sinistra)', 'A3r', 'shape', 3, 1, { lean: 'left', purl: true }),
  st('k1fb', 'Aumento davanti e dietro', '+1', 'shape', 1, 2),
  st('p1fb', 'Aumento davanti e dietro a rovescio', '+1r', 'shape', 1, 2, { purl: true }),
  st('kyok', 'Aumento doppio, da 1 maglia a 3', '+2', 'shape', 1, 3),
  st('m1r', 'Aumento intercalare destro', '+d', 'shape', 0, 1, { lean: 'right' }),
  st('m1l', 'Aumento intercalare sinistro', '+s', 'shape', 0, 1, { lean: 'left' }),
  st('m1p', 'Aumento intercalare a rovescio', '+r', 'shape', 0, 1, { purl: true }),

  ...(
    [
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 1],
      [3, 3],
    ] as const
  ).flatMap(([f, b]) => [
    cable(f, b, 'right', false),
    cable(f, b, 'left', false),
    cable(f, b, 'right', true),
    cable(f, b, 'left', true),
  ]),
  cable(4, 4, 'right', false),
  cable(4, 4, 'left', false),
]

const HEIGHTS: Record<Look, [height: number, turn: number]> = {
  sl: [0.5, 1],
  ch: [1, 1],
  sc: [1, 1],
  blo: [1, 1],
  flo: [1, 1],
  hdc: [1.5, 2],
  dc: [2, 3],
  fp: [2, 3],
  bp: [2, 3],
  // It bulges instead of standing taller than its neighbours.
  bobble: [1, 1],
  tr: [3, 4],
}

const cr = (id: string, name: string, letter: string, category: Category, look: Look, consumes = 1, produces = 1, fan?: Look[]): Stitch => {
  const [height, turn] = HEIGHTS[look]
  return st(id, name, letter, category, consumes, produces, { width: fan ? fan.length : 1, crochet: { look, height, turn, ...(fan && { fan }) } })
}

/** Ids follow the American abbreviations. Shown as seen from the right side, like knitting. */
export const CROCHET_STITCHES: Stitch[] = [
  cr('sc', 'Maglia bassa', 'mb', 'base', 'sc'),
  cr('hdc', 'Mezza maglia alta', 'mma', 'base', 'hdc'),
  cr('dc', 'Maglia alta', 'ma', 'base', 'dc'),
  cr('tr', 'Maglia alta doppia', 'mad', 'base', 'tr'),
  cr('sl', 'Maglia bassissima', 'mbss', 'base', 'sl'),
  STITCHES.find((s) => s.id === 'none')!,

  cr('ch', 'Catenella, salta 1 maglia', 'cat', 'lace', 'ch'),
  cr('vst', 'Punto V', 'V', 'lace', 'dc', 3, 3, ['dc', 'ch', 'dc']),
  cr('shell', 'Ventaglio di 5 maglie alte', '5ma', 'lace', 'dc', 5, 5, ['dc', 'dc', 'dc', 'dc', 'dc']),

  cr('scblo', 'Maglia bassa, filo dietro', 'mbd', 'cable', 'blo'),
  cr('scflo', 'Maglia bassa, filo davanti', 'mbf', 'cable', 'flo'),
  cr('fpdc', 'Maglia alta in rilievo davanti', 'rd', 'cable', 'fp'),
  cr('bpdc', 'Maglia alta in rilievo dietro', 'rt', 'cable', 'bp'),
  cr('cbobble', 'Nocciolina', 'N', 'cable', 'bobble'),

  cr('scinc', 'Aumento a maglia bassa', '2mb', 'shape', 'sc', 1, 2),
  cr('dcinc', 'Aumento a maglia alta', '2ma', 'shape', 'dc', 1, 2),
  cr('sc2tog', '2 maglie basse insieme', 'mb2', 'shape', 'sc', 2, 1),
  cr('dc2tog', '2 maglie alte insieme', 'ma2', 'shape', 'dc', 2, 1),
]

export const stitchesOf = (craft: Craft) => (craft === 'crochet' ? CROCHET_STITCHES : STITCHES)

/** "No stitch" belongs to both. */
export const fitsCraft = (id: string, craft: Craft) => id === '<' || id === 'none' || !!byId.get(id)?.crochet === (craft === 'crochet')

const byId = new Map([...STITCHES, ...CROCHET_STITCHES].map((s) => [s.id, s]))

export const isStitchId = (id: string) => byId.has(id)

export function stitch(id: string): Stitch {
  const found = byId.get(id)
  if (!found) throw new Error(`Unknown stitch: ${id}`)
  return found
}
