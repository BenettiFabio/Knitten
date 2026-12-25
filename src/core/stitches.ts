export type Category = 'base' | 'lace' | 'shape' | 'cable'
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
  st('m1r', 'Aumento intercalare destro', '+d', 'shape', 0, 1, { lean: 'right' }),
  st('m1l', 'Aumento intercalare sinistro', '+s', 'shape', 0, 1, { lean: 'left' }),
  st('m1p', 'Aumento intercalare a rovescio', '+r', 'shape', 0, 1, { purl: true }),

  ...(
    [
      [1, 1],
      [2, 1],
      [2, 2],
    ] as const
  ).flatMap(([f, b]) => [
    cable(f, b, 'right', false),
    cable(f, b, 'left', false),
    cable(f, b, 'right', true),
    cable(f, b, 'left', true),
  ]),
  cable(3, 3, 'right', false),
  cable(3, 3, 'left', false),
]

const byId = new Map(STITCHES.map((s) => [s.id, s]))

export const isStitchId = (id: string) => byId.has(id)

export function stitch(id: string): Stitch {
  const found = byId.get(id)
  if (!found) throw new Error(`Unknown stitch: ${id}`)
  return found
}
