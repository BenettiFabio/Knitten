import { openDB, type DBSchema } from 'idb'
import type { Motif } from '../core/motifs'
import type { OwnPattern, Project } from './recipe'

interface Schema extends DBSchema {
  projects: { key: string; value: Project }
  motifs: { key: string; value: Motif }
  patterns: { key: string; value: OwnPattern }
}

const db = () =>
  openDB<Schema>('knitting-project', 3, {
    upgrade(d, from) {
      if (from < 1) d.createObjectStore('projects', { keyPath: 'id' })
      if (from < 2) d.createObjectStore('motifs', { keyPath: 'id' })
      if (from < 3) d.createObjectStore('patterns', { keyPath: 'id' })
    },
    // Let a newer version of the app, open in another tab, upgrade the database.
    blocking(_from, _to, event) {
      connection = undefined
      ;(event.target as IDBDatabase).close()
    },
    terminated: () => (connection = undefined),
  })

let connection: ReturnType<typeof db> | undefined
const open = () => (connection ??= db())

export async function listProjects(): Promise<Project[]> {
  const all = await (await open()).getAll('projects')
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function saveProject(p: Project) {
  await (await open()).put('projects', p)
}

export async function deleteProject(id: string) {
  await (await open()).delete('projects', id)
}

export const listMotifs = async () => (await open()).getAll('motifs')

export async function saveMotif(m: Motif) {
  await (await open()).put('motifs', m)
}

export async function deleteMotif(id: string) {
  await (await open()).delete('motifs', id)
}

export const listPatterns = async () => (await open()).getAll('patterns')

export async function savePattern(p: OwnPattern) {
  await (await open()).put('patterns', p)
}

export async function deletePattern(id: string) {
  await (await open()).delete('patterns', id)
}
