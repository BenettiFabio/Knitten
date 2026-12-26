import { describe, expect, it } from 'vitest'
import { addYarn, changeYarn, COLOR_LIMIT, COVERED, chartWidth, colorAt, createChart, isColorwork, paintColor, removeYarn, fillRect, placeStitch, resize, stitchesInRow, tile, validate } from './chart'
import { LIBRARY } from './library'
import { MOTIFS, stampMotif } from './motifs'
import { STITCHES } from './stitches'
import { fabricLoops } from './topology'

const wellFormed = (row: string[]) =>
  stitchesInRow(row).reduce((n, s) => n + s.stitch.width, 0) === row.length && row[0] !== COVERED

describe('stitches', () => {
  it('has unique ids', () => expect(new Set(STITCHES.map((s) => s.id)).size).toBe(STITCHES.length))
})

describe('editing', () => {
  it('dissolves a cable when one of its cells is overwritten', () => {
    const c = placeStitch(createChart(6, 1), 0, 1, '2/2 RC')
    expect(c.rows[0]).toEqual(['k', '2/2 RC', '<', '<', '<', 'k'])
    expect(placeStitch(c, 0, 3, 'p').rows[0]).toEqual(['k', 'k', 'k', 'p', 'k', 'k'])
  })
  it('shifts a wide stitch back inside and ignores one that cannot fit', () => {
    expect(placeStitch(createChart(4, 1), 0, 3, '1/1 LC').rows[0]).toEqual(['k', 'k', '1/1 LC', '<'])
    const small = createChart(3, 1)
    expect(placeStitch(small, 0, 0, '2/2 LC')).toBe(small)
  })
  it('overlapping cables leave a well-formed row', () => {
    const c = placeStitch(placeStitch(createChart(8, 1), 0, 0, '2/2 RC'), 0, 2, '3/3 LC')
    expect(c.rows[0]).toEqual(['k', 'k', '3/3 LC', '<', '<', '<', '<', '<'])
  })
  it('fills an area with whole wide stitches only', () => {
    const c = fillRect(createChart(6, 2), { row: 1, col: 4 }, { row: 0, col: 0 }, '1/1 RC')
    for (const r of c.rows) expect(r).toEqual(['1/1 RC', '<', '1/1 RC', '<', 'k', 'k'])
  })
  it('resizes from the left and top without cutting a cable in half', () => {
    const c = resize(placeStitch(createChart(4, 1), 0, 0, '2/2 RC'), 3, 2)
    expect(c.rows).toEqual([['k', 'k', 'k'], ['k', 'k', 'k']])
  })
})

describe('validation', () => {
  it('accepts a balanced lace row and flags an unbalanced one', () => {
    const base = placeStitch(createChart(4, 3), 1, 1, 'yo')
    expect(validate(base).map((i) => i.row)).toEqual([1])
    const balanced = placeStitch({ ...base, construction: 'round' }, 1, 2, 'k2tog')
    expect(validate(balanced)).toEqual([])
  })
  it('does not count "no stitch" cells', () => {
    let c = createChart(3, 2)
    c = placeStitch(c, 1, 0, 'k2tog')
    c = placeStitch(c, 1, 1, 'none')
    expect(validate(c)).toEqual([])
  })
  it('warns about cables on wrong-side rows only when working flat', () => {
    const c = placeStitch(createChart(4, 2), 1, 0, '2/2 RC')
    expect(validate(c)).toHaveLength(1)
    expect(validate({ ...c, construction: 'round' })).toEqual([])
  })
})

describe('motifs', () => {
  it('are whole rectangles without empty edges', () => {
    expect(new Set(MOTIFS.map((m) => m.id)).size).toBe(MOTIFS.length)
    expect(new Set(MOTIFS.map((m) => m.name)).size).toBe(MOTIFS.length)
    for (const { id, art, yarns = [], group } of MOTIFS) {
      expect(group, id).toBeDefined()
      expect(new Set(art.map((r) => r.length)).size, id).toBe(1)
      expect(new Set(art.join('').replaceAll('.', '')).size, id).toBe(yarns.length || 1)
      expect([art[0], art.at(-1)].every((r) => /[^.]/.test(r!)), id).toBe(true)
    }
  })
})

describe('library', () => {
  it.each(LIBRARY.map((p) => [p.name, p] as const))('%s is workable and repeats', (_, p) => {
    const w = chartWidth(p.chart)
    for (const r of p.chart.rows) {
      expect(r).toHaveLength(w)
      expect(wellFormed(r)).toBe(true)
    }
    expect(validate(tile(p.chart, 2, 2))).toEqual([])
  })
})

describe('topology', () => {
  it('leans cable strands the right way', () => {
    const right = fabricLoops(placeStitch(createChart(4, 2), 1, 0, '2/2 RC')).rows[1]!
    expect(right.map((l) => l.parents[0])).toEqual([2, 3, 0, 1])
    expect(right.map((l) => l.layer)).toEqual([0, 0, 1, 1])
    const left = fabricLoops(placeStitch(createChart(3, 2), 1, 0, '2/1 LPC')).rows[1]!
    expect(left.map((l) => l.parents[0])).toEqual([1, 2, 0])
    expect(left.map((l) => l.purl)).toEqual([false, false, true])
  })
  it('puts the leaning stitch of a decrease on top', () => {
    const at = (id: string) => fabricLoops(placeStitch(createChart(3, 2), 1, 0, id)).rows[1]![0]!.parents
    expect(at('k2tog').at(-1)).toBe(0)
    expect(at('ssk').at(-1)).toBe(1)
    expect(at('s2kp2').at(-1)).toBe(1)
  })
  it('keeps loops in order and inside the piece for every library pattern', () => {
    for (const p of LIBRARY) {
      const { rows, width } = fabricLoops(p.chart)
      for (const row of rows) {
        row.forEach((l, i) => {
          expect(Number.isFinite(l.x)).toBe(true)
          if (i) expect(l.x).toBeGreaterThan(row[i - 1]!.x)
        })
        expect(row[0]!.x).toBeGreaterThan(-1)
        expect(row.at(-1)!.x).toBeLessThan(width + 1)
      }
    }
  })
})

describe('colours', () => {
  const two = addYarn(addYarn(createChart(4, 3), '#111111'), '#222222')
  const cell = (row: number, col: number) => ({ row, col })

  it('paints several yarns on one row without touching the stitches', () => {
    let c = paintColor(two, cell(1, 0), cell(1, 1), 1)
    c = paintColor(c, cell(1, 3), cell(1, 3), 2)
    expect(c.colors![1]).toEqual([1, 1, 0, 2])
    expect(c.rows).toEqual(two.rows)
    expect(paintColor(c, cell(1, 0), cell(1, 0), 1)).toBe(c)
  })
  it('keeps colours in place when stitches change or the chart is resized', () => {
    const c = paintColor(two, cell(0, 3), cell(0, 3), 2)
    expect(colorAt(placeStitch(c, 0, 0, '2/2 RC'), 0, 3)).toBe(2)
    expect(resize(c, 6, 4).colors![0]).toEqual([0, 0, 0, 0, 0, 2])
    expect(resize(c, 2, 1).colors).toEqual([[0, 2]])
  })
  it('gives stitches back to the main yarn when their yarn is removed', () => {
    const c = paintColor(paintColor(two, cell(0, 0), cell(0, 0), 1), cell(0, 1), cell(0, 1), 2)
    const less = removeYarn(c, 1)
    expect(less.accents).toEqual(['#222222'])
    expect(less.colors![0]).toEqual([0, 1, 0, 0])
    expect(changeYarn(less, 1, '#333333').accents).toEqual(['#333333'])
  })
  it('stops at the yarn limit', () => {
    let c = createChart(1, 1)
    for (let i = 0; i < 20; i++) c = addYarn(c, '#000000')
    expect(c.accents).toHaveLength(COLOR_LIMIT - 1)
  })
  it('stamps motifs the right way up, mirrored and cut at the edges', () => {
    const m = { id: 't', name: 't', art: ['x..', 'xx.'] }
    expect(stampMotif(two, m, 0, 0, 1).colors!.slice(0, 2)).toEqual([[1, 1, 0, 0], [1, 0, 0, 0]])
    expect(stampMotif(two, m, 0, 0, 1, true).colors!.slice(0, 2)).toEqual([[0, 1, 1, 0], [0, 0, 1, 0]])
    expect(stampMotif(two, m, 0, -1, 1).colors![0]).toEqual([1, 0, 0, 0])
  })
  it('has motifs with rows of equal width', () => {
    for (const m of MOTIFS) expect(new Set(m.art.map((l) => l.length)).size, m.name).toBe(1)
  })
  it('passes yarns on to the fabric', () => {
    const c = paintColor(two, cell(1, 2), cell(1, 2), 2)
    expect(fabricLoops(c).rows[1]!.map((l) => l.color)).toEqual([0, 0, 2, 0])
    expect(isColorwork(c)).toBe(true)
    expect(isColorwork(two)).toBe(false)
  })
})
