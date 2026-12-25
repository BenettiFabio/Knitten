import { toLab } from './photo'

/** A small copy of the photo, in perceived colours, used to find where the background ends. */
export interface Scene {
  width: number
  height: number
  /** Three values per pixel. */
  lab: Float32Array
}

/** One byte per pixel of the scene: 1 is background. */
export type Mask = Uint8Array

export function sceneFromPixels(pixels: ArrayLike<number>, width: number, height: number): Scene {
  const lab = new Float32Array(width * height * 3)
  for (let i = 0; i < width * height; i++) lab.set(toLab(pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!), i * 3)
  return { width, height, lab }
}

function brush(mask: Mask, { width, height }: Scene, x: number, y: number, radius: number, value: 0 | 1) {
  for (let j = Math.max(0, Math.ceil(y - radius)); j <= Math.min(height - 1, y + radius); j++) {
    for (let i = Math.max(0, Math.ceil(x - radius)); i <= Math.min(width - 1, x + radius); i++) {
      if ((i - x) ** 2 + (j - y) ** 2 <= radius ** 2) mask[j * width + i] = value
    }
  }
}

/** Removes what is under the finger and, from there, everything of a similar colour that touches it. */
export function wipe(mask: Mask, scene: Scene, x: number, y: number, radius: number, reach: number): Mask {
  const next = mask.slice()
  const { width, height, lab } = scene
  const start = Math.round(y) * width + Math.round(x)
  const inside = x >= 0 && y >= 0 && Math.round(x) < width && Math.round(y) < height
  if (inside && reach > 0) {
    const seen = new Uint8Array(width * height)
    const queue = [start]
    seen[start] = 1
    const limit = reach ** 2
    const [l, a, b] = [lab[start * 3]!, lab[start * 3 + 1]!, lab[start * 3 + 2]!]
    const alike = (i: number) => (lab[i * 3]! - l) ** 2 + (lab[i * 3 + 1]! - a) ** 2 + (lab[i * 3 + 2]! - b) ** 2 <= limit
    const visit = (i: number) => {
      if (seen[i]) return
      seen[i] = 1
      if (alike(i)) queue.push(i)
    }
    while (queue.length) {
      const i = queue.pop()!
      next[i] = 1
      if (i % width) visit(i - 1)
      if ((i + 1) % width) visit(i + 1)
      if (i >= width) visit(i - width)
      if (i + width < width * height) visit(i + width)
    }
  }
  brush(next, scene, x, y, radius, 1)
  return next
}

export function putBack(mask: Mask, scene: Scene, x: number, y: number, radius: number): Mask {
  const next = mask.slice()
  brush(next, scene, x, y, radius, 0)
  return next
}
