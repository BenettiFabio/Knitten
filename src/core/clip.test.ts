import { describe, expect, it } from 'vitest'
import { advise } from './advice'
import { COLOR_LIMIT, addYarn, createChart, paintColor, placeStitch, resize, validate, type Chart } from './chart'
import { areaBetween, clipAsChart, copyArea, cropChart, moveArea, shiftArea, wholeStitches, mirrorArea, mirrorClip, mirrorStitch, motifFromArea, pasteClip } from './clip'
import { rowFloats } from './floats'
import { LIBRARY } from './library'
import { stampMotif } from './motifs'
import { STITCHES, stitch } from './stitches'

const cell = (row: number, col: number) => ({ row, col })
const whole = (c: Chart) => areaBetween(c, cell(0, 0), cell(999, 999))!
const plain = ({ rows, colors, accents }: Chart) => ({ rows, colors, accents })
const cable = placeStitch(createChart(6, 1), 0, 1, '2/2 RC')

describe('copy and paste', () => {
  it('drops cables cut by the edge of the area', () => {
    expect(copyArea(cable, { row: 0, col: 0, width: 3, height: 1 }).rows).toEqual([['k', 'k', 'k']])
    expect(copyArea(cable, { row: 0, col: 2, width: 4, height: 1 }).rows).toEqual([['k', 'k', 'k', 'k']])
  })
  it('leaves out what falls outside, never half a cable', () => {
    const clip = copyArea(cable, whole(cable))
    const base = placeStitch(createChart(6, 1), 0, 5, 'p')
    expect(pasteClip(base, clip, cell(0, 3)).rows).toEqual([['k', 'k', 'k', 'k', 'k', 'k']])
    expect(pasteClip(base, clip, cell(0, -2)).rows).toEqual([['k', 'k', 'k', 'k', 'k', 'p']])
    expect(pasteClip(base, clip, cell(3, 0)).rows).toEqual(base.rows)
  })
  it('brings missing yarns along and reuses equal ones', () => {
    const source = paintColor(addYarn(addYarn(createChart(2, 1), '#111111'), '#222222'), cell(0, 1), cell(0, 1), 2)
    const clip = copyArea(source, whole(source))
    const pasted = pasteClip(addYarn(createChart(2, 1), '#333333'), clip, cell(0, 0))
    expect(pasted.accents).toEqual(['#333333', '#222222'])
    expect(pasted.colors).toEqual([[0, 2]])
    expect(pasteClip(pasted, clip, cell(0, 0)).accents).toHaveLength(2)
  })
})

describe('move', () => {
  const area = { row: 0, col: 1, width: 4, height: 1 }
  it('takes stitches and colours along and leaves plain cells', () => {
    // Two yarns of the same colour must stay apart.
    const base = placeStitch({ ...createChart(7, 2), accents: ['#111111', '#111111'] }, 0, 1, '2/2 RC')
    const moved = moveArea(paintColor(base, cell(0, 2), cell(0, 2), 2), area, cell(1, 3))
    expect(moved.rows).toEqual([Array(7).fill('k'), ['k', 'k', 'k', '2/2 RC', '<', '<', '<']])
    expect(moved.colors).toEqual([Array(7).fill(0), [0, 0, 0, 0, 2, 0, 0]])
    expect(moved.accents).toEqual(base.accents)
  })
  it('can land on part of where it was, and stops at the edges', () => {
    expect(moveArea(cable, area, cell(0, 2)).rows).toEqual([['k', 'k', '2/2 RC', '<', '<', '<']])
    expect(moveArea(cable, area, area)).toBe(cable)
    expect(shiftArea(cable, area, 5, -9)).toEqual({ ...area, row: 0, col: 0 })
    expect(shiftArea(cable, area, 0, 9).col).toBe(2)
  })
  it('never cuts a cable at the side of the area', () => {
    expect(wholeStitches(cable, { row: 0, col: 2, width: 1, height: 1 })).toEqual(area)
    // Reaching the first cable uncovers another one on the row above.
    const steps = placeStitch(placeStitch(createChart(8, 2), 0, 0, '2/2 RC'), 1, 3, '2/2 LC')
    expect(wholeStitches(steps, { row: 0, col: 2, width: 1, height: 2 })).toEqual({ row: 0, col: 0, width: 7, height: 2 })
  })
})

describe('mirror', () => {
  it('pairs every leaning stitch with an existing one of the same size', () => {
    for (const s of STITCHES) {
      const other = stitch(mirrorStitch(s.id))
      expect(mirrorStitch(other.id)).toBe(s.id)
      expect([other.width, other.consumes, other.produces]).toEqual([s.width, s.consumes, s.produces])
      if (s.lean === 'left' || s.lean === 'right') expect(other.lean, s.id).toBe(s.lean === 'left' ? 'right' : 'left')
    }
  })
  it.each(LIBRARY.map((p) => [p.name, p.chart] as const))('%s: twice gives the original and stays workable', (_, chart) => {
    const clip = copyArea(chart, whole(chart))
    expect(mirrorClip(mirrorClip(clip))).toEqual(clip)
    expect(validate(clipAsChart(mirrorClip(clip)))).toEqual([])
    expect(plain(mirrorArea(chart, whole(chart)))).toMatchObject({ rows: mirrorClip(clip).rows, colors: mirrorClip(clip).colors })
  })
})

describe('own motifs and repeats', () => {
  const yarn = addYarn(createChart(6, 5), '#111111')
  it('turns coloured cells into a motif that stamps back the same', () => {
    const drawn = paintColor(paintColor(yarn, cell(1, 2), cell(1, 4), 1), cell(2, 2), cell(2, 2), 1)
    const motif = motifFromArea(drawn, whole(drawn))!
    expect(motif.art).toEqual(['x..', 'xxx'])
    expect(stampMotif(yarn, { id: '', name: '', ...motif }, 1, 2, 1).colors).toEqual(drawn.colors)
    expect(motifFromArea(yarn, whole(yarn))).toBeNull()
  })
  it('a motif with several yarns brings them along', () => {
    const accents = ['#b8233f', '#d9a02c', '#7d9a78']
    const drawn: Chart = { ...createChart(3, 2), accents, colors: [[3, 0, 1], [0, 3, 0]] }
    const motif = { id: '', name: '', ...motifFromArea(drawn, whole(drawn))! }
    expect(motif).toMatchObject({ art: ['.b.', 'b.a'], yarns: ['#b8233f', '#7d9a78'] })
    const stamped = stampMotif({ ...createChart(3, 2), accents: ['#7d9a78'] }, motif, 0, 0, 1)
    expect(stamped.accents).toEqual(['#7d9a78', '#b8233f'])
    expect(stamped.colors).toEqual([[1, 0, 2], [0, 1, 0]])
    // With no room for more yarns, the closest one is used.
    const full = { ...createChart(3, 2), accents: Array.from({ length: COLOR_LIMIT - 1 }, (_, i) => `#0000${(i + 10).toString(16).padStart(2, '0')}`) }
    expect(stampMotif({ ...full, accents: [...full.accents.slice(1), '#b0203a'] }, motif, 0, 0, 1).colors![0]![2]).toBe(COLOR_LIMIT - 1)
  })
  it('crops one repeat, and the frame follows a resize', () => {
    const c: Chart = { ...placeStitch(createChart(6, 3), 1, 2, 'p'), repeat: { row: 1, col: 2, width: 2, height: 2 } }
    expect(cropChart(c, c.repeat!).rows).toEqual([['p', 'k'], ['k', 'k']])
    expect(resize(c, 8, 3).repeat!.col).toBe(4)
    expect(resize(c, 3, 3).repeat).toBeUndefined()
    expect(resize(c, 6, 2).repeat).toBeUndefined()
  })
})

describe('strands on the back', () => {
  const base = { ...createChart(8, 1), accents: ['#111111'] }
  const drawn = (cols: number[], chart: Chart = base) => cols.reduce((c, col) => paintColor(c, cell(0, col), cell(0, col), 1), chart)
  it('join stitches of the same yarn, across repeats too', () => {
    const c = drawn([2, 5])
    const inside = [{ from: 1, to: 3, color: 0, length: 1 }, { from: 2, to: 5, color: 1, length: 2 }, { from: 4, to: 6, color: 0, length: 1 }]
    expect(rowFloats(c, 0)).toEqual(inside)
    expect(rowFloats(c, 0, true)).toEqual([...inside, { from: 5, to: 10, color: 1, length: 4 }])
  })
  it('a lone stitch reaches the next repeat, a single yarn leaves nothing', () => {
    expect(rowFloats(drawn([3]), 0, true)).toContainEqual({ from: 3, to: 11, color: 1, length: 7 })
    expect(rowFloats(base, 0, true)).toEqual([])
  })
  it('does not count cells without a stitch', () => {
    const c = drawn([2, 5], placeStitch(base, 0, 3, 'none'))
    expect(rowFloats(c, 0).find((f) => f.color === 1)!.length).toBe(1)
  })
})

describe('colourwork advice', () => {
  const base = addYarn(addYarn(createChart(12, 2), '#111111'), '#222222')
  it('finds the longest strand on the back', () => {
    const five = paintColor(paintColor(base, cell(0, 0), cell(0, 0), 1), cell(0, 6), cell(0, 6), 1)
    expect(advise(five).floats).toBeNull()
    const long = paintColor(paintColor(base, cell(1, 0), cell(1, 0), 1), cell(1, 9), cell(1, 9), 1)
    expect(advise(long).floats).toEqual({ rows: 1, longest: 8, row: 1 })
  })
  it('counts rows with more than two yarns and ignores single-colour charts', () => {
    const three = paintColor(paintColor(base, cell(0, 0), cell(0, 0), 1), cell(0, 1), cell(0, 1), 2)
    expect(advise(three).crowded).toEqual({ rows: 1, row: 0 })
    expect(advise(base)).toEqual({ floats: null, crowded: null })
  })
})
