import type { Stitch } from '../core/stitches'

type Ctx = CanvasRenderingContext2D
export type SymbolStyle = 'dash' | 'dot' | 'letters'

const PLAIN_ID: Record<string, string> = { p2tog: 'k2tog', ssp: 'ssk', p3tog: 'k3tog', sssp: 'sk2p', ptbl: 'ktbl', m1p: 'm1', p1fb: 'k1fb' }

/** Draws the symbol of a stitch in a box of width*size by size, with the current colour. */
export function drawGlyph(ctx: Ctx, s: Stitch, x: number, y: number, size: number, ink: string, style: SymbolStyle, fontFamily: string) {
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
    if (s.id === 'k' || s.id === 'sc') ctx.globalAlpha = 0.38
    ctx.fillText(s.letter, (s.width * size) / 2, size * 0.54)
  } else if (s.crochet) {
    ctx.scale(size, size)
    ctx.lineWidth = Math.max(1 / size, 0.07)
    crochetSymbol(ctx, s)
  } else if (s.cable) {
    cableGlyph(ctx, s.cable, size, style)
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
    case 'k1w2':
      // One tall loop, with the two turns of yarn across it.
      ctx.beginPath()
      ctx.ellipse(0.5, 0.5, 0.17, 0.34, 0, 0, Math.PI * 2)
      ctx.stroke()
      path(ctx, [0.2, 0.42, 0.8, 0.42], [0.2, 0.58, 0.8, 0.58])
      break
    case 'k1b':
      ctx.beginPath()
      ctx.moveTo(0.28, 0.82)
      ctx.lineTo(0.28, 0.42)
      ctx.arc(0.5, 0.42, 0.22, Math.PI, 0)
      ctx.lineTo(0.72, 0.82)
      ctx.stroke()
      break
    case 'bead':
      ctx.beginPath()
      for (const [x, y] of [[0.5, 0.2], [0.76, 0.5], [0.5, 0.8], [0.24, 0.5]] as const) ctx.lineTo(x, y)
      ctx.closePath()
      ctx.fill()
      return
    case 'kyok':
      path(ctx, [0.22, 0.32, 0.5, 0.82, 0.78, 0.32], [0.5, 0.82, 0.5, 0.38])
      ring(ctx, 0.5, 0.26, 0.11)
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

function cableGlyph(ctx: Ctx, c: NonNullable<Stitch['cable']>, size: number, style: SymbolStyle) {
  const n = c.front + c.back
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, n * size, size)
  ctx.clip()
  if (c.lean === 'left') {
    ctx.translate(n * size, 0)
    ctx.scale(-1, 1)
  }
  // Drawn as a right cross: the front strand runs from bottom left to top right, over the back one.
  const line = (from: number, to: number) => {
    ctx.moveTo(from * size, size)
    ctx.lineTo(to * size, 0)
  }
  // Clip away the front strand while drawing the back one, whatever the cell colour is.
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, n * size, size)
  ctx.moveTo(0, size)
  ctx.lineTo(c.front * size, size)
  ctx.lineTo(n * size, 0)
  ctx.lineTo(c.back * size, 0)
  ctx.closePath()
  ctx.clip('evenodd')
  ctx.beginPath()
  line(c.front, 0)
  line(n, c.back)
  ctx.stroke()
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

/** A post with its bar on top and one slash for every extra yarn over. Leans when the top is not over the foot. */
function post(ctx: Ctx, foot: number, head: number, slashes: number, top = 0.16, bottom = 0.86) {
  path(ctx, [foot, bottom, head, top], [head - 0.15, top, head + 0.15, top])
  for (let i = 0; i < slashes; i++) {
    const t = 0.42 + i * 0.17
    const [x, y] = [head + (foot - head) * t, top + (bottom - top) * t]
    path(ctx, [x - 0.12, y - 0.06, x + 0.12, y + 0.06])
  }
}

const cross = (ctx: Ctx, x: number, y: number, r: number) => path(ctx, [x - r, y - r, x + r, y + r], [x + r, y - r, x - r, y + r])

/** International crochet symbols. */
function crochetSymbol(ctx: Ctx, s: Stitch) {
  switch (s.id) {
    case 'sc':
      // The background stitch: present, but quieter than the others.
      ctx.globalAlpha = 0.4
      cross(ctx, 0.5, 0.5, 0.17)
      return
    case 'hdc':
      return post(ctx, 0.5, 0.5, 0)
    case 'dc':
      return post(ctx, 0.5, 0.5, 1)
    case 'tr':
      return post(ctx, 0.5, 0.5, 2)
    case 'sl':
      return dot(ctx, 0.5, 0.5, 0.11)
    case 'ch':
      ctx.beginPath()
      ctx.ellipse(0.5, 0.5, 0.28, 0.14, 0, 0, Math.PI * 2)
      ctx.stroke()
      return
    case 'vst':
      post(ctx, 1.5, 0.7, 1)
      post(ctx, 1.5, 2.3, 1)
      ctx.beginPath()
      ctx.ellipse(1.5, 0.2, 0.26, 0.11, 0, 0, Math.PI * 2)
      ctx.stroke()
      return
    case 'shell':
      for (let i = 0; i < 5; i++) post(ctx, 2.5, 0.5 + i, 1, 0.16 + Math.abs(i - 2) * 0.09)
      return
    case 'scblo':
    case 'scflo':
      cross(ctx, 0.5, 0.42, 0.19)
      ctx.beginPath()
      if (s.id === 'scblo') ctx.arc(0.5, 0.95, 0.24, Math.PI * 1.15, Math.PI * 1.85)
      else ctx.arc(0.5, 0.62, 0.24, Math.PI * 0.15, Math.PI * 0.85)
      ctx.stroke()
      return
    case 'fpdc':
    case 'bpdc': {
      const side = s.id === 'fpdc' ? 1 : -1
      post(ctx, 0.5, 0.5, 1, 0.14, 0.7)
      ctx.beginPath()
      ctx.arc(0.5 + side * 0.11, 0.72, 0.11, side > 0 ? Math.PI : 0, side > 0 ? Math.PI * 2.4 : Math.PI * 0.6 - Math.PI * 2, side < 0)
      ctx.stroke()
      return
    }
    case 'cbobble':
      ctx.beginPath()
      ctx.ellipse(0.5, 0.52, 0.24, 0.35, 0, 0, Math.PI * 2)
      ctx.stroke()
      path(ctx, [0.5, 0.17, 0.5, 0.87], [0.35, 0.13, 0.65, 0.13])
      return
    case 'scinc':
      cross(ctx, 0.27, 0.3, 0.13)
      cross(ctx, 0.73, 0.3, 0.13)
      path(ctx, [0.3, 0.5, 0.5, 0.84, 0.7, 0.5])
      return
    case 'sc2tog':
      cross(ctx, 0.27, 0.7, 0.13)
      cross(ctx, 0.73, 0.7, 0.13)
      path(ctx, [0.3, 0.5, 0.5, 0.16, 0.7, 0.5])
      return
    case 'dcinc':
      post(ctx, 0.5, 0.24, 1)
      post(ctx, 0.5, 0.76, 1)
      return
    case 'dc2tog':
      path(ctx, [0.2, 0.86, 0.5, 0.16, 0.8, 0.86], [0.35, 0.16, 0.65, 0.16], [0.24, 0.48, 0.46, 0.6], [0.54, 0.6, 0.76, 0.48])
      return
    default:
      symbol(ctx, s, 'dash')
  }
}
