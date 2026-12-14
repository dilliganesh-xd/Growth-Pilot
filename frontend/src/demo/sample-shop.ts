/**
 * Demo only: a ready-made sample shop, so anyone can walk the whole flow in a minute without their own photos.
 * The logo and product photos are drawn here on a canvas (no image files, nothing downloaded).
 */
import type { GuestForm } from '@/lib/guest-describe'
import type { GuestMedia } from '@/lib/guest-media'

export const SAMPLE_FORM: Omit<GuestForm, 'language'> = {
  line: 'Home bakery making custom cakes, cupcakes and cookies in Chennai',
  category: 'cafe',
  shop_name: "Meena's Home Bakery",
  products: 'Chocolate truffle cake, Red velvet cupcakes, Butter cookies',
  city: 'Chennai',
  whatsapp: '9876543210',
  instagram: '@meenasbakes',
}

type Ctx = CanvasRenderingContext2D

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}
const toBlob = (c: HTMLCanvasElement, type: 'image/jpeg' | 'image/png') =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), type, 0.9))

/** Soft studio backdrop: a wall colour fading into a table top. */
function backdrop(x: Ctx, s: number, wall: [string, string], table: [string, string]) {
  let g = x.createLinearGradient(0, 0, 0, s * 0.62)
  g.addColorStop(0, wall[0])
  g.addColorStop(1, wall[1])
  x.fillStyle = g
  x.fillRect(0, 0, s, s * 0.62)
  g = x.createLinearGradient(0, s * 0.62, 0, s)
  g.addColorStop(0, table[0])
  g.addColorStop(1, table[1])
  x.fillStyle = g
  x.fillRect(0, s * 0.62, s, s * 0.38)
  // window light
  const r = x.createRadialGradient(s * 0.25, s * 0.15, 0, s * 0.25, s * 0.15, s * 0.7)
  r.addColorStop(0, 'rgba(255,255,255,0.35)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = r
  x.fillRect(0, 0, s, s)
}

function shadow(x: Ctx, cx: number, cy: number, rx: number, ry: number, a = 0.28) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, rx)
  g.addColorStop(0, `rgba(40,20,10,${a})`)
  g.addColorStop(1, 'rgba(40,20,10,0)')
  x.save()
  x.scale(1, ry / rx)
  x.fillStyle = g
  x.beginPath()
  x.arc(cx, cy * (rx / ry), rx, 0, Math.PI * 2)
  x.fill()
  x.restore()
}

function ellipse(x: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient) {
  x.fillStyle = fill
  x.beginPath()
  x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  x.fill()
}

/** Photo 1: a chocolate truffle cake on a cake stand. */
function cake(x: Ctx, s: number) {
  backdrop(x, s, ['#f6d9d5', '#efc6c0'], ['#e9dccb', '#d8c6ae'])
  const cx = s / 2
  shadow(x, cx, s * 0.86, s * 0.34, s * 0.05)
  // stand
  ellipse(x, cx, s * 0.85, s * 0.13, s * 0.03, '#f4f1ec')
  x.fillStyle = '#ebe6de'
  x.fillRect(cx - s * 0.035, s * 0.72, s * 0.07, s * 0.13)
  ellipse(x, cx, s * 0.72, s * 0.34, s * 0.06, '#fbf9f6')
  ellipse(x, cx, s * 0.715, s * 0.33, s * 0.05, '#efeae2')
  // cake body
  const top = s * 0.42
  const bottom = s * 0.69
  const rx = s * 0.27
  const ry = s * 0.06
  let g = x.createLinearGradient(cx - rx, 0, cx + rx, 0)
  g.addColorStop(0, '#3b2015')
  g.addColorStop(0.45, '#5a3222')
  g.addColorStop(1, '#2c170f')
  x.fillStyle = g
  x.fillRect(cx - rx, top, rx * 2, bottom - top)
  ellipse(x, cx, bottom, rx, ry, g)
  // layers of cream
  for (const f of [0.38, 0.68]) {
    const y = top + (bottom - top) * f
    x.fillStyle = 'rgba(245,225,200,0.9)'
    x.fillRect(cx - rx, y, rx * 2, s * 0.012)
  }
  // ganache top + drips
  g = x.createLinearGradient(0, top - ry, 0, top + ry)
  g.addColorStop(0, '#5e3524')
  g.addColorStop(1, '#2a150d')
  ellipse(x, cx, top, rx, ry, g)
  x.fillStyle = '#2a150d'
  for (let i = 0; i < 11; i++) {
    const dx = cx - rx + (i + 0.5) * ((rx * 2) / 11)
    const len = s * (0.03 + ((i * 37) % 7) * 0.012)
    const w = s * 0.018
    x.beginPath()
    x.moveTo(dx - w, top + ry * 0.4)
    x.lineTo(dx - w, top + len)
    x.arc(dx, top + len, w, Math.PI, 0, true)
    x.lineTo(dx + w, top + ry * 0.4)
    x.fill()
  }
  ellipse(x, cx - rx * 0.25, top - ry * 0.25, rx * 0.45, ry * 0.3, 'rgba(255,255,255,0.12)')
  // truffles and berries on top
  const balls: [number, number, string][] = [[-0.55, 0.1, '#3a1f14'], [-0.2, -0.25, '#c0182a'], [0.1, 0.05, '#3a1f14'], [0.42, -0.15, '#c0182a'], [0.6, 0.2, '#3a1f14']]
  for (const [ox, oy, col] of balls) {
    const bx = cx + ox * rx * 0.85
    const by = top + oy * ry * 1.2 - s * 0.02
    ellipse(x, bx, by, s * 0.028, s * 0.028, col)
    ellipse(x, bx - s * 0.008, by - s * 0.01, s * 0.008, s * 0.006, 'rgba(255,255,255,0.45)')
  }
  // gold leaf sprinkle
  x.fillStyle = '#d9a441'
  for (let i = 0; i < 14; i++) x.fillRect(cx - rx * 0.7 + ((i * 53) % 100) / 100 * rx * 1.4, top - ry * 0.4 + ((i * 29) % 10) / 10 * ry * 0.8, s * 0.006, s * 0.004)
}

/** Photo 2: three red velvet cupcakes on a wooden table. */
function cupcakes(x: Ctx, s: number) {
  backdrop(x, s, ['#f3ece2', '#e8dccb'], ['#b9875c', '#8e6240'])
  // wood grain
  x.strokeStyle = 'rgba(90,55,30,0.25)'
  x.lineWidth = s * 0.003
  for (let i = 0; i < 9; i++) {
    const y = s * 0.65 + i * s * 0.04
    x.beginPath()
    x.moveTo(0, y)
    x.bezierCurveTo(s * 0.3, y - s * 0.01, s * 0.6, y + s * 0.012, s, y - s * 0.004)
    x.stroke()
  }
  const one = (cx: number, base: number, k: number) => {
    const w = s * 0.13 * k
    shadow(x, cx, base + s * 0.012, w * 1.25, s * 0.03)
    // wrapper (pleated)
    const top = base - s * 0.15 * k
    x.fillStyle = '#f7f2ea'
    x.beginPath()
    x.moveTo(cx - w, top)
    x.lineTo(cx + w, top)
    x.lineTo(cx + w * 0.78, base)
    x.lineTo(cx - w * 0.78, base)
    x.closePath()
    x.fill()
    x.strokeStyle = 'rgba(180,160,130,0.6)'
    x.lineWidth = s * 0.003
    for (let i = 1; i < 9; i++) {
      const f = i / 9
      x.beginPath()
      x.moveTo(cx - w + 2 * w * f, top)
      x.lineTo(cx - w * 0.78 + 2 * w * 0.78 * f, base)
      x.stroke()
    }
    // red velvet sponge
    ellipse(x, cx, top, w * 1.04, s * 0.03 * k, '#9e1b2a')
    // cream cheese swirl
    const tiers = [[1.0, 0], [0.82, 0.055], [0.6, 0.105], [0.36, 0.148]] as const
    for (const [r, dy] of tiers) {
      const g = x.createLinearGradient(0, top - s * dy * k - s * 0.04 * k, 0, top - s * dy * k + s * 0.03 * k)
      g.addColorStop(0, '#fffdf8')
      g.addColorStop(1, '#efe4d3')
      ellipse(x, cx, top - s * dy * k - s * 0.01 * k, w * r, s * 0.042 * k, g)
    }
    // crumbs + a heart
    x.fillStyle = '#9e1b2a'
    for (let i = 0; i < 6; i++) ellipse(x, cx - w * 0.4 + ((i * 41) % 10) / 10 * w * 0.8, top - s * 0.06 * k - ((i * 17) % 10) / 10 * s * 0.06 * k, s * 0.007, s * 0.006, '#9e1b2a')
    const hy = top - s * 0.2 * k
    x.fillStyle = '#d4283c'
    x.beginPath()
    x.moveTo(cx, hy + s * 0.02 * k)
    x.bezierCurveTo(cx - s * 0.04 * k, hy - s * 0.005 * k, cx - s * 0.02 * k, hy - s * 0.035 * k, cx, hy - s * 0.015 * k)
    x.bezierCurveTo(cx + s * 0.02 * k, hy - s * 0.035 * k, cx + s * 0.04 * k, hy - s * 0.005 * k, cx, hy + s * 0.02 * k)
    x.fill()
  }
  one(s * 0.24, s * 0.8, 0.9)
  one(s * 0.76, s * 0.8, 0.9)
  one(s * 0.5, s * 0.87, 1.08)
}

/** Photo 3: butter cookies on a plate. */
function cookies(x: Ctx, s: number) {
  backdrop(x, s, ['#dcebe6', '#c9ddd6'], ['#f1ebe1', '#ddd2c2'])
  const cx = s / 2
  const cy = s * 0.7
  shadow(x, cx, cy + s * 0.03, s * 0.4, s * 0.1)
  ellipse(x, cx, cy, s * 0.4, s * 0.17, '#ffffff')
  ellipse(x, cx, cy, s * 0.33, s * 0.135, '#f4f1ec')
  const cookie = (ox: number, oy: number, r: number) => {
    const bx = cx + ox * s
    const by = cy + oy * s
    const g = x.createRadialGradient(bx - r * 0.3, by - r * 0.4, r * 0.1, bx, by, r)
    g.addColorStop(0, '#f2c77d')
    g.addColorStop(0.75, '#dca050')
    g.addColorStop(1, '#b87a35')
    // fluted edge
    x.fillStyle = g
    x.beginPath()
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2
      const rr = r * (i % 2 ? 0.93 : 1)
      const px = bx + Math.cos(a) * rr
      const py = by + Math.sin(a) * rr * 0.55
      if (i) x.lineTo(px, py)
      else x.moveTo(px, py)
    }
    x.fill()
    ellipse(x, bx, by, r * 0.45, r * 0.25, 'rgba(255,240,210,0.45)')
    ellipse(x, bx, by - r * 0.02, r * 0.12, r * 0.07, '#c0182a')
  }
  cookie(-0.17, 0.02, s * 0.11)
  cookie(0.12, 0.035, s * 0.11)
  cookie(-0.02, -0.03, s * 0.12)
  cookie(0.25, -0.02, s * 0.09)
  cookie(-0.28, -0.03, s * 0.08)
}

/** The logo: a round badge with a cupcake and the shop name. */
function logo(x: Ctx, s: number) {
  const c = s / 2
  ellipse(x, c, c, s * 0.48, s * 0.48, '#7a2e3a')
  ellipse(x, c, c, s * 0.44, s * 0.44, '#fff6ec')
  x.strokeStyle = '#7a2e3a'
  x.lineWidth = s * 0.006
  x.setLineDash([s * 0.012, s * 0.012])
  x.beginPath()
  x.arc(c, c, s * 0.405, 0, Math.PI * 2)
  x.stroke()
  x.setLineDash([])
  // cupcake mark
  const top = s * 0.36
  x.fillStyle = '#d98a6c'
  x.beginPath()
  x.moveTo(c - s * 0.1, top)
  x.lineTo(c + s * 0.1, top)
  x.lineTo(c + s * 0.075, top + s * 0.11)
  x.lineTo(c - s * 0.075, top + s * 0.11)
  x.closePath()
  x.fill()
  ellipse(x, c, top - s * 0.005, s * 0.115, s * 0.04, '#7a2e3a')
  ellipse(x, c, top - s * 0.05, s * 0.085, s * 0.035, '#7a2e3a')
  ellipse(x, c, top - s * 0.088, s * 0.05, s * 0.027, '#7a2e3a')
  ellipse(x, c, top - s * 0.125, s * 0.018, s * 0.018, '#c0182a')
  x.fillStyle = '#7a2e3a'
  x.textAlign = 'center'
  x.font = `700 ${Math.round(s * 0.11)}px Georgia, 'Times New Roman', serif`
  x.fillText("Meena's", c, s * 0.62)
  x.font = `700 ${Math.round(s * 0.048)}px Arial, sans-serif`
  x.fillText('HOME BAKERY', c, s * 0.7)
  x.font = `400 ${Math.round(s * 0.036)}px Arial, sans-serif`
  x.fillText('CHENNAI', c, s * 0.76)
}

/** The sample logo (PNG) and three product photos (JPEG), ready for the describe step. */
export async function sampleMedia(): Promise<GuestMedia> {
  const [lc, lx] = canvas(512, 512)
  logo(lx, 512)
  const photos: Blob[] = []
  for (const draw of [cake, cupcakes, cookies]) {
    const [c, x] = canvas(1200, 1200)
    draw(x, 1200)
    photos.push(await toBlob(c, 'image/jpeg'))
  }
  return { logo: await toBlob(lc, 'image/png'), photos }
}
