import { z } from 'zod'
import { COLOR_LIMIT, COVERED, isColorwork, MAX_SIZE, type Chart } from '../core/chart'
import { GARMENTS, type GarmentKind, type Plan } from '../core/garment'
import type { Swatch } from '../core/yarn'
import { GAUGE_LIMIT, type Gauge } from '../core/gauge'
import type { Progress } from '../core/progress'
import { fitsCraft, isStitchId, stitch } from '../core/stitches'

export interface Project {
  id: string
  name: string
  color: string
  updatedAt: number
  chart: Chart
  gauge?: Gauge
  /** What is being made, with its measures. */
  plan?: Plan
  /** The weighed swatch, to estimate the yarn. */
  yarn?: Swatch
  notes?: string
  /** Row reached while knitting. Stays on the device, it is not part of the recipe. */
  progress?: Progress
}

/** A chart kept among the ready-made ones, to start new projects from. */
export type OwnPattern = Pick<Project, 'id' | 'name' | 'color' | 'chart'>

const row = z
  .array(z.string())
  .min(1)
  .max(MAX_SIZE)
  .refine((cells) => {
    for (let c = 0; c < cells.length; ) {
      const id = cells[c]!
      if (!isStitchId(id)) return false
      const end = c + stitch(id).width
      if (end > cells.length) return false
      for (let i = c + 1; i < end; i++) if (cells[i] !== COVERED) return false
      c = end
    }
    return true
  })

const hex = z.string().regex(/^#[0-9a-f]{6}$/i)

const perTen = z.number().min(1).max(GAUGE_LIMIT)

const count = z.number().int().min(0)
export const progressSchema = z.object({ row: count, times: count.min(1), done: count })

const size = z.number().min(1).max(999)

const recipeSchema = z.object({
  format: z.literal('knitting-project'),
  schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  name: z.string().max(80),
  yarnColor: hex,
  construction: z.enum(['flat', 'round']),
  /** Since version 3. Missing means knitting. */
  craft: z.literal('crochet').optional(),
  /** First row is row 1 (bottom); cells go left to right. */
  rows: z
    .array(row)
    .min(1)
    .max(MAX_SIZE)
    .refine((rows) => rows.every((r) => r.length === rows[0]!.length)),
  /** Since version 2: additional yarns, and the yarn of each cell (0 is yarnColor). */
  accents: z.array(hex).max(COLOR_LIMIT - 1).optional(),
  colors: z.array(z.array(z.number().int().min(0))).optional(),
  /** Stitches and rows in 10 cm. Older versions of the app ignore it. */
  gauge: z.object({ stitches: perTen, rows: perTen }).optional(),
  plan: z.object({ kind: z.enum(Object.keys(GARMENTS) as [GarmentKind, ...GarmentKind[]]), sizes: z.record(z.string().max(20), z.number().min(0).max(999)) }).optional(),
  yarn: z.object({ width: size, height: size, grams: size, ball: size }).optional(),
  notes: z.string().max(2000).optional(),
  /** The part to repeat, in cells. */
  repeat: z.object({ row: z.number().int().min(0), col: z.number().int().min(0), width: z.number().int().min(1), height: z.number().int().min(1) }).optional(),
}).refine(
  ({ rows, colors, accents = [] }) =>
    !colors ||
    (colors.length === rows.length && colors.every((r) => r.length === rows[0]!.length && r.every((c) => c <= accents.length))),
).refine(({ rows, craft }) => rows.every((cells) => cells.every((id) => fitsCraft(id, craft ?? 'knit')))).refine(({ rows, repeat: r }) => !r || (r.col + r.width <= rows[0]!.length && r.row + r.height <= rows.length))

const lines = (rows: unknown[]) => rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')

/** What goes with the chart, only if present. */
const details = ({ gauge, plan, yarn, notes }: Pick<Project, 'gauge' | 'plan' | 'yarn' | 'notes'>) => ({
  ...(gauge && { gauge }),
  ...(plan && { plan }),
  ...(yarn && { yarn }),
  ...(notes && { notes }),
})

export function toRecipe(p: Omit<Project, 'id' | 'updatedAt'> & Partial<Project>): string {
  const { rows, colors, accents = [], construction, craft, repeat } = p.chart
  // Single-colour recipes stay readable by the first version of the app.
  const colored = isColorwork(p.chart) || accents.length > 0
  const head = JSON.stringify(
    { format: 'knitting-project', schemaVersion: craft ? 3 : colored ? 2 : 1, name: p.name, yarnColor: p.color, construction, ...(craft && { craft }), ...(colored && { accents }), ...(repeat && { repeat }), ...details(p) },
    null,
    2,
  )
  // One chart row per line keeps the file readable.
  const extra = colored && colors ? `,\n  "colors": [\n${lines(colors)}\n  ]` : ''
  return `${head.slice(0, -2)},\n  "rows": [\n${lines(rows)}\n  ]${extra}\n}\n`
}

export class RecipeError extends Error {}

export type Recipe = Pick<Project, 'name' | 'color' | 'chart' | 'gauge' | 'plan' | 'yarn' | 'notes'>

export function parseFile(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new RecipeError('Questo file non è una ricetta. Scegli un file che finisce con .knit.json.')
  }
}

export const fromRecipe = (text: string): Recipe => readRecipe(parseFile(text))

/** Checks data that comes from outside the app. */
export function readRecipe(data: unknown): Recipe {
  const version = (data as { schemaVersion?: unknown } | null)?.schemaVersion
  if (typeof version === 'number' && version > 3) {
    throw new RecipeError("La ricetta viene da una versione più recente. Aggiorna l'app e riprova.")
  }
  const parsed = recipeSchema.safeParse(data)
  if (!parsed.success) throw new RecipeError('La ricetta è incompleta o contiene punti che questa app non conosce.')
  const { name, yarnColor, construction, craft, rows, colors, accents, repeat } = parsed.data
  return { name: name.trim() || 'Senza nome', color: yarnColor, ...details(parsed.data), chart: { construction, ...(craft && { craft }), rows, ...(colors && { colors }), ...(accents && { accents }), ...(repeat && { repeat }) } }
}
