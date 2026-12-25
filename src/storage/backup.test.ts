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
const motifs = [{ id: 'm', name: 'Micio', art: ['x.', '.x'] }]

it('brings everything back', () => {
  const data = JSON.parse(toBackup(projects, motifs))
  expect(isBackup(data)).toBe(true)
  expect(readBackup(data)).toEqual({ projects, motifs })
})

it('a recipe carries the gauge but not the place reached', () => {
  const p = projects[1]!
  expect(fromRecipe(toRecipe(p))).toEqual({ name: p.name, color: p.color, chart: p.chart, gauge: p.gauge })
})

it.each([
  ['a broken project', { projects: [{ id: 'a', updatedAt: 1, recipe: { rows: [] } }] }],
  ['a broken motif', { motifs: [{ id: 'a', name: 'a', art: ['x', 'xx'] }] }],
  ['negative progress', { projects: [{ id: 'a', updatedAt: 1, progress: { row: -1, times: 1, done: 0 }, recipe: JSON.parse(toRecipe(projects[0]!)) }] }],
  ['a newer version', { schemaVersion: 2 }],
])('rejects %s', (_, change) => {
  expect(() => readBackup({ ...JSON.parse(toBackup(projects, motifs)), ...change })).toThrow(RecipeError)
})
