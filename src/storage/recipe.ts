import { z } from 'zod'
import { COVERED, MAX_SIZE, type Chart } from '../core/chart'
import { isStitchId, stitch } from '../core/stitches'

export interface Project {
  id: string
  name: string
  color: string
  updatedAt: number
  chart: Chart
}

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

const recipeSchema = z.object({
  format: z.literal('knitting-project'),
  schemaVersion: z.literal(1),
  name: z.string().max(80),
  yarnColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  construction: z.enum(['flat', 'round']),
  /** First row is row 1 (bottom); cells go left to right. */
  rows: z
    .array(row)
    .min(1)
    .max(MAX_SIZE)
    .refine((rows) => rows.every((r) => r.length === rows[0]!.length)),
})

export function toRecipe(p: Project): string {
  const head = JSON.stringify(
    { format: 'knitting-project', schemaVersion: 1, name: p.name, yarnColor: p.color, construction: p.chart.construction },
    null,
    2,
  )
  // One chart row per line keeps the file readable.
  const rows = p.chart.rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')
  return `${head.slice(0, -2)},\n  "rows": [\n${rows}\n  ]\n}\n`
}

export class RecipeError extends Error {}

export function fromRecipe(text: string): Omit<Project, 'id' | 'updatedAt'> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new RecipeError('Questo file non è una ricetta. Scegli un file che finisce con .knit.json.')
  }
  const version = (data as { schemaVersion?: unknown } | null)?.schemaVersion
  if (typeof version === 'number' && version > 1) {
    throw new RecipeError("La ricetta viene da una versione più recente. Aggiorna l'app e riprova.")
  }
  const parsed = recipeSchema.safeParse(data)
  if (!parsed.success) throw new RecipeError('La ricetta è incompleta o contiene punti che questa app non conosce.')
  const { name, yarnColor, construction, rows } = parsed.data
  return { name: name.trim() || 'Senza nome', color: yarnColor, chart: { construction, rows } }
}
