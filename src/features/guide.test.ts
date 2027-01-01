import { expect, it } from 'vitest'
import { GUIDE } from './guide'

const sources = Object.entries(import.meta.glob<string>(['./*.tsx', '../core/garment.ts', '../core/circle.ts'], { query: '?raw', import: 'default', eager: true }))
const app = sources.filter(([path]) => !path.includes('Guide')).map(([, text]) => text).join('\n').replace(/’/g, "'").toLowerCase()

it('reads every topic of the guide', () => {
  expect(GUIDE.length).toBeGreaterThan(10)
  for (const { title, blocks } of GUIDE) expect(blocks.length, title).toBeGreaterThan(0)
  expect(GUIDE[0]!.blocks[0]).toMatchObject({ kind: 'text' })
})

it('only names buttons that exist in the app', () => {
  const names = GUIDE.flatMap((t) => t.blocks.flatMap((b) => b.lines.flatMap((l) => l.split('**').filter((_, i) => i % 2))))
  expect(names.length).toBeGreaterThan(40)
  // Built from the word for the row, which changes with craft and construction.
  const built = ['Ferro fatto', 'Riga fatta']
  expect([...new Set(names)].filter((n) => !built.includes(n) && !app.includes(n.toLowerCase()))).toEqual([])
})
