import { z } from 'zod'
import { COLOR_LIMIT, MAX_SIZE } from '../core/chart'
import type { Motif } from '../core/motifs'
import { progressSchema, readRecipe, RecipeError, toRecipe, type OwnPattern, type Project } from './recipe'

/** Everything the person made, to move to another device or address. */
export interface Backup {
  projects: Project[]
  motifs: Motif[]
  patterns: OwnPattern[]
}

const FORMAT = 'knitting-project-backup'

const backupSchema = z.object({
  format: z.literal(FORMAT),
  /** Version 2 holds motifs with their own yarns, version 3 the person's own patterns. */
  schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  patterns: z.array(z.object({ id: z.string().min(1).max(64), recipe: z.unknown() })).max(5000).optional(),
  projects: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        updatedAt: z.number(),
        progress: progressSchema.optional(),
        recipe: z.unknown(),
      }),
    )
    .max(5000),
  motifs: z
    .array(
      z.object({
        yarns: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(COLOR_LIMIT - 1).optional(),
        id: z.string().min(1).max(64),
        name: z.string().max(80),
        art: z
          .array(z.string().regex(/^[a-kx.]+$/).max(MAX_SIZE))
          .min(1)
          .max(MAX_SIZE)
          .refine((rows) => rows.every((r) => r.length === rows[0]!.length)),
      }).refine(({ art, yarns = [] }) => art.every((row) => [...row].every((v) => v === '.' || v === 'x' || v.charCodeAt(0) - 97 < yarns.length))),
    )
    .max(5000),
})

export const toBackup = (projects: Project[], motifs: Motif[], patterns: OwnPattern[] = []) =>
  JSON.stringify({
    format: FORMAT,
    schemaVersion: patterns.length ? 3 : motifs.some((m) => m.yarns) ? 2 : 1,
    projects: projects.map((p) => ({ id: p.id, updatedAt: p.updatedAt, progress: p.progress, recipe: JSON.parse(toRecipe(p)) })),
    motifs,
    ...(patterns.length && { patterns: patterns.map((p) => ({ id: p.id, recipe: JSON.parse(toRecipe(p)) })) }),
  })

export const isBackup = (data: unknown) => (data as { format?: unknown } | null)?.format === FORMAT

export function readBackup(data: unknown): Backup {
  const version = (data as { schemaVersion?: unknown }).schemaVersion
  if (typeof version === 'number' && version > 3) throw new RecipeError("La copia viene da una versione più recente. Aggiorna l'app e riprova.")
  const parsed = backupSchema.safeParse(data)
  if (!parsed.success) throw new RecipeError('La copia è incompleta o rovinata: non ho aggiunto niente.')
  // Every project is checked before anything is saved.
  const projects = parsed.data.projects.map(({ recipe, id, updatedAt, progress }) => ({ ...readRecipe(recipe), id, updatedAt, ...(progress && { progress }) }))
  const patterns = (parsed.data.patterns ?? []).map(({ id, recipe }) => {
    const { name, color, chart } = readRecipe(recipe)
    return { id, name, color, chart }
  })
  return { projects, motifs: parsed.data.motifs, patterns }
}
