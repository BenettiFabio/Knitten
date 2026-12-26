import { expect, it } from 'vitest'
import { LIBRARY } from '../core/library'
import { isBackup, readBackup, toBackup } from './backup'
import { fromRecipe, RecipeError, toRecipe, type Project } from './recipe'

const projects: Project[] = LIBRARY.map(({ chart, id, name }, i) => ({
  id,
  name,
  color: '#d4708f',
  updatedAt: i,
  chart,
  ...(i % 2 && { gauge: { stitches: 21.5, rows: 30 }, progress: { row: 1, times: 2, done: 9 } }),
}))
const motifs = [
  { id: 'm', name: 'Micio', art: ['x.', '.x'] },
  { id: 'n', name: 'Fiore', art: ['a.', 'ba'], yarns: ['#b8233f', '#d9a02c'] },
]

const patterns = LIBRARY.slice(-2).map(({ chart, id, name }) => ({ id, name, color: '#7d9a78', chart }))

it('brings everything back', () => {
  const data = JSON.parse(toBackup(projects, motifs, patterns))
  expect(isBackup(data)).toBe(true)
  expect(readBackup(data)).toEqual({ projects, motifs, patterns })
  // Without own patterns the file still opens in the previous version of the app.
  const old = JSON.parse(toBackup(projects, motifs, []))
  expect(old.schemaVersion).toBe(2)
  expect(readBackup(old).patterns).toEqual([])
})

it('a recipe carries the gauge but not the place reached', () => {
  const p = projects[1]!
  expect(fromRecipe(toRecipe(p))).toEqual({ name: p.name, color: p.color, chart: p.chart, gauge: p.gauge })
})

it.each([
  ['a broken project', { projects: [{ id: 'a', updatedAt: 1, recipe: { rows: [] } }] }],
  ['a broken motif', { motifs: [{ id: 'a', name: 'a', art: ['x', 'xx'] }] }],
  ['a motif without its yarns', { motifs: [{ id: 'a', name: 'a', art: ['ab'], yarns: ['#000000'] }] }],
  ['negative progress', { projects: [{ id: 'a', updatedAt: 1, progress: { row: -1, times: 1, done: 0 }, recipe: JSON.parse(toRecipe(projects[0]!)) }] }],
  ['a newer version', { schemaVersion: 4 }],
  ['a broken pattern', { patterns: [{ id: 'a', recipe: { rows: [] } }] }],
])('rejects %s', (_, change) => {
  expect(() => readBackup({ ...JSON.parse(toBackup(projects, motifs, patterns)), ...change })).toThrow(RecipeError)
})
