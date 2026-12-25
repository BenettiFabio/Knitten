type Rgb = [number, number, number]

const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const format = (rgb: Rgb) => `rgb(${rgb.map((v) => Math.round(v)).join(' ')})`

/** Readable ink for a coloured cell. */
export function inkOn(hex: string): string {
  const [r, g, b] = parse(hex).map((v) => (v / 255) ** 2.2) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#2f0d20' : '#ffffff'
}

export function mix(hex: string, other: string, amount: number): string {
  const a = parse(hex)
  const b = parse(other)
  return format(a.map((v, i) => v + (b[i]! - v) * amount) as Rgb)
}
