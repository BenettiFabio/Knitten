import { describe, expect, it } from 'vitest'
import { COVERED, createChart, paintColor, placeStitch, stitchesInRow, validate, type Cell, type Chart } from './chart'
import { LIBRARY } from './library'
import { addHole, isHole, removeHole, traceShape } from './shapes'

const line = (from: Cell, to: Cell): Cell[] => [from, to]
const wellFormed = (chart: Chart) =>
  chart.rows.every((row) => row[0] !== COVERED && stitchesInRow(row).reduce((n, s) => n + s.stitch.width, 0) === row.length)

describe('holes', () => {
  const plain = createChart(7, 5)
  it('pairs the yarn over with a decrease, behind the drag', () => {
    expect(addHole(plain, { row: 2, col: 3 }).chart.rows[2]!.join(' ')).toBe('k k k yo k2tog k k')
    expect(addHole(plain, { row: 2, col: 3 }, 1).chart.rows[2]!.join(' ')).toBe('k k ssk yo k k k')
    expect(addHole(plain, { row: 2, col: 6 }).chart.rows[2]!.join(' ')).toBe('k k k k k ssk yo')
  })
  it('uses return rows only when working in the round', () => {
    expect(addHole(plain, { row: 3, col: 3 }).chart.rows[2]).toContain('yo')
    expect(addHole({ ...plain, construction: 'round' }, { row: 3, col: 3 }).chart.rows[3]).toContain('yo')
  })
  it('two holes share a double decrease, and either can be closed', () => {
    const one = addHole(plain, { row: 0, col: 2 }).chart
    const two = addHole(one, { row: 0, col: 4 }).chart
    expect(two.rows[0]!.join(' ')).toBe('k k yo s2kp2 yo k k')
    expect(removeHole(two, { row: 0, col: 4 })).toEqual(one)
    expect(removeHole(two, { row: 0, col: 2 }).rows[0]!.join(' ')).toBe('k k k ssk yo k k')
  })
  it('closing a hole restores the ground', () => {
    const purl = { ...plain, rows: plain.rows.map((r) => r.map(() => 'p')) }
    for (const ground of [plain, purl]) {
      for (const toward of [-1, 1]) {
        const open = addHole(ground, { row: 2, col: 3 }, toward).chart
        expect(isHole(open, { row: 3, col: 3 })).toBe(true)
        expect(validate(open)).toEqual([])
        expect(removeHole(open, { row: 3, col: 3 })).toEqual(ground)
      }
    }
  })
  it('explains when there is no room and changes nothing', () => {
    const cramped = placeStitch(createChart(4, 1), 0, 0, '1/1 RC')
    expect(addHole(cramped, { row: 0, col: 1 })).toMatchObject({ chart: cramped, problem: { cells: [{ row: 0, col: 1 }] } })
    expect(addHole(createChart(1, 1), { row: 0, col: 0 }).problem).not.toBeNull()
  })
})

describe('ropes', () => {
  const plain = createChart(16, 16)
  it('draws a straight strand between purl columns', () => {
    const left = traceShape(plain, 'rope', line({ row: 0, col: 6 }, { row: 15, col: 6 }))
    expect(left.problem).toBeNull()
    expect(left.chart.rows.every((r) => r.slice(5, 9).join(' ') === 'p k k p')).toBe(true)
  })
  it('travels both ways, keeps the strand connected and the count even', () => {
    for (const [from, to] of [[2, 11], [11, 2]] as const) {
      const { chart, problem } = traceShape(plain, 'rope', line({ row: 0, col: from }, { row: 15, col: to }))
      expect(problem).toBeNull()
      expect(validate(chart)).toEqual([])
      expect(wellFormed(chart)).toBe(true)
      let pos = from
      chart.rows.forEach((row, r) => {
        const crossing = stitchesInRow(row).find((s) => s.stitch.cable)
        if (crossing) {
          const { back, lean } = crossing.stitch.cable!
          // It picks the strand up exactly where the row below left it.
          expect(crossing.col).toBe(lean === 'right' ? pos : pos - back)
          pos += lean === 'right' ? back : -back
        } else expect(row.slice(pos, pos + 2), `row ${r}`).toEqual(['k', 'k'])
      })
      expect(Math.abs(pos - to)).toBeLessThanOrEqual(1)
    }
  })
  it('gives the same result when drawn from top to bottom', () => {
    const [a, b] = [{ row: 1, col: 3 }, { row: 14, col: 9 }]
    expect(traceShape(plain, 'rope', line(b, a)).chart).toEqual(traceShape(plain, 'rope', line(a, b)).chart)
  })
  it('points out a slope that is too steep', () => {
    const { chart, problem } = traceShape(plain, 'rope', line({ row: 0, col: 0 }, { row: 5, col: 14 }))
    expect(problem!.message).toContain('Troppo inclinata')
    expect(problem!.cells.length).toBeGreaterThan(0)
    expect(validate(chart)).toEqual([])
  })
  it('stops at special stitches and leaves them alone', () => {
    const lace = addHole(plain, { row: 6, col: 5 }).chart
    const { chart, problem } = traceShape(lace, 'rope', line({ row: 0, col: 5 }, { row: 12, col: 5 }))
    expect(problem!.cells.map((c) => c.row)).toEqual([6, 6])
    expect(chart.rows[6]).toEqual(lace.rows[6])
  })
})

describe('braids', () => {
  it('cross on right-side rows, every four', () => {
    for (const row of [0, 1]) {
      const { chart, problem } = traceShape(createChart(8, 16), 'braid-left', line({ row, col: 3 }, { row: 15, col: 3 }))
      expect(problem).toBeNull()
      expect(chart.rows.flatMap((r, i) => (r.includes('2/2 LC') ? [i] : []))).toEqual([2, 6, 10, 14])
      expect(chart.rows[3]!.join(' ')).toBe('k p k k k k p k')
      expect(validate(chart)).toEqual([])
    }
  })
  it('needs some height and width', () => {
    expect(traceShape(createChart(8, 8), 'braid-right', line({ row: 0, col: 3 }, { row: 1, col: 3 })).problem).not.toBeNull()
    expect(traceShape(createChart(3, 8), 'braid-right', line({ row: 0, col: 1 }, { row: 7, col: 1 })).problem).not.toBeNull()
  })
})

it('no gesture ever breaks a chart, whatever is already on it', () => {
  for (const { chart, id } of LIBRARY) {
    const issues = validate(chart).length
    const [h, w] = [chart.rows.length, chart.rows[0]!.length]
    for (let i = 0; i < 40; i++) {
      const a = { row: (i * 7) % h, col: (i * 5) % w }
      const b = { row: (i * 11 + 3) % h, col: (i * 3 + 2) % w }
      const results = [
        addHole(chart, a, (i % 3) - 1).chart,
        ...(['rope', 'braid-left', 'braid-right'] as const).map((s) => traceShape(chart, s, line(a, b)).chart),
      ]
      for (const c of results) {
        expect(wellFormed(c), id).toBe(true)
        expect(validate(c).length, id).toBeLessThanOrEqual(issues)
      }
    }
  }
  const coloured = paintColor({ ...createChart(6, 6), accents: ['#000000'] }, { row: 0, col: 0 }, { row: 5, col: 2 }, 1)
  expect(traceShape(coloured, 'rope', line({ row: 0, col: 2 }, { row: 5, col: 2 })).chart.colors).toEqual(coloured.colors)
})
