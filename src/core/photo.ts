import type { Clip } from './clip'

/** Samples taken across each stitch, so that its yarn is chosen by majority and edges stay sharp. */
export const SAMPLES = 4

export const MAX_PHOTO_YARNS = 8

type Vec = [number, number, number]

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

/** OKLab: distances match what the eye sees much better than RGB. */
export function toLab(r: number, g: number, b: number): Vec {
  const [lr, lg, lb] = [linear(r / 255), linear(g / 255), linear(b / 255)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function toHex([L, a, b]: Vec) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, gamma(Math.max(0, v)))) * 255).toString(16).padStart(2, '0')).join('')}`
}

const distance = (a: Vec, b: Vec) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

function closest(centres: Vec[], p: Vec) {
  let best = 0
  for (let i = 1; i < centres.length; i++) if (distance(centres[i]!, p) < distance(centres[best]!, p)) best = i
  return best
}

/** Groups similar colours: k-means over a histogram, with a fixed start so that the same photo gives the same yarns. */
function chooseYarns(points: { lab: Vec; weight: number }[], count: number, picked: Vec[]): Vec[] {
  const heaviest = points.reduce((a, b) => (b.weight > a.weight ? b : a))
  let centres: Vec[] = picked.length ? [...picked] : [heaviest.lab]
  while (centres.length < picked.length + count) {
    let next = points[0]!
    let score = 0
    for (const p of points) {
      const s = distance(p.lab, centres[closest(centres, p.lab)]!) * p.weight
      if (s > score) [next, score] = [p, s]
    }
    if (!score) break
    centres.push(next.lab)
  }
  for (let round = 0; round < 12; round++) {
    const sums = centres.map(() => [0, 0, 0, 0])
    for (const { lab, weight } of points) {
      const sum = sums[closest(centres, lab)]!
      for (let i = 0; i < 3; i++) sum[i]! += lab[i]! * weight
      sum[3]! += weight
    }
    centres = centres.map((c, i) => {
      // Colours picked by hand stay as they are.
      if (i < picked.length) return c
      const [l, a, b, n] = sums[i] as [number, number, number, number]
      return n ? [l / n, a / n, b / n] : c
    })
  }
  return centres
}

const neighbours = (cells: number[][], r: number, c: number) =>
  [cells[r - 1]?.[c], cells[r + 1]?.[c], cells[r]![c - 1], cells[r]![c + 1]].filter((v) => v !== undefined)

/** Lone stitches are a nuisance to knit and rarely matter in the picture. */
function removeSpecks(cells: number[][], keep: (v: number) => boolean) {
  return cells.map((row, r) =>
    row.map((v, c) => {
      if (keep(v)) return v
      const around = neighbours(cells, r, c)
      if (!around.length || around.includes(v)) return v
      return around.reduce((best, x) => (around.filter((y) => y === x).length > around.filter((y) => y === best).length ? x : best))
    }),
  )
}

export interface PhotoOptions {
  width: number
  height: number
  yarns: number
  /** Drops stitches of a colour that has no neighbours. */
  tidy: boolean
  /** Colours chosen by hand, on top of the ones found. Even small spots of them are kept. */
  picked?: string[]
  /** Yarn for the transparent parts of the picture. It becomes the main one. */
  ground?: string
  /** Stitch to fill the chart with. */
  plain?: string
}

/** Small details lose the vote inside their stitch: a picked colour counts double. */
const PICKED_VOTE = 2

const labOf = (hex: string) => toLab(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Vec))

/**
 * Turns pixels (RGBA, SAMPLES per stitch in both directions) into a piece of chart.
 * The most used colour is the main yarn: `color`, index 0 in the clip.
 */
export function clipFromPixels(pixels: ArrayLike<number>, { width, height, yarns, tidy, picked = [], ground = '#ffffff', plain = 'k' }: PhotoOptions): { clip: Clip; color: string } {
  const across = width * SAMPLES
  const bins = new Map<number, { sum: Vec; weight: number }>()
  const binOf = (i: number) => ((pixels[i]! >> 3) << 10) | ((pixels[i + 1]! >> 3) << 5) | (pixels[i + 2]! >> 3)
  for (let i = 0; i < across * height * SAMPLES * 4; i += 4) {
    if (pixels[i + 3]! < 128) continue
    const key = binOf(i)
    const bin = bins.get(key) ?? { sum: [0, 0, 0], weight: 0 }
    for (let k = 0; k < 3; k++) bin.sum[k]! += pixels[i + k]!
    bin.weight++
    bins.set(key, bin)
  }
  const points = [...bins].map(([key, { sum, weight }]) => ({ key, weight, lab: toLab(sum[0] / weight, sum[1] / weight, sum[2] / weight) }))
  const centres = points.length ? chooseYarns(points, yarns, picked.map(labOf)) : []
  const yarnOf = new Map(points.map((p) => [p.key, closest(centres, p.lab)]))

  // Listed after the yarns: the parts taken away.
  const background = centres.length
  let cells = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const votes = [...centres.map(() => 0), 0]
      for (let dy = 0; dy < SAMPLES; dy++) {
        for (let dx = 0; dx < SAMPLES; dx++) {
          const i = ((y * SAMPLES + dy) * across + x * SAMPLES + dx) * 4
          const yarn = pixels[i + 3]! < 128 ? background : yarnOf.get(binOf(i))!
          votes[yarn]! += yarn < picked.length ? PICKED_VOTE : 1
        }
      }
      return votes.indexOf(Math.max(...votes))
    }),
  )
  if (tidy) cells = removeSpecks(cells, (v) => v < picked.length)

  // Two groups may end up as the same visible colour: they are one yarn.
  const hexes = [...centres.map((c, i) => picked[i] ?? toHex(c)), ground]
  const used = new Map<string, number>()
  for (const v of cells.flat()) used.set(hexes[v]!, (used.get(hexes[v]!) ?? 0) + 1)
  const cut = cells.some((row) => row.includes(background))
  const order = [...used].sort((a, b) => (cut ? Number(b[0] === ground) - Number(a[0] === ground) : 0) || b[1] - a[1]).map(([hex]) => hex)
  const colors = cells.map((row) => row.map((v) => order.indexOf(hexes[v]!))).reverse()
  return {
    color: order[0]!,
    clip: { rows: colors.map((row) => row.map(() => plain)), colors, accents: order.slice(1) },
  }
}

export interface PhotoSize {
  width: number
  height: number
  maxWidth: number
}

/** Stitches are wider than tall: a square picture needs more rows than stitches. `ratio` is rows per stitch. */
export function photoSize(wanted: number, aspect: number, ratio: number, limit: number): PhotoSize {
  const perStitch = ratio / aspect
  const maxWidth = Math.max(1, Math.min(limit, Math.floor(limit / perStitch)))
  const width = Math.max(1, Math.min(maxWidth, wanted))
  return { width, maxWidth, height: Math.max(1, Math.min(limit, Math.round(width * perStitch))) }
}
