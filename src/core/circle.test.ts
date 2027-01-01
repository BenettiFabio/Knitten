import { describe, expect, it } from 'vitest'
import { CIRCLE_STITCHES, diameter, distribute, NOT_A_ROUND, namesOf, OWN, ownRate, planCircle, writeCircle, type CircleGroup, type PartGroup } from './circle'
import { TYPICAL_GAUGE } from './gauge'
import { CROCHET_STITCHES, STITCHES, type Craft } from './stitches'

const plan = (craft: Craft, groups: [string, number][], gauge = TYPICAL_GAUGE[craft]) => planCircle(craft, groups.map(([stitch, rounds]) => ({ stitch, rounds })), gauge)!
const totals = (craft: Craft, groups: [string, number][]) => plan(craft, groups).rounds.map((r) => r.total)
const texts = (craft: Craft, groups: [string, number][]) => writeCircle(plan(craft, groups)).rounds.map((r) => `${r.label}: ${r.text}`)
const flat = (groups: PartGroup[]) => groups.flatMap((g) => Array.from({ length: g.times }, () => g.parts).flat())
const sums = (groups: PartGroup[]) => flat(groups).reduce((s, p) => ({ base: s.base + p.count, total: s.total + p.count * p.into }), { base: 0, total: 0 })

describe('every stitch of the app', () => {
  it.each([
    ['crochet', CROCHET_STITCHES],
    ['knit', STITCHES],
  ] as const)('%s: has a number or a reason, once', (craft, stitches) => {
    const answered = [...CIRCLE_STITCHES[craft].flatMap((s) => s.covers), ...NOT_A_ROUND[craft].flatMap((r) => r.ids)]
    expect([...answered].sort()).toEqual(stitches.map((s) => s.id).sort())
    for (const r of NOT_A_ROUND[craft]) expect(namesOf(craft, r)).not.toBe('')
  })
})

describe('crochet', () => {
  it('adds the same number every round', () => {
    expect(totals('crochet', [['sc', 4]])).toEqual([6, 12, 18, 24])
    expect(totals('crochet', [['hdc', 3]])).toEqual([8, 16, 24])
    expect(totals('crochet', [['dc', 3]])).toEqual([12, 24, 36])
    expect(totals('crochet', [['tr', 2]])).toEqual([16, 32])
  })

  it('each round of a mixed circle adds its own number', () => {
    expect(totals('crochet', [['sc', 3], ['dc', 2], ['sc', 1]])).toEqual([6, 12, 18, 30, 42, 48])
  })

  it('writes the rounds', () => {
    expect(texts('crochet', [['sc', 6]])).toEqual([
      'Giro 1: 6 maglie basse nell’anello magico. 6 maglie.',
      'Giro 2: 2 maglie basse in ogni maglia. 12 maglie.',
      'Giro 3: *1 maglia bassa, 1 aumento* per 6 volte. 18 maglie.',
      'Giro 4: *1 maglia bassa, 1 aumento, 1 maglia bassa* per 6 volte. 24 maglie.',
      'Giro 5: *3 maglie basse, 1 aumento* per 6 volte. 30 maglie.',
      'Giro 6: *2 maglie basse, 1 aumento, 2 maglie basse* per 6 volte. 36 maglie.',
    ])
  })

  it('says how many go into one stitch when they are more than two', () => {
    expect(texts('crochet', [['sc', 1], ['dc', 1]])[1]).toBe('Giro 2: 3 maglie alte in ogni maglia. 18 maglie.')
    expect(texts('crochet', [['sc', 1], ['tr', 1]])[1]).toBe('Giro 2: *4 maglie alte doppie nella stessa maglia per 2 volte, 3 maglie alte doppie nella stessa maglia* per 2 volte. 22 maglie.')
  })

  it('names the chains of the stitches used', () => {
    expect(writeCircle(plan('crochet', [['sc', 2], ['dc', 1]])).notes.join(' ')).toContain('1 catenella per la maglia bassa, 3 catenelle per la maglia alta.')
  })
})

describe('knitting', () => {
  it('increases every second round', () => {
    expect(plan('knit', [['stockinette', 6]]).castOn).toBe(8)
    expect(totals('knit', [['stockinette', 6]])).toEqual([8, 16, 16, 24, 24, 32])
    expect(plan('knit', [['garter', 4]]).castOn).toBe(6)
    expect(totals('knit', [['garter', 4]])).toEqual([6, 12, 12, 18])
  })

  it('carries what does not fit to the next increase round', () => {
    // Needed: 3 + 4 = 7 from 6 stitches. One waits.
    expect(totals('knit', [['garter', 1], ['stockinette', 3]])).toEqual([6, 12, 12, 21])
  })

  it('writes the rounds, garter stitch alternating purl and knit', () => {
    expect(texts('knit', [['garter', 4]])).toEqual([
      'Giro 1: tutto a rovescio. 6 maglie.',
      'Giro 2: 1 aumento in ogni maglia. 12 maglie.',
      'Giro 3: tutto a rovescio. 12 maglie.',
      'Giro 4: *1 diritto, 1 aumento* per 6 volte. 18 maglie.',
    ])
    expect(texts('knit', [['reverse', 4]])[3]).toBe('Giro 4: *1 rovescio, 1 aumento a rovescio* per 8 volte. 24 maglie.')
  })
})

describe('a swatch of one’s own', () => {
  it('gives whole increases: per round in crochet, per two rounds in knitting', () => {
    expect(ownRate('crochet', { stitches: 16, rows: 18 })).toBe(6)
    expect(ownRate('crochet', { stitches: 16, rows: 8 })).toBe(13)
    expect(ownRate('knit', { stitches: 22, rows: 30 })).toBe(4.5)
    // Garter stitch, two rounds for every stitch of width.
    expect(ownRate('knit', { stitches: 20, rows: 40 })).toBe(3)
  })

  it('is refused when its numbers make no circle', () => {
    for (const craft of ['knit', 'crochet'] as const) {
      expect(ownRate(craft, { stitches: 1, rows: 99 })).toBeNull()
      expect(ownRate(craft, { stitches: 99, rows: 1 })).toBeNull()
      expect(planCircle(craft, [{ stitch: OWN, rounds: 3 }], { stitches: 99, rows: 1 })).toBeNull()
    }
  })
})

describe('increases', () => {
  it('spreads uneven ones and shortens the repeats', () => {
    // 3 increases in 10 stitches: 7 plain ones as 3, 2, 2.
    expect(distribute(10, 13)).toEqual([
      { parts: [{ into: 1, count: 3 }], times: 1 },
      { parts: [{ into: 2, count: 1 }, { into: 1, count: 2 }], times: 2 },
      { parts: [{ into: 2, count: 1 }], times: 1 },
    ])
  })

  it('keeps plain runs within one stitch of each other, and loses none', () => {
    for (let base = 1; base <= 60; base++) {
      for (let total = base; total <= base * 4; total++) {
        for (const stagger of [false, true]) {
          const groups = distribute(base, total, stagger)
          expect(sums(groups)).toEqual({ base, total })
          const low = Math.floor(total / base)
          if (stagger || total % base === 0) continue
          const runs: number[] = []
          let run = 0
          for (const { into, count } of flat(groups)) {
            if (into === low) run += count
            else {
              runs.push(run, ...Array<number>(count - 1).fill(0))
              run = 0
            }
          }
          expect(Math.max(...runs) - Math.min(...runs), `${base} ${total}`).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('takes and leaves exactly the stitches there are, in any mixed circle', () => {
    let seed = 1
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let i = 0; i < 400; i++) {
      const craft = (['knit', 'crochet'] as const)[i % 2]!
      const ids = [...CIRCLE_STITCHES[craft].map((s) => s.id), OWN]
      const groups: CircleGroup[] = Array.from({ length: 1 + random(8) }, () => ({ stitch: ids[random(ids.length)]!, rounds: 1 + random(7) }))
      const circle = planCircle(craft, groups, { stitches: 10 + random(20), rows: 15 + random(6) })!
      let before = circle.castOn
      for (const r of circle.rounds) {
        expect(r.base).toBe(before)
        if (r.base) expect(sums(r.parts)).toEqual({ base: r.base, total: r.total })
        if (craft === 'knit') {
          expect(r.total).toBeLessThanOrEqual(r.base * 2)
          if (r.number % 2) expect(r.total).toBe(r.base)
        } else expect(r.total - r.base).toBe(r.rate)
        before = r.total
      }
      expect(writeCircle(circle).rounds.map((r) => r.text).join(' ')).not.toMatch(/NaN|undefined|\d\.\d|Infinity|\b0 /)
    }
  })
})

it('estimates the diameter from the stitches in 10 cm', () => {
  // 36 stitches at 16 in 10 cm make an edge of 22.5 cm.
  expect(diameter(plan('crochet', [['sc', 6]]), 16)).toBeCloseTo(7.16, 2)
  // The edge needed after 11 rounds, not the stitches still waiting for round 12.
  expect(diameter(plan('knit', [['stockinette', 11]]), 22)).toBeCloseTo(6.37, 2)
})
