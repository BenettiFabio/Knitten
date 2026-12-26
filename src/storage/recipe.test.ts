import { expect, it } from 'vitest'
import { LIBRARY } from '../core/library'
import { fromRecipe, RecipeError, toRecipe } from './recipe'

const project = { id: '1', name: 'Sciarpa', color: '#d4708f', updatedAt: 0, chart: LIBRARY.at(-1)!.chart }

it('survives a round trip for every library pattern', () => {
  for (const { chart } of LIBRARY) {
    expect(fromRecipe(toRecipe({ ...project, chart }))).toEqual({ name: 'Sciarpa', color: '#d4708f', chart })
  }
})

it('keeps the repeat frame', () => {
  const chart = { ...project.chart, repeat: { row: 1, col: 2, width: 3, height: 4 } }
  expect(fromRecipe(toRecipe({ ...project, chart })).chart).toEqual(chart)
})

const broken = (change: object) => JSON.stringify({ ...JSON.parse(toRecipe(project)), ...change })

it.each([
  ['not JSON', 'ciao'],
  ['null', 'null'],
  ['unknown stitch', broken({ rows: [['boh']] })],
  ['truncated cable', broken({ rows: [['2/2 RC', '<', '<']] })],
  ['orphan covered cell', broken({ rows: [['<', 'k']] })],
  ['uneven rows', broken({ rows: [['k'], ['k', 'k']] })],
  ['repeat outside the chart', broken({ rows: [['k']], repeat: { row: 0, col: 0, width: 2, height: 1 } })],
  ['too large', broken({ rows: [Array(500).fill('k')] })],
  ['bad colour', broken({ yarnColor: 'url(x)' })],
  ['newer version', broken({ schemaVersion: 4 })],
  ['colour without a yarn', broken({ rows: [['k']], accents: ['#000000'], colors: [[2]] })],
  ['colours that do not match the rows', broken({ rows: [['k', 'k']], accents: ['#000000'], colors: [[1]] })],
])('rejects %s', (_, text) => expect(() => fromRecipe(text)).toThrow(RecipeError))
