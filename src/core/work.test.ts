import { describe, expect, it } from 'vitest'
import { COVERED, createChart, isWrongSide, paintColor, placeStitch, rowCounts, tile, type Chart } from './chart'
import { piece } from './gauge'
import { fold, rowInstructions, rowText, workedFromBehind, writeInstructions } from './instructions'
import { LIBRARY } from './library'
import { nextRow, onWrongSide, placeIn, previousRow, START } from './progress'
import { stitch, STITCHES } from './stitches'

const flat = (...rows: string[]): Chart => ({ construction: 'flat', rows: rows.map((r) => r.split(' ')) })
const text = (c: Chart, row = 0) => rowText(c, rowInstructions(c, row))

describe('written rows', () => {
  it('reads right-side rows from the right, and turns return rows over', () => {
    const c = flat('k k p yo k2tog', 'k k p yo k2tog')
    expect(text(c, 0)).toBe('2 insieme a diritto, 1 gettato, 1 rovescio, 2 diritti')
    expect(text(c, 1)).toBe('2 rovesci, 1 diritto, 1 gettato, 2 insieme a rovescio')
    expect(text({ ...c, construction: 'round' }, 1)).toBe(text(c, 0))
  })
  it('folds what repeats', () => {
    expect(text(flat('p p k k p p k k p p k k'))).toBe('*2 diritti, 2 rovesci* per 3 volte')
    expect(text(flat('k k2tog k2tog k2tog'))).toBe('2 insieme a diritto per 3 volte, 1 diritto')
  })
  it('names the yarn only in colourwork', () => {
    const c = paintColor({ ...createChart(4, 1), accents: ['#000000'] }, { row: 0, col: 0 }, { row: 0, col: 2 }, 1)
    expect(text(c)).toBe('1 diritto (filo 1), 3 diritti (filo 2)')
  })
  it('sets the repeat apart, unless a cable crosses its edge', () => {
    const c: Chart = { ...flat('p k k p p p', 'p k k p p p'), repeat: { row: 0, col: 1, width: 3, height: 2 } }
    expect(text(c, 0)).toBe('2 rovesci, [1 rovescio, 2 diritti], 1 rovescio')
    expect(text(c, 1)).toBe('1 diritto, [2 rovesci, 1 diritto], 2 diritti')
    expect(rowInstructions(placeStitch(c, 0, 0, '1/1 RC'), 0).repeat).toBeNull()
  })
  it('says the same as the chart, for every library pattern', () => {
    const back = new Map(STITCHES.map((s) => [workedFromBehind(s.id), s.id]))
    // Each stitch has its own way from behind, so the reading can be undone.
    expect(back.size).toBe(STITCHES.length)
    for (const { chart, id } of LIBRARY) {
      const c = tile(chart, 2, 1)
      c.rows.forEach((row, r) => {
        const wrong = isWrongSide(c, r)
        const worked = rowInstructions(c, r).before.flatMap((g) => Array.from({ length: g.times }, () => g.steps.flatMap((s) => Array<string>(s.count).fill(s.id))).flat())
        const seen = wrong ? worked.map((s) => back.get(s)!) : worked.reverse()
        expect(seen.flatMap((s) => [s, ...Array<string>(stitch(s).width - 1).fill(COVERED)]), `${id} ${r}`).toEqual(row.filter((s) => s !== 'none'))
      })
    }
  })
  it('explains every stitch, from both sides', () => {
    for (const s of STITCHES) {
      if (s.id === 'none') continue
      const row = [s.id, ...Array<string>(s.width - 1).fill(COVERED)]
      const { rows, glossary } = writeInstructions({ construction: 'flat', rows: [row, row] })
      for (const v of [...rows.map((r) => r.text), ...glossary.flatMap((g) => [g.name, g.how])]) expect(v).not.toMatch(/undefined|\/ws/)
      expect(glossary.every((g) => g.how)).toBe(true)
    }
  })
  it('tells how to work a crossing', () => {
    const how = (id: string) => writeInstructions({ construction: 'flat', rows: [[id, ...Array<string>(stitch(id).width - 1).fill(COVERED)]] }).glossary[0]!.how
    expect(how('2/1 RPC')).toBe('metti 1 maglia in sospeso dietro al lavoro, lavora 2 diritti, poi 1 rovescio dal ferro ausiliario.')
    expect(how('2/1 LPC')).toBe('metti 2 maglie in sospeso davanti al lavoro, lavora 1 rovescio, poi 2 diritti dal ferro ausiliario.')
  })
  it('refers back to equal rows and counts stitches when they change', () => {
    const { castOn, rows } = writeInstructions(flat('p k', 'p k', 'p k', 'k k1fb'))
    expect(castOn).toBe(2)
    expect(rows.map((r) => r.text)).toEqual(['1 diritto, 1 rovescio.', '1 diritto, 1 rovescio.', 'come il ferro 1.', '1 rovescio, aumento davanti e dietro a rovescio (3 maglie).'])
  })
  it('folding never loses a step', () => {
    for (let seed = 1; seed < 200; seed++) {
      const steps = Array.from({ length: 12 }, (_, i) => ({ id: 'kp'[(seed >> i % 5) & 1]!, count: 1 + ((seed * i) % 2), color: 0 }))
      expect(fold(steps).flatMap((g) => Array.from({ length: g.times }, () => g.steps).flat())).toEqual(steps)
    }
  })
})

describe('row counter', () => {
  const c = createChart(4, 6)
  it('repeats the frame, then goes on', () => {
    const framed = { ...c, repeat: { row: 1, col: 0, width: 4, height: 2 } }
    let p = START
    for (const again of [true, true, true, true, false]) p = nextRow(framed, p, again)
    expect(p).toEqual({ row: 3, times: 2, done: 5 })
    for (let i = 0; i < 3; i++) p = previousRow(framed, p)
    expect(p).toEqual({ row: 2, times: 1, done: 2 })
  })
  it('stops at both ends', () => {
    expect(previousRow(c, START)).toEqual(START)
    const top = { row: 5, times: 1, done: 5 }
    expect(nextRow(c, top, false)).toEqual(top)
    expect(nextRow(c, top, true)).toEqual({ row: 0, times: 2, done: 6 })
  })
  it('swaps sides when an odd number of rows is repeated', () => {
    const odd = createChart(4, 3)
    expect([1, 2, 3].map((times) => onWrongSide(odd, { row: 0, times, done: 0 }))).toEqual([false, true, false])
    expect(onWrongSide({ ...odd, construction: 'round' }, { row: 0, times: 2, done: 3 })).toBe(false)
  })
  it('stays inside a chart made shorter', () => expect(placeIn(c, { row: 20, times: 2, done: 30 }).row).toBe(5))
})

it('sizes a piece in whole repeats plus edges', () => {
  const chart = { ...createChart(14, 10), repeat: { row: 1, col: 2, width: 10, height: 8 } }
  const { across, up } = piece(chart, { stitches: 20, rows: 30 }, 40, 50)
  expect(across).toEqual({ repeats: 8, edge: 4, unit: 10, total: 84 })
  expect(up).toEqual({ repeats: 19, edge: 2, unit: 8, total: 154 })
  expect(rowCounts(chart.rows[0]!).consumes).toBe(14)
})
