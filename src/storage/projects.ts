import { openDB, type DBSchema } from 'idb'
import type { Project } from './recipe'

interface Schema extends DBSchema {
  projects: { key: string; value: Project }
}

const db = () =>
  openDB<Schema>('knitting-project', 1, {
    upgrade: (d) => void d.createObjectStore('projects', { keyPath: 'id' }),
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
