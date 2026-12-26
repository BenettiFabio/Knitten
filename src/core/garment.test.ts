import { describe, expect, it } from 'vitest'
import { createChart, paintColor } from './chart'
import { defaultPlan, garment, GARMENTS, stitchesIn, turnHeel, type GarmentKind } from './garment'
import { LIBRARY } from './library'
import { DEFAULT_SWATCH, yarnNeeded, yarnPerStitch } from './yarn'

const gauge = { stitches: 20, rows: 28 }
const plain = createChart(4, 4)
const steps = (g: ReturnType<typeof garment>) => g.pieces.flatMap((p) => p.steps).join('\n')
const numbers = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => Number(m[1]))

describe('garments', () => {
  it('works for every pattern, size and usual gauge, with whole numbers only', () => {
    for (const { chart: flat, id } of LIBRARY) {
      for (const construction of ['flat', 'round'] as const) {
        for (const kind of Object.keys(GARMENTS) as GarmentKind[]) {
          for (const { sizes } of GARMENTS[kind].presets) {
            // Nobody makes socks with chunky yarn.
            for (const g of [gauge, ...(kind === 'socks' ? [] : [{ stitches: 12, rows: 16 }]), { stitches: 30, rows: 42 }]) {
              const made = garment({ ...flat, construction }, g, { kind, sizes })
              expect(made.problem, `${id} ${kind}`).toBeUndefined()
              for (const p of made.pieces) {
                expect(p.steps.join(' ')).not.toMatch(/NaN|undefined|-\d|\d\.\d|Infinity/)
                expect(Number.isInteger(p.stitches) && p.stitches > 0).toBe(true)
              }
            }
          }
        }
      }
    }
  })

  it('a hat loses eight stitches at a time, down to eight', () => {
    const made = garment({ ...plain, construction: 'round' }, gauge, defaultPlan('hat'))
    const [castOn] = numbers(steps(made), /Avvia (\d+)/g)
    // 56 cm less a tenth is 50.4 cm: about 100 stitches.
    expect(castOn).toBe(100)
    const left = numbers(steps(made), /Restano (\d+)/g)
    expect(left[0]).toBe(88)
    left.forEach((n, i) => expect(n).toBe(88 - i * 8))
    expect(left.at(-1)).toBe(8)
    expect(made.pieces[0]!.height).toBeCloseTo(22, 0)
  })

  it('a flat hat keeps two more stitches for the seam', () => {
    const made = garment(plain, gauge, defaultPlan('hat'))
    expect(numbers(steps(made), /Avvia (\d+)/g)).toEqual([100])
    expect(numbers(steps(made), /Restano (\d+)/g).at(-1)).toBe(10)
  })

  it('the parts of a sweater fit together', () => {
    const plan = defaultPlan('sweater')
    const made = garment(plain, gauge, plan)
    const [back, front, sleeve] = made.pieces
    const [castOn] = numbers(back!.steps.join(), /Avvia (\d+)/g)
    // (94 + 10) / 2 = 52 cm: 104 stitches, and a plain chart fits any width.
    expect(castOn).toBe(104)
    const [, a, neck, b] = back!.steps.at(-1)!.match(/: (\d+) .*?, (\d+) .*?, (\d+) /)!.map(Number)
    expect(a! + neck! + b!).toBe(castOn)
    expect(a).toBe(b)
    // Front: the same shoulders are left after the neck.
    const text = front!.steps.join('\n')
    const [side, centre] = [numbers(text, /lavora (\d+) maglie/g)[0]!, numbers(text, /chiudi le (\d+)/g)[0]!]
    const [decreases] = numbers(text, /ogni 2 ferri, (\d+)/g)
    expect(side * 2 + centre).toBe(castOn)
    expect(side - decreases!).toBe(a)
    // Sleeve: increases take it from the cuff to twice the armhole.
    const arm = sleeve!.steps.join('\n')
    const [cuff] = numbers(arm, /Avvia (\d+)/g)
    const pairs = numbers(arm, /ferri, (\d+) volt/g).reduce((x, y) => x + y, 0)
    expect(numbers(arm, /arrivi a (\d+)/g)[0]).toBe(cuff! + pairs * 2)
    expect(sleeve!.width).toBeCloseTo(plan.sizes.armhole! * 2, 0)
    expect(back!.width / 2 + sleeve!.height).toBeCloseTo(plan.sizes.reach!, 0)
  })

  it('turns the heel like the usual tables', () => {
    // Known values for flaps of 24, 28, 30, 32 and 36 stitches.
    expect([24, 28, 30, 32, 36].map((n) => turnHeel(n).stitches)).toEqual([14, 16, 18, 18, 20])
  })

  it('a sock gets back to its stitches after the heel', () => {
    const made = garment({ ...plain, construction: 'round' }, { stitches: 30, rows: 42 }, defaultPlan('socks'))
    const text = steps(made)
    const [n] = numbers(text, /Avvia (\d+)/g)
    expect(n! % 4).toBe(0)
    const [side] = numbers(text, /Riprendi (\d+)/g)
    const [wide] = numbers(text, /ora sono (\d+)/g)
    expect(turnHeel(n! / 2).stitches + side! * 2 + n! / 2).toBe(wide)
    expect(wide! - 2 * numbers(text, /Fallo (\d+)/g)[0]!).toBe(n)
    const [slow, fast] = [numbers(text, /in tutto (\d+)/g)[0]!, numbers(text, /ogni giro, (\d+)/g)[0]!]
    expect(n! - 4 * (slow + fast)).toBe(numbers(text, /restano (\d+)/g).at(-1))
  })

  it('a shawl grows by four stitches every other row', () => {
    const made = garment(plain, gauge, defaultPlan('shawl'))
    const [before] = numbers(steps(made), /hai (\d+)/g)
    const [rows] = numbers(steps(made), /fino a (\d+) ferri/g)
    const [border] = numbers(steps(made), /altri (\d+) ferri/g)
    expect(before).toBe(7 + 2 * rows!)
    expect(numbers(steps(made), /Arrivi a (\d+)/g)).toEqual([7 + 2 * (rows! + border!)])
    expect(made.pieces[0]!.width).toBeCloseTo(160, -1)
  })

  it('explains impossible measures', () => {
    const sizes = defaultPlan('sweater').sizes
    const wrongs: Record<string, number>[] = [{ neck: 40, chest: 60, ease: 0 }, { reach: 30 }, { length: 25 }, { neckDepth: 25 }]
    for (const wrong of wrongs) {
      expect(garment(plain, gauge, { kind: 'sweater', sizes: { ...sizes, ...wrong } }).problem).toBeTruthy()
    }
    expect(garment(plain, gauge, { kind: 'hat', sizes: { head: 56, height: 12, rib: 5 } }).problem).toContain('troppo basso')
  })

  it('centres a motif that is too wide to repeat', () => {
    const picture = (size: number) => paintColor({ ...createChart(size, 50), accents: ['#000000'] }, { row: 0, col: 0 }, { row: 9, col: 9 }, 1)
    expect(steps(garment(picture(50), gauge, defaultPlan('hat')))).not.toContain('centralo')
    expect(steps(garment(picture(70), gauge, defaultPlan('sweater')))).toContain('centralo')
  })
})

describe('yarn', () => {
  it('a piece as big as the swatch weighs like the swatch, plus a tenth', () => {
    const stitches = 30 * 42
    expect(yarnNeeded(plain, gauge, { ...DEFAULT_SWATCH, grams: 20 }, stitches)).toEqual([{ yarn: 0, grams: 22, balls: 1 }])
    expect(yarnNeeded(plain, gauge, { ...DEFAULT_SWATCH, grams: 20 }, stitches * 10)[0]).toMatchObject({ grams: 220, balls: 5 })
  })

  it('counts the strands carried behind, only in rows with more yarns', () => {
    const chart = paintColor({ ...createChart(4, 2), accents: ['#000000', '#ffffff'] }, { row: 0, col: 0 }, { row: 0, col: 1 }, 1)
    // Row 1: two stitches each plus two floats each. Row 2: four plain ones.
    expect(yarnPerStitch(chart).map((v) => Math.round(v * 1000))).toEqual([825, 325, 0])
    expect(yarnNeeded(chart, gauge, DEFAULT_SWATCH, 1000).map((n) => n.yarn)).toEqual([0, 1])
  })

  it('has something to weigh for every garment', () => {
    for (const kind of Object.keys(GARMENTS) as GarmentKind[]) expect(stitchesIn(garment(plain, gauge, defaultPlan(kind)))).toBeGreaterThan(5000)
  })
})
