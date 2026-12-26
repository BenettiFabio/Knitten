import { describe, expect, it } from 'vitest'
import { chartWidth, createChart, fillRect, isColorwork, placeStitch, resize, validate, type Chart } from './chart'
import { copyArea, cropChart, mirrorArea, pasteClip } from './clip'
import { CROCHET_LIBRARY } from './crochet-library'
import { garment, garmentKinds, planFor } from './garment'
import { castOnText, turningChains, writeInstructions } from './instructions'
import { LIBRARY } from './library'
import { CROCHET_STITCHES, fitsCraft, STITCHES } from './stitches'
import { yarnPerStitch } from './yarn'
import { fromLink, toLink } from '../storage/link'
import { fromRecipe, toRecipe } from '../storage/recipe'

const pattern = (id: string) => CROCHET_LIBRARY.find((p) => p.id === id)!.chart
const all = (chart: Chart) => ({ row: 0, col: 0, width: chartWidth(chart), height: chart.rows.length })

describe('crochet', () => {
  it('has patterns that can be worked, and repeated in height', () => {
    for (const { id, chart } of CROCHET_LIBRARY) {
      expect(validate({ ...chart, rows: [...chart.rows, ...chart.rows] }), id).toEqual([])
      expect(chart.rows.every((r) => r.length === chartWidth(chart)), id).toBe(true)
    }
  })

  it('explains every stitch, also when worked from the back', () => {
    for (const { id, width } of CROCHET_STITCHES) {
      let chart = createChart(width, 2, 'flat', 'crochet')
      for (const row of [0, 1]) chart = placeStitch(chart, row, 0, id)
      const { rows, glossary } = writeInstructions(chart)
      for (const text of [...rows.map((r) => r.text), ...glossary.map((g) => `${g.name} ${g.how}`)]) expect(text, id).not.toMatch(/undefined|NaN/)
      if (!['sc', 'none'].includes(id)) expect(glossary.length, id).toBeGreaterThan(0)
    }
  })

  it('counts the chains to begin and to climb', () => {
    expect(castOnText(createChart(20, 2, 'flat', 'crochet'))).toBe('Avvia 21 catenelle: 20 per le maglie e 1 per salire. Comincia nella 2ª catenella dall’uncinetto.')
    expect(castOnText(pattern('c-dc'), 20)).toContain('Comincia nella 4ª')
    expect(castOnText(createChart(20, 2))).toBe('Avvia 20 maglie.')
    expect(turningChains(pattern('c-mixed'), 1)).toBe(3)
    expect(turningChains(LIBRARY[0]!.chart, 0)).toBe(0)
    expect(writeInstructions(pattern('c-mixed')).rows[1]!.text).toBe('3 catenelle, 1 maglia alta.')
  })

  it('turns raised stitches over on return rows, not in the round', () => {
    const chart = pattern('c-rib')
    const [first, second] = writeInstructions(chart).rows
    expect(first!.text).toBe('2 maglie alte in rilievo dietro, 2 maglie alte in rilievo davanti.')
    expect(second!.text).toBe('3 catenelle, 2 maglie alte in rilievo dietro, 2 maglie alte in rilievo davanti.')
    // The ridges are always made in the far strand.
    expect(writeInstructions(pattern('c-ridges')).rows.every((r) => r.text.includes('filo dietro'))).toBe(true)
    expect(writeInstructions({ ...pattern('c-ridges'), construction: 'round' }).rows[1]!.text).toContain('filo davanti')
  })

  it('never lets knitting stitches in while editing', () => {
    let chart = createChart(8, 4, 'flat', 'crochet')
    chart = placeStitch(chart, 1, 1, 'shell')
    chart = placeStitch(chart, 1, 3, 'dc')
    chart = resize(fillRect(chart, { row: 2, col: 0 }, { row: 2, col: 7 }, 'vst'), 5, 6)
    const edited = [chart, cropChart(chart, { row: 0, col: 1, width: 3, height: 5 }), mirrorArea(chart, all(chart)), pasteClip(chart, copyArea(LIBRARY[0]!.chart, all(LIBRARY[0]!.chart)), { row: 0, col: 0 })]
    for (const c of edited) {
      expect(c.craft).toBe('crochet')
      expect(c.rows.flat().every((id) => fitsCraft(id, 'crochet'))).toBe(true)
    }
    expect(STITCHES.filter((s) => s.id !== 'none').every((s) => !fitsCraft(s.id, 'crochet'))).toBe(true)
  })

  it('moves only the picture between knitting and crochet', () => {
    const cat = CROCHET_LIBRARY.find((p) => p.id === 'c-cats')!.chart
    const knitted = pasteClip(createChart(30, 30), copyArea(cat, all(cat)), { row: 0, col: 0 })
    expect(knitted.rows.flat().every((id) => id === 'k')).toBe(true)
    expect(isColorwork(knitted)).toBe(true)
  })

  it('travels in recipes and links, and refuses a mix of the two', async () => {
    for (const { chart, name } of CROCHET_LIBRARY) {
      const project = { id: 'x', updatedAt: 1, name, color: '#d4708f', chart }
      expect(fromRecipe(toRecipe(project)).chart).toEqual(chart)
      expect((await fromLink(await toLink(project, false, 'https://example.org/')))!.recipe.chart).toEqual(chart)
    }
    const mixed = JSON.parse(toRecipe({ id: 'x', updatedAt: 1, name: 'x', color: '#d4708f', chart: pattern('c-sc') })) as Record<string, unknown>
    expect(mixed.schemaVersion).toBe(3)
    expect(() => fromRecipe(JSON.stringify({ ...mixed, craft: undefined }))).toThrow()
    expect(() => fromRecipe(JSON.stringify({ ...mixed, rows: [['k']] }))).toThrow()
  })

  it('makes flat pieces only, and shares the yarn by height', () => {
    const chart = pattern('c-dc')
    expect(garmentKinds(chart)).toEqual(['rectangle'])
    expect(planFor(chart, { kind: 'socks', sizes: {} }).kind).toBe('rectangle')
    const { pieces } = garment(chart, { stitches: 16, rows: 9 }, { kind: 'rectangle', sizes: { width: 25, length: 100 } })
    expect(pieces[0]!.steps[0]).toContain('Avvia 43 catenelle')
    expect(pieces[0]!.steps.join(' ')).toContain('90 righe')
    expect(yarnPerStitch(chart)).toEqual([1])
  })
})
