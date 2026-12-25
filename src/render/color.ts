type Rgb = [number, number, number]

const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const format = (rgb: Rgb) => `rgb(${rgb.map((v) => Math.round(v)).join(' ')})`

export function mix(hex: string, other: string, amount: number): string {
  const a = parse(hex)
  const b = parse(other)
  return format(a.map((v, i) => v + (b[i]! - v) * amount) as Rgb)
}
