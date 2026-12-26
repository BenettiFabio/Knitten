import { z } from 'zod'
import type { Progress } from '../core/progress'
import { progressSchema, readRecipe, RecipeError, toRecipe, type Project, type Recipe } from './recipe'

/** Marks a chart in the part of the address after #, which browsers never send to the server. */
const MARK = 's='

/** Longer links get cut by some chat apps. */
export const LONG_LINK = 6000

/** Phones struggle with denser codes. */
export const QR_LIMIT = 1500

/** Far more than the largest chart needs: stops files made to fill the memory. */
const MAX_UNPACKED = 4_000_000

const envelope = z.object({
  v: z.literal(1),
  recipe: z.unknown(),
  /** Only in links for one's own devices, to recognise the same project. */
  id: z.string().min(1).max(64).optional(),
  updatedAt: z.number().optional(),
  progress: progressSchema.optional(),
})

export interface Shared {
  recipe: Recipe
  own?: { id: string; updatedAt: number; progress?: Progress }
}

async function through(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream, limit = Infinity) {
  const reader = new Blob([data]).stream().pipeThrough(stream).getReader()
  const parts: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    parts.push(next.value as Uint8Array<ArrayBuffer>)
    size += next.value.length
    if (size > limit) {
      await reader.cancel()
      throw new Error('too large')
    }
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}

const toText = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const toBytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/**
 * The whole project inside an address. `own` links continue the same project on another device;
 * the others leave out notes and the row reached.
 */
export async function toLink(project: Project, own: boolean, page: string): Promise<string> {
  const { id, updatedAt, progress } = project
  const recipe: unknown = JSON.parse(toRecipe(own ? project : { ...project, notes: undefined }))
  const data = JSON.stringify({ v: 1, recipe, ...(own && { id, updatedAt, progress }) })
  return `${page}#${MARK}${toText(await through(new TextEncoder().encode(data), new CompressionStream('deflate-raw')))}`
}

/** What a link or its last part holds, or null when it is something else. */
export async function fromLink(address: string): Promise<Shared | null> {
  const at = address.indexOf(`#${MARK}`)
  if (at < 0) return null
  let data: unknown
  try {
    const bytes = await through(toBytes(address.slice(at + MARK.length + 1).trim()), new DecompressionStream('deflate-raw'), MAX_UNPACKED)
    data = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new RecipeError('Il link è incompleto. Fattelo mandare di nuovo, oppure usa il file della ricetta.')
  }
  const version = (data as { v?: unknown } | null)?.v
  if (typeof version === 'number' && version > 1) throw new RecipeError("Il link viene da una versione più recente. Aggiorna l'app e riprova.")
  const parsed = envelope.safeParse(data)
  if (!parsed.success) throw new RecipeError('Questo link non contiene uno schema di Knitten.')
  const { recipe, id, updatedAt, progress } = parsed.data
  return { recipe: readRecipe(recipe), ...(id && updatedAt && { own: { id, updatedAt, ...(progress && { progress }) } }) }
}
