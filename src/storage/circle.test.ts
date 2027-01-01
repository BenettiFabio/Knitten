import { expect, it } from 'vitest'
import { parseCircleChoices } from './circle'

const defaults = { groups: { knit: [{ stitch: 'stockinette', rounds: 10 }], crochet: [{ stitch: 'sc', rounds: 6 }] }, gauge: {} }

it('keeps good choices', () => {
  const saved = {
    craft: 'crochet',
    openedFrom: 'knit',
    groups: { knit: [{ stitch: 'garter', rounds: 4 }], crochet: [{ stitch: 'sc', rounds: 3 }, { stitch: 'own', rounds: 2 }] },
    gauge: { crochet: { stitches: 14, rows: 9 } },
  }
  expect(parseCircleChoices(JSON.stringify(saved))).toEqual(saved)
})

it('goes back to the defaults for anything that is missing or wrong', () => {
  for (const text of [null, '', '{', 'null', '[]', '7', '{}', '{"groups":4,"gauge":"x","craft":"lace"}']) expect(parseCircleChoices(text), `${text}`).toEqual(defaults)
  const wrong = [[], [{ stitch: 'k', rounds: 2 }], [{ stitch: 'sc', rounds: 0 }], [{ stitch: 'sc', rounds: 1.5 }], [{ stitch: 'sc', rounds: 40 }, { stitch: 'dc', rounds: 40 }], Array(9).fill({ stitch: 'sc', rounds: 1 })]
  for (const crochet of wrong) {
    const read = parseCircleChoices(JSON.stringify({ groups: { knit: [{ stitch: 'garter', rounds: 4 }], crochet }, gauge: { knit: { stitches: 0, rows: 1e9 } } }))
    // One damaged part does not take the others with it.
    expect(read.groups).toEqual({ knit: [{ stitch: 'garter', rounds: 4 }], crochet: defaults.groups.crochet })
    expect(read.gauge.knit).toBeUndefined()
  }
})
