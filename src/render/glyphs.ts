import type { Stitch } from '../core/stitches'

type Ctx = CanvasRenderingContext2D
export type SymbolStyle = 'dash' | 'dot' | 'letters'

const PLAIN_ID: Record<string, string> = { p2tog: 'k2tog', ssp: 'ssk', p3tog: 'k3tog', ptbl: 'ktbl', m1p: 'm1' }

/** Draws the symbol of a stitch in a box of width*size by size, with the current colour. */
export function drawGlyph(ctx: Ctx, s: Stitch, x: number, y: number, size: number, ink: string, paper: string, style: SymbolStyle, fontFamily: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(1, size * 0.075)
  if (style === 'letters') {
    let font = size * (s.cable ? 0.42 : 0.52)
    ctx.font = `700 ${font}px ${fontFamily}`
    const room = s.width * size * 0.88
    const measured = ctx.measureText(s.letter).width
    if (measured > room) {
      font *= room / measured
      ctx.font = `700 ${font}px ${fontFamily}`
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // Plain knit stays light so the other stitches stand out.
    if (s.id === 'k') ctx.globalAlpha = 0.38
    ctx.fillText(s.letter, (s.width * size) / 2, size * 0.54)
  } else if (s.cable) {
    cableGlyph(ctx, s.cable, size, paper, style)
  } else {
    ctx.scale(size, size)
    ctx.lineWidth = Math.max(1 / size, 0.075)
    symbol(ctx, s, style)
  }
  ctx.restore()
}

function path(ctx: Ctx, ...lines: number[][]) {
  ctx.beginPath()
  for (const l of lines) for (let i = 0; i < l.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, l[i]!, l[i + 1]!)
  ctx.stroke()
}

function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

function ring(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
}

function symbol(ctx: Ctx, s: Stitch, style: SymbolStyle) {
  const purlMark = (y = 0.86) => (style === 'dot' ? dot(ctx, 0.5, y, 0.065) : path(ctx, [0.33, y, 0.67, y]))
  const id = PLAIN_ID[s.id] ?? s.id
  switch (id) {
    case 'k':
      return
    case 'p':
      if (style === 'dot') dot(ctx, 0.5, 0.5, 0.13)
      else path(ctx, [0.26, 0.5, 0.74, 0.5])
      return
    case 'yo':
      ring(ctx, 0.5, 0.5, 0.24)
      break
    case 'k2tog':
      path(ctx, [0.74, 0.2, 0.28, 0.76], [0.52, 0.47, 0.74, 0.76])
      break
    case 'ssk':
      path(ctx, [0.26, 0.2, 0.72, 0.76], [0.48, 0.47, 0.26, 0.76])
      break
    case 's2kp2':
      path(ctx, [0.5, 0.18, 0.5, 0.8], [0.5, 0.18, 0.22, 0.8], [0.5, 0.18, 0.78, 0.8])
      break
    case 'k3tog':
      path(ctx, [0.76, 0.18, 0.24, 0.78], [0.54, 0.44, 0.52, 0.78], [0.54, 0.44, 0.78, 0.78])
      break
    case 'sk2p':
      path(ctx, [0.24, 0.18, 0.76, 0.78], [0.46, 0.44, 0.48, 0.78], [0.46, 0.44, 0.22, 0.78])
      break
    case 'ktbl':
      ring(ctx, 0.5, 0.38, 0.18)
      path(ctx, [0.4, 0.53, 0.72, 0.78], [0.6, 0.53, 0.28, 0.78])
      break
    case 'slwyb':
      path(ctx, [0.26, 0.24, 0.5, 0.76, 0.74, 0.24])
      break
    case 'slwyf':
      path(ctx, [0.26, 0.24, 0.5, 0.76, 0.74, 0.24], [0.24, 0.48, 0.76, 0.48])
      break
    case 'bobble':
      dot(ctx, 0.5, 0.5, 0.3)
      return
    case 'none':
      ctx.globalAlpha = 0.28
      ctx.fillRect(0, 0, 1, 1)
      return
    case 'k1fb':
      path(ctx, [0.28, 0.22, 0.5, 0.78, 0.72, 0.22], [0.5, 0.22, 0.5, 0.78])
      break
    case 'm1r':
      path(ctx, [0.36, 0.2, 0.36, 0.78], [0.36, 0.56, 0.7, 0.3])
      break
    case 'm1l':
      path(ctx, [0.64, 0.2, 0.64, 0.78], [0.64, 0.56, 0.3, 0.3])
      break
    case 'm1':
      path(ctx, [0.5, 0.16, 0.5, 0.64], [0.26, 0.4, 0.74, 0.4])
      break
  }
  if (s.purl) purlMark(0.9)
}

function cableGlyph(ctx: Ctx, c: NonNullable<Stitch['cable']>, size: number, paper: string, style: SymbolStyle) {
  const n = c.front + c.back
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, n * size, size)
  ctx.clip()
  ctx.fillStyle = paper
  ctx.fillRect(1, 1, n * size - 2, size - 2)
  ctx.fillStyle = ctx.strokeStyle
  if (c.lean === 'left') {
    ctx.translate(n * size, 0)
    ctx.scale(-1, 1)
  }
  // Drawn as a right cross: the front strand runs from bottom left to top right, over the back one.
  const line = (from: number, to: number) => {
    ctx.moveTo(from * size, size)
    ctx.lineTo(to * size, 0)
  }
  ctx.beginPath()
  line(c.front, 0)
  line(n, c.back)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, size)
  ctx.lineTo(c.front * size, size)
  ctx.lineTo(n * size, 0)
  ctx.lineTo(c.back * size, 0)
  ctx.closePath()
  ctx.save()
  ctx.fillStyle = paper
  ctx.fill()
  ctx.restore()
  ctx.beginPath()
  line(0, c.back)
  line(c.front, n)
  ctx.stroke()
  if (c.purlBack) {
    const x = c.back * size * 0.46
    const y = size * 0.17
    if (style === 'dot') dot(ctx, x, y, size * 0.075)
    else path(ctx, [x - size * 0.08, y - size * 0.03, x + size * 0.1, y - size * 0.03])
  }
  ctx.restore()
}
