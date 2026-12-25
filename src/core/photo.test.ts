import { expect, it } from 'vitest'
import { putBack, sceneFromPixels, wipe, type Mask } from './cutout'
import { clipFromPixels, photoSize, SAMPLES } from './photo'

type Rgb = [number, number, number]
const RED: Rgb = [200, 30, 40]
const CREAM: Rgb = [240, 230, 210]
const NAVY: Rgb = [20, 30, 80]

/** Paints a small picture, one letter per stitch, as the browser would hand it over. */
function picture(art: string[], key: Record<string, Rgb>, noise = 0) {
  const [w, h] = [art[0]!.length * SAMPLES, art.length * SAMPLES]
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rgb = key[art[Math.floor(y / SAMPLES)]![Math.floor(x / SAMPLES)]!]!
      rgb.forEach((v, i) => (out[(y * w + x) * 4 + i] = v + (((x * 7 + y * 13) % 5) - 2) * noise))
      out[(y * w + x) * 4 + 3] = 255
    }
  }
  return out
}
const near = (hex: string, rgb: Rgb) => rgb.every((v, i) => Math.abs(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) - v) <= 6)
const art = ['rrccc', 'rrccc', 'ccnnc', 'ccccc']
const key = { r: RED, c: CREAM, n: NAVY }

it('finds the yarns of a picture, most used first, the right way up', () => {
  for (const noise of [0, 3]) {
    const { clip, color } = clipFromPixels(picture(art, key, noise), { width: 5, height: 4, yarns: 3, tidy: false })
    expect(near(color, CREAM)).toBe(true)
    expect(near(clip.accents![0]!, RED)).toBe(true)
    expect(near(clip.accents![1]!, NAVY)).toBe(true)
    expect(clip.colors).toEqual([[0, 0, 0, 0, 0], [0, 0, 2, 2, 0], [1, 1, 0, 0, 0], [1, 1, 0, 0, 0]])
  }
})

it('never uses more yarns than asked, nor invents some', () => {
  const pixels = picture(art, key)
  expect(clipFromPixels(pixels, { width: 5, height: 4, yarns: 2, tidy: false }).clip.accents).toHaveLength(1)
  expect(clipFromPixels(pixels, { width: 5, height: 4, yarns: 8, tidy: false }).clip.accents).toHaveLength(2)
  expect(clipFromPixels(picture(['cc'], key), { width: 2, height: 1, yarns: 4, tidy: true }).clip.accents).toEqual([])
})

it('keeps small details in a colour picked by hand', () => {
  const pixels = picture(['ccccc', 'crccc', 'ccccc', 'cccnn'], key)
  const options = { width: 5, height: 4, yarns: 1, tidy: true }
  expect(clipFromPixels(pixels, options).clip.accents).toHaveLength(0)
  const { clip } = clipFromPixels(pixels, { ...options, picked: ['#c81e28'] })
  expect(clip.accents).toContain('#c81e28')
  expect(clip.colors![2]![1]).toBeGreaterThan(0)
})

it('turns the parts taken away into the main yarn', () => {
  const pixels = picture(art, key)
  const scene = sceneFromPixels(pixels, 5 * SAMPLES, 4 * SAMPLES)
  const none: Mask = new Uint8Array(5 * SAMPLES * 4 * SAMPLES)
  const apply = (mask: Mask) => {
    const cut = pixels.slice()
    mask.forEach((m, i) => m && (cut[i * 4 + 3] = 0))
    return clipFromPixels(cut, { width: 5, height: 4, yarns: 3, tidy: false, ground: '#00ff00' })
  }
  // The cream is wiped from one corner; the red and the navy touching it stay.
  const mask = wipe(none, scene, 18, 1, 0.5, 0.1)
  const { clip, color } = apply(mask)
  expect(color).toBe('#00ff00')
  expect(clip.colors!.map((r) => r.map((c) => (c ? 'x' : '.')).join(''))).toEqual(['.....', '..xx.', 'xx...', 'xx...'])
  // The brush alone gives a spot back, and nothing else.
  expect(putBack(mask, scene, 18, 2, 1).filter((m, i) => m !== mask[i])).toHaveLength(5)
  expect(apply(none.map(() => 1))).toMatchObject({ color: '#00ff00', clip: { accents: [] } })
  expect(none.some(Boolean)).toBe(false)
})

it('tidies up lone stitches only', () => {
  const pixels = picture(['ccccc', 'crccc', 'ccccc', 'cccnn'], key)
  const at = (tidy: boolean) => clipFromPixels(pixels, { width: 5, height: 4, yarns: 3, tidy }).clip.colors!.flat().filter((c) => c > 0).length
  expect([at(false), at(true)]).toEqual([3, 2])
})

it('keeps the proportions of the picture within the largest chart', () => {
  expect(photoSize(50, 1, 1.3, 120)).toEqual({ width: 50, height: 65, maxWidth: 92 })
  expect(photoSize(120, 0.5, 1.3, 120)).toMatchObject({ width: 46, height: 120 })
  expect(photoSize(120, 3, 1.3, 120)).toMatchObject({ width: 120, height: 52, maxWidth: 120 })
})
