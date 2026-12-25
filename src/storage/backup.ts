import { z } from 'zod'
import { MAX_SIZE } from '../core/chart'
import type { Motif } from '../core/motifs'
import { readRecipe, RecipeError, toRecipe, type Project } from './recipe'

/** Everything the person made, to move to another device or address. */
export interface Backup {
  projects: Project[]
  motifs: Motif[]
}

const FORMAT = 'knitting-project-backup'

const count = z.number().int().min(0)
const backupSchema = z.object({
  format: z.literal(FORMAT),
  schemaVersion: z.literal(1),
  projects: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        updatedAt: z.number(),
        progress: z.object({ row: count, times: count.min(1), done: count }).optional(),
        recipe: z.unknown(),
      }),
    )
    .max(5000),
  motifs: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: z.string().max(80),
        art: z
          .array(z.string().regex(/^[x.]+$/).max(MAX_SIZE))
          .min(1)
          .max(MAX_SIZE)
          .refine((rows) => rows.every((r) => r.length === rows[0]!.length)),
      }),
    )
    .max(5000),
})

export const toBackup = (projects: Project[], motifs: Motif[]) =>
  JSON.stringify({
    format: FORMAT,
    schemaVersion: 1,
    projects: projects.map((p) => ({ id: p.id, updatedAt: p.updatedAt, progress: p.progress, recipe: JSON.parse(toRecipe(p)) })),
    motifs,
  })

export const isBackup = (data: unknown) => (data as { format?: unknown } | null)?.format === FORMAT

export function readBackup(data: unknown): Backup {
  const version = (data as { schemaVersion?: unknown }).schemaVersion
  if (typeof version === 'number' && version > 1) throw new RecipeError("La copia viene da una versione più recente. Aggiorna l'app e riprova.")
  const parsed = backupSchema.safeParse(data)
  if (!parsed.success) throw new RecipeError('La copia è incompleta o rovinata: non ho aggiunto niente.')
  // Every project is checked before anything is saved.
  const projects = parsed.data.projects.map(({ recipe, id, updatedAt, progress }) => ({ ...readRecipe(recipe), id, updatedAt, ...(progress && { progress }) }))
  return { projects, motifs: parsed.data.motifs }
}
