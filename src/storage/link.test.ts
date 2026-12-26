import { expect, it } from 'vitest'
import { createChart, paintColor, type Chart } from '../core/chart'
import { LIBRARY } from '../core/library'
import { fromLink, LONG_LINK, QR_LIMIT, toLink } from './link'
import type { Project } from './recipe'

const page = 'https://example.org/app/'
const project = (chart: Chart): Project => ({
  id: 'abc',
  updatedAt: 1234,
  name: 'Perché no? 🐸',
  color: '#d4708f',
  chart,
  gauge: { stitches: 20, rows: 28 },
  notes: 'per la nonna',
  progress: { row: 3, times: 2, done: 9 },
})

it('carries every pattern to another device, row reached included', async () => {
  for (const { chart } of LIBRARY) {
    const p = project(chart)
    const link = await toLink(p, true, page)
    const back = (await fromLink(link))!
    expect(back.recipe).toEqual({ name: p.name, color: p.color, chart: p.chart, gauge: p.gauge, notes: p.notes })
    expect(back.own).toEqual({ id: 'abc', updatedAt: 1234, progress: p.progress })
    expect(link.length).toBeLessThan(QR_LIMIT)
  }
})

it('keeps notes and place out of links for others', async () => {
  const back = (await fromLink(await toLink(project(LIBRARY[0]!.chart), false, page)))!
  expect(back.own).toBeUndefined()
  expect(back.recipe.notes).toBeUndefined()
})

it('a photo-sized chart still fits in a message', async () => {
  // Uneven patches, harder to pack than a real picture of the same size.
  let chart: Chart = { ...createChart(60, 80), accents: ['#111111', '#222222', '#333333'] }
  for (let i = 0; i < 120; i++) {
    const [row, col] = [(i * 37) % 76, (i * 23) % 54]
    chart = paintColor(chart, { row, col }, { row: row + (i % 4), col: col + (i % 6) }, i % 4)
  }
  expect((await toLink(project(chart), true, page)).length).toBeLessThan(LONG_LINK)
})

it('explains broken links and ignores other addresses', async () => {
  const link = await toLink(project(LIBRARY[0]!.chart), true, page)
  expect(await fromLink(page)).toBeNull()
  await expect(fromLink(link.slice(0, -20))).rejects.toThrow('incompleto')
  await expect(fromLink(`${page}#s=%%%`)).rejects.toThrow('incompleto')
  const bomb = new Blob([new Uint8Array(20_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  const packed = Buffer.from(await new Response(bomb).arrayBuffer()).toString('base64url')
  await expect(fromLink(`${page}#s=${packed}`)).rejects.toThrow('incompleto')
})
