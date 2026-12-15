/**
 * Campaign Studio posters (1080 x 1350, the Instagram feed and WhatsApp status size), drawn on the phone.
 * The AI writes the words; we draw them in proper fonts, so Tamil and Hindi letters are always right.
 * Layers, bottom to top: colour layout, the owner's photo (or a clean block), headline, offer, shop name and call to action.
 * The offer badge shows exactly what the owner typed.
 */
import { drawCover, wrap } from './post-image'

export type PosterLayout = 'new' | 'style' | 'offer'
/** The 4 brand-kit styles. The owner picks one in their brand kit; every poster can switch. */
export type PosterStyle = 'elegant' | 'bold' | 'minimal' | 'festive'
export const POSTER_STYLES: PosterStyle[] = ['elegant', 'bold', 'minimal', 'festive']
export type PosterTheme = 'navy' | 'green' | 'rose' | 'cream'
export interface Palette { bg: string; panel: string; fg: string; soft: string; accent: string; accentFg: string }

export const THEMES: Record<PosterTheme, { bg: string; panel: string; fg: string; soft: string; accent: string; accentFg: string }> = {
  navy: { bg: '#16163F', panel: '#23235C', fg: '#FFFFFF', soft: 'rgba(255,255,255,0.72)', accent: '#F5B83D', accentFg: '#16163F' },
  green: { bg: '#145C3B', panel: '#1C7550', fg: '#FFFFFF', soft: 'rgba(255,255,255,0.75)', accent: '#FFE08A', accentFg: '#145C3B' },
  rose: { bg: '#9E2A5B', panel: '#B8396F', fg: '#FFFFFF', soft: 'rgba(255,255,255,0.78)', accent: '#FFE3EC', accentFg: '#9E2A5B' },
  cream: { bg: '#FFF4E6', panel: '#F6E3CB', fg: '#16163F', soft: 'rgba(22,22,63,0.65)', accent: '#E8457A', accentFg: '#FFFFFF' },
}

export interface PosterSpec {
  layout: PosterLayout
  theme: PosterTheme
  headline: string
  product: string
  /** The owner's own words, drawn as typed. Empty: no badge. */
  offer: string
  cta: string
  shop: string
  photo: HTMLImageElement | null
  /** Optional AI background (style only, no words in it). Without it: the colour layout. */
  background?: HTMLImageElement | null
  /** Brand colours from the business profile; used instead of the theme when set. */
  palette?: Palette | null
  /** The owner's logo, drawn in the top corner. */
  logo?: HTMLImageElement | null
  /** Brand-kit style: when set, the poster is drawn in that style with the brand colours and contact strip. */
  style?: PosterStyle
  colors?: { primary: string; secondary: string } | null
  contact?: { phone?: string; instagram?: string } | null
  /** A ready boutique template (Royal Silk, Blush Edit, Festive Bloom): its own colours, the logo and contact strip. */
  template?: PosterTemplate
  /** Without a photo: a drawn kurti (boutiques) or the product's first letter in a ring (every other business). */
  art?: 'garment' | 'monogram'
}

export const W = 1080
export const H = 1350
const M = 72

function cssVar(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

function lines(ctx: CanvasRenderingContext2D, text: string[], x: number, y: number, lh: number) {
  text.forEach((l, i) => ctx.fillText(l, x, y + i * lh))
  return y + (text.length - 1) * lh
}

/** A clean block where the photo goes, with the product name, when the owner has no photo yet. */
function photoBlock(ctx: CanvasRenderingContext2D, s: PosterSpec, x: number, y: number, w: number, h: number, r: number, font: (px: number) => string) {
  const t = s.palette ?? THEMES[s.theme]
  if (s.photo) {
    drawCover(ctx, s.photo, x, y, w, h, r)
    return
  }
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.clip()
  ctx.fillStyle = t.panel
  if (s.background) ctx.globalAlpha = 0.55
  ctx.fillRect(x, y, w, h)
  ctx.globalAlpha = 1
  ctx.strokeStyle = t.accent
  ctx.globalAlpha = 0.18
  ctx.lineWidth = 6
  for (let i = 1; i <= 6; i++) {
    ctx.beginPath()
    ctx.arc(x + w * 0.85, y + h * 0.15, i * 90, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = t.fg
  ctx.textAlign = 'center'
  ctx.font = font(84)
  const ls = wrap(ctx, s.product, w - 120, 2)
  lines(ctx, ls, x + w / 2, y + h / 2 - ((ls.length - 1) * 96) / 2 + 28, 96)
  ctx.restore()
}

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string, font: string, center = false) {
  ctx.save()
  ctx.font = font
  const w = Math.min(ctx.measureText(text).width + 88, W - 2 * M)
  const h = 96
  const left = center ? x - w / 2 : x
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(left, y, w, h, h / 2)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(text, left + w / 2, y + h / 2 + 3, w - 60)
  ctx.restore()
}

/** A round badge with the owner's offer, e.g. "10% off before Sunday". */
function badge(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, bg: string, fg: string, font: (px: number) => string) {
  ctx.save()
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  // The offer is the owner's own words: shrink the text until all of it fits, never cut it.
  let px = 64
  let ls: string[] = []
  for (; px >= 26; px -= 2) {
    ctx.font = font(px)
    const lh = px * 1.15
    ls = wrap(ctx, text, r * 1.25, 5)
    const fits = !ls.some((l) => l.endsWith('…') || ctx.measureText(l).width > r * 1.5) && ls.length * lh <= r * 1.2
    if (fits) break
  }
  px = Math.max(px, 26)
  const lh = px * 1.15
  lines(ctx, ls, cx, cy - ((ls.length - 1) * lh) / 2 + px * 0.35, lh)
  ctx.restore()
}

export async function renderPoster(s: PosterSpec): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const display = cssVar('--font-display', 'sans-serif')
  const body = cssVar('--font-sans', 'sans-serif')
  const head = (px: number) => `800 ${px}px ${display}`
  const text = (px: number, w = 600) => `${w} ${px}px ${body}`
  const sample = `${s.headline}${s.product}${s.offer}${s.cta}${s.shop}` || 'A'
  await Promise.all([document.fonts.load(head(80), sample), document.fonts.load(text(40), sample)]).catch(() => undefined)

  const template = s.template ?? (s.style ? STYLE_TEMPLATE[s.style] : undefined)
  if (template) {
    await Promise.all([document.fonts.load(serifFont(80), sample), document.fonts.load(serifFont(80, 600, true), sample),
      document.fonts.load(handFont(80), sample)]).catch(() => undefined)
    drawTemplate(ctx, { ...s, template }, text, head)
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('render'))), 'image/png'))
  }

  if (s.style) {
    drawStyled(ctx, s, head, text)
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('render'))), 'image/png'))
  }

  const t = s.palette ?? THEMES[s.theme]
  ctx.fillStyle = t.bg
  ctx.fillRect(0, 0, W, H)
  if (s.background) {
    // The AI picture sits under everything; a soft wash in the theme's colour keeps the words easy to read.
    drawCover(ctx, s.background, 0, 0, W, H)
    const light = s.theme === 'cream'
    const g = ctx.createLinearGradient(0, 0, 0, H)
    const c = light ? '255,250,240' : '10,10,30'
    g.addColorStop(0, `rgba(${c},0.25)`)
    g.addColorStop(0.55, `rgba(${c},0.15)`)
    g.addColorStop(1, `rgba(${c},0.72)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  ctx.textBaseline = 'alphabetic'

  const shop = () => {
    if (!s.shop) return
    ctx.font = text(34, 700)
    ctx.fillStyle = t.soft
    ctx.textAlign = 'left'
    ctx.fillText(s.shop.toUpperCase(), M, 104, W - 2 * M)
  }
  const cta = () => pill(ctx, s.cta, W / 2, H - M - 96, t.accent, t.accentFg, head(40), true)
  // The owner's logo on a small white plate, top right, on every layout.
  const logo = () => {
    if (!s.logo) return
    const size = 132
    const x = W - M - size
    const y = s.layout === 'offer' ? M - 8 : 44
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.beginPath()
    ctx.roundRect(x, y, size, size, 28)
    ctx.fill()
    const r = Math.min((size - 24) / s.logo.width, (size - 24) / s.logo.height)
    const w = s.logo.width * r
    const h = s.logo.height * r
    ctx.drawImage(s.logo, x + (size - w) / 2, y + (size - h) / 2, w, h)
    ctx.restore()
  }

  if (s.layout === 'new') {
    shop()
    photoBlock(ctx, s, M, 150, W - 2 * M, 760, 44, head)
    ctx.textAlign = 'left'
    if (s.photo) {
      ctx.fillStyle = t.accent
      ctx.font = text(36, 700)
      ctx.fillText(s.product, M, 990, W - 2 * M)
    }
    ctx.fillStyle = t.fg
    // One line only here: a long headline gets a smaller size instead of being cut off.
    let px = 88
    ctx.font = head(px)
    while (px > 52 && ctx.measureText(s.headline).width > W - 2 * M) {
      px -= 4
      ctx.font = head(px)
    }
    lines(ctx, wrap(ctx, s.headline, W - 2 * M, 1), M, 1086, 96)
    if (s.offer) badge(ctx, s.offer, W - M - 120, 210, 130, t.accent, t.accentFg, head)
    cta()
  } else if (s.layout === 'style') {
    shop()
    ctx.textAlign = 'left'
    ctx.fillStyle = t.fg
    ctx.font = head(96)
    const ls = wrap(ctx, s.headline, W - 2 * M, 2)
    const end = lines(ctx, ls, M, 230, 104)
    if (s.photo) {
      ctx.fillStyle = t.accent
      ctx.font = text(38, 700)
      ctx.fillText(s.product, M, end + 70, W - 2 * M)
    }
    const top = end + (s.photo ? 120 : 70)
    photoBlock(ctx, s, M, top, W - 2 * M, H - top - M - 140, 44, head)
    cta()
  } else {
    photoBlock(ctx, s, 0, 0, W, 820, 0, head)
    if (s.shop) {
      ctx.font = text(32, 700)
      const w = ctx.measureText(s.shop.toUpperCase()).width + 56
      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.beginPath()
      ctx.roundRect(M - 8, M - 8, w, 64, 32)
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'left'
      ctx.fillText(s.shop.toUpperCase(), M + 20, M + 35, W - 2 * M)
    }
    if (s.offer) badge(ctx, s.offer, W - M - 150, 820, s.offer.length > 16 ? 200 : 170, t.accent, t.accentFg, head)
    ctx.textAlign = 'left'
    ctx.fillStyle = t.fg
    ctx.font = head(92)
    const ls = wrap(ctx, s.headline, s.offer ? W - 2 * M - 300 : W - 2 * M, 2)
    const end = lines(ctx, ls, M, 950, 100)
    if (s.photo) {
      ctx.fillStyle = t.accent
      ctx.font = text(38, 700)
      ctx.fillText(s.product, M, end + 66, W - 2 * M)
    }
    cta()
  }
  logo()
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('render'))), 'image/png'))
}

/** Share the posters to WhatsApp (or any app) where the phone allows files; otherwise download them. */
export async function sharePosters(blobs: Blob[], caption: string, name = 'poster') {
  const files = blobs.map((b, i) => new File([b], `${name}-${i + 1}.png`, { type: 'image/png' }))
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text: caption })
      return 'shared'
    } catch {
      return 'cancelled'
    }
  }
  files.forEach((f) => downloadFile(f))
  return 'downloaded'
}

export function loadImageUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

export function downloadFile(file: File | Blob, name = (file as File).name || 'poster.png') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

// --- Brand-kit styles -----------------------------------------------------------------------------

type FontFn = (px: number, w?: number) => string

function rgbOf(c: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  const n = m ? parseInt(m[1], 16) : 0x5b3fd6
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mixHex(c: string, o: string, amt: number) {
  const a = rgbOf(c)
  const b = rgbOf(o)
  return `#${a.map((x, i) => Math.round(x + (b[i] - x) * amt).toString(16).padStart(2, '0')).join('')}`
}
function alpha(c: string, a: number) {
  const [r, g, b] = rgbOf(c)
  return `rgba(${r},${g},${b},${a})`
}
function darkHex(c: string) {
  const [r, g, b] = rgbOf(c).map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.42
}

/** Shrinks the font until the text fits in `max` lines without being cut. */
function fit(ctx: CanvasRenderingContext2D, value: string, width: number, max: number, from: number, to: number, font: (px: number) => string) {
  let px = from
  let ls: string[] = []
  for (; px >= to; px -= 4) {
    ctx.font = font(px)
    ls = wrap(ctx, value, width, max)
    if (!ls.at(-1)?.endsWith('…') && ls.every((l) => ctx.measureText(l).width <= width)) break
  }
  px = Math.max(px, to)
  ctx.font = font(px)
  if (px === to) ls = wrap(ctx, value, width, max)
  return { ls, px }
}

type Shape = 'arch' | 'rect' | 'circle'

function shapePath(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, w: number, h: number) {
  ctx.beginPath()
  if (shape === 'arch') {
    const r = w / 2
    ctx.moveTo(x, y + h)
    ctx.lineTo(x, y + r)
    ctx.arc(x + r, y + r, r, Math.PI, 0)
    ctx.lineTo(x + w, y + h)
    ctx.closePath()
  } else if (shape === 'circle') ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2)
  else ctx.rect(x, y, w, h)
}

/** The owner's photo in a shape; without a photo, a designed block with the product name. */
function picture(ctx: CanvasRenderingContext2D, s: PosterSpec, shape: Shape, x: number, y: number, w: number, h: number,
  c: { bg: string; bg2: string; fg: string; line: string }, head: (px: number) => string) {
  ctx.save()
  shapePath(ctx, shape, x, y, w, h)
  ctx.clip()
  if (s.photo) drawCover(ctx, s.photo, x, y, w, h)
  else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h)
    g.addColorStop(0, c.bg)
    g.addColorStop(1, c.bg2)
    ctx.fillStyle = g
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = c.line
    ctx.lineWidth = 3
    for (let i = -h; i < w; i += 46) {
      ctx.beginPath()
      ctx.moveTo(x + i, y + h)
      ctx.lineTo(x + i + h, y)
      ctx.stroke()
    }
    ctx.fillStyle = c.fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const { ls, px } = fit(ctx, s.product || s.shop || ' ', w - 140, 3, 92, 48, head)
    const lh = px * 1.12
    ls.forEach((l, i) => ctx.fillText(l, x + w / 2, y + h / 2 + (i - (ls.length - 1) / 2) * lh + (shape === 'arch' ? w * 0.08 : 0)))
    ctx.textBaseline = 'alphabetic'
  }
  ctx.restore()
}

function logoAt(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null | undefined, cx: number, cy: number, size: number, plate: string, round = true) {
  if (!logo) return
  ctx.save()
  ctx.fillStyle = plate
  ctx.beginPath()
  if (round) ctx.arc(cx, cy, size / 2, 0, Math.PI * 2)
  else ctx.roundRect(cx - size / 2, cy - size / 2, size, size, size * 0.22)
  ctx.fill()
  const inner = size * (round ? 0.64 : 0.78)
  const r = Math.min(inner / logo.width, inner / logo.height)
  ctx.drawImage(logo, cx - (logo.width * r) / 2, cy - (logo.height * r) / 2, logo.width * r, logo.height * r)
  ctx.restore()
}

function contactParts(s: PosterSpec) {
  const phone = (s.contact?.phone ?? '').replace(/^(\d{5})(\d{5})$/, '$1 $2')
  const ig = s.contact?.instagram ? `@${s.contact.instagram}` : ''
  return [phone, ig].filter(Boolean)
}

/** Phone and Instagram with small round markers. */
function contactStrip(ctx: CanvasRenderingContext2D, s: PosterSpec, y: number, fg: string, dot: string, font: string, align: 'center' | 'left' = 'center') {
  const parts = contactParts(s)
  if (!parts.length) return
  ctx.save()
  ctx.font = font
  ctx.textBaseline = 'middle'
  const gap = 56
  const widths = parts.map((x) => ctx.measureText(x).width + 34)
  const total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1)
  let x = align === 'center' ? (W - total) / 2 : M
  parts.forEach((part, i) => {
    ctx.fillStyle = dot
    ctx.beginPath()
    ctx.arc(x + 9, y, 9, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = fg
    ctx.textAlign = 'left'
    ctx.fillText(part, x + 34, y + 2)
    x += widths[i] + gap
  })
  ctx.restore()
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
  ctx.restore()
}

function spaced(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, max: number, px: number) {
  ctx.save()
  // Wide spacing pulls Tamil and Hindi letters apart, so it is for Latin letters only.
  ctx.letterSpacing = /[\u0900-\u0DFF]/.test(value) ? '1px' : `${px}px`
  ctx.fillText(value, x, y, max)
  ctx.restore()
}

function drawStyled(ctx: CanvasRenderingContext2D, s: PosterSpec, head: (px: number) => string, text: FontFn) {
  const p = s.colors?.primary || s.palette?.bg || '#5B3FD6'
  const a = s.colors?.secondary || s.palette?.accent || '#F5B83D'
  const pDark = darkHex(p)
  const aFg = darkHex(a) ? '#FFFFFF' : '#16130F'
  const display = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'serif'
  const serif = (px: number) => `700 ${px}px Georgia, 'Times New Roman', ${display}`
  ctx.textBaseline = 'alphabetic'

  if (s.style === 'elegant') {
    // Ivory paper, a fine double frame, the photo in an arch, words centred like a boutique card.
    const ink = pDark ? p : mixHex(p, '#000000', 0.55)
    ctx.fillStyle = mixHex(p, '#FFFDF8', 0.93)
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = alpha(ink, 0.55)
    ctx.lineWidth = 3
    ctx.strokeRect(36, 36, W - 72, H - 72)
    ctx.lineWidth = 1.5
    ctx.strokeRect(50, 50, W - 100, H - 100)
    let y = 128
    if (s.logo) {
      logoAt(ctx, s.logo, W / 2, 132, 116, '#FFFFFF')
      y = 238
    }
    if (s.shop) {
      ctx.fillStyle = ink
      ctx.textAlign = 'center'
      ctx.font = text(30, 700)
      spaced(ctx, s.shop.toUpperCase(), W / 2, y, W - 200, 8)
    }
    const aw = 580
    const ah = 580
    const ay = y + 40
    picture(ctx, s, 'arch', (W - aw) / 2, ay, aw, ah, { bg: mixHex(p, '#FFFFFF', 0.78), bg2: mixHex(a, '#FFFFFF', 0.6), fg: ink, line: alpha('#FFFFFF', 0.35) }, serif)
    ctx.strokeStyle = a
    ctx.lineWidth = 4
    shapePath(ctx, 'arch', (W - aw) / 2 - 16, ay - 16, aw + 32, ah + 32)
    ctx.stroke()
    if (s.offer) badge(ctx, s.offer, (W + aw) / 2 + 4, ay + 110, 110, a, aFg, head)
    let ty = ay + ah + 100
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    const { ls, px } = fit(ctx, s.headline, W - 220, 2, 72, 44, serif)
    ls.forEach((l, i) => ctx.fillText(l, W / 2, ty + i * px * 1.12))
    ty += (ls.length - 1) * px * 1.12
    ctx.fillStyle = a
    ctx.save()
    ctx.translate(W / 2, ty + 40)
    ctx.rotate(Math.PI / 4)
    ctx.fillRect(-8, -8, 16, 16)
    ctx.restore()
    ctx.fillRect(W / 2 - 150, ty + 39, 110, 2)
    ctx.fillRect(W / 2 + 40, ty + 39, 110, 2)
    if (s.cta) {
      ctx.font = text(32, 700)
      const w = Math.min(ctx.measureText(s.cta).width + 90, W - 240)
      ctx.strokeStyle = ink
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.roundRect((W - w) / 2, ty + 72, w, 72, 36)
      ctx.stroke()
      ctx.fillStyle = ink
      ctx.textBaseline = 'middle'
      ctx.fillText(s.cta, W / 2, ty + 110, w - 50)
      ctx.textBaseline = 'alphabetic'
    }
    contactStrip(ctx, s, H - 100, alpha(ink, 0.85), a, text(30, 600))
    return
  }

  if (s.style === 'bold') {
    // Full colour, a diagonal band, huge words: a sale poster that stops the scroll.
    const bg = pDark ? p : mixHex(p, '#000000', 0.45)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = alpha('#FFFFFF', 0.05)
    ctx.lineWidth = 18
    for (let i = 0; i < 9; i++) {
      ctx.beginPath()
      ctx.arc(W - 120, 160, 120 + i * 70, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = a
    ctx.beginPath()
    ctx.moveTo(0, 880)
    ctx.lineTo(W, 660)
    ctx.lineTo(W, 900)
    ctx.lineTo(0, 1120)
    ctx.closePath()
    ctx.fill()
    if (s.shop) {
      ctx.fillStyle = a
      ctx.textAlign = 'left'
      ctx.font = text(32, 800)
      spaced(ctx, s.shop.toUpperCase(), M, 112, W - 2 * M - 160, 6)
    }
    ctx.fillStyle = '#FFFFFF'
    ctx.textAlign = 'left'
    const { ls, px } = fit(ctx, s.headline.toUpperCase(), W - 2 * M - (s.logo ? 0 : 0), 3, 124, 64, head)
    ls.forEach((l, i) => ctx.fillText(l, M, 170 + px * 0.85 + i * px * 1.0))
    const bottom = 170 + px * 0.85 + (ls.length - 1) * px
    const cw = 500
    const ch = 580
    const cx = W - M - cw + 10
    const cy = Math.min(Math.max(bottom + 60, 480), 560)
    ctx.save()
    ctx.translate(cx + cw / 2, cy + ch / 2)
    ctx.rotate(-0.06)
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 18
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(-cw / 2 - 16, -ch / 2 - 16, cw + 32, ch + 32)
    ctx.shadowColor = 'transparent'
    picture(ctx, s, 'rect', -cw / 2, -ch / 2, cw, ch, { bg: mixHex(bg, '#FFFFFF', 0.15), bg2: mixHex(a, bg, 0.3), fg: '#FFFFFF', line: alpha('#FFFFFF', 0.12) }, head)
    ctx.restore()
    if (s.offer) badge(ctx, s.offer, M + 170, cy + 200, 165, '#FFFFFF', bg, head)
    if (s.product && s.photo) {
      ctx.fillStyle = aFg
      ctx.font = text(40, 800)
      ctx.textAlign = 'left'
      ctx.save()
      ctx.translate(M, 1040)
      ctx.rotate(-0.205)
      ctx.fillText(s.product.toUpperCase(), 0, 0, W * 0.4)
      ctx.restore()
    }
    ctx.fillStyle = a
    ctx.fillRect(0, H - 190, W, 190)
    ctx.fillStyle = aFg
    ctx.textAlign = 'center'
    ctx.font = head(52)
    ctx.fillText(s.cta || s.shop, W / 2, H - 112, W - 2 * M)
    contactStrip(ctx, s, H - 52, aFg, bg, text(30, 700))
    logoAt(ctx, s.logo, W - M - 60, 96, 116, '#FFFFFF', false)
    return
  }

  if (s.style === 'minimal') {
    // White space, a big clean photo, left-aligned words, one thin accent line.
    const ink = '#16130F'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)
    picture(ctx, s, 'rect', 0, 0, W, 760, { bg: mixHex(p, '#FFFFFF', 0.86), bg2: mixHex(p, '#FFFFFF', 0.7), fg: p, line: alpha(p, 0.07) }, head)
    if (s.offer) {
      ctx.font = text(36, 800)
      const w = Math.min(ctx.measureText(s.offer).width + 64, W - 2 * M)
      ctx.fillStyle = a
      ctx.fillRect(W - M - w, 716, w, 88)
      ctx.fillStyle = aFg
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(s.offer, W - M - w / 2, 762, w - 40)
      ctx.textBaseline = 'alphabetic'
    }
    let y = 868
    if (s.logo) logoAt(ctx, s.logo, M + 34, y - 11, 68, mixHex(p, '#FFFFFF', 0.9))
    if (s.shop) {
      ctx.fillStyle = alpha(ink, 0.6)
      ctx.textAlign = 'left'
      ctx.font = text(30, 700)
      spaced(ctx, s.shop.toUpperCase(), s.logo ? M + 88 : M, y, W - 2 * M - 100, 4)
    }
    y += 104
    ctx.fillStyle = ink
    ctx.textAlign = 'left'
    const { ls, px } = fit(ctx, s.headline, W - 2 * M, 2, 80, 50, head)
    ls.forEach((l, i) => ctx.fillText(l, M, y + i * px * 1.1))
    y += (ls.length - 1) * px * 1.1 + 40
    ctx.fillStyle = p
    ctx.fillRect(M, y, 120, 6)
    if (s.cta) {
      ctx.font = text(38, 800)
      ctx.fillText(`${s.cta}  →`, M, y + 72, W - 2 * M)
    }
    ctx.fillStyle = alpha(ink, 0.08)
    ctx.fillRect(M, H - 118, W - 2 * M, 2)
    contactStrip(ctx, s, H - 66, alpha(ink, 0.75), p, text(30, 600), 'left')
    return
  }

  // Festive: deep colour with a warm glow, string lights, a mandala ring and gold sparkles.
  const deep = mixHex(p, '#000000', pDark ? 0.25 : 0.6)
  const gold = darkHex(a) ? '#F5C451' : a
  const glow = ctx.createRadialGradient(W / 2, 560, 60, W / 2, 560, 900)
  glow.addColorStop(0, mixHex(p, '#FFFFFF', 0.12))
  glow.addColorStop(1, deep)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = alpha(gold, 0.5)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 40)
  ctx.quadraticCurveTo(W / 2, 170, W, 40)
  ctx.stroke()
  for (let i = 1; i < 14; i++) {
    const t = i / 14
    const x = W * t
    const y = (1 - t) * (1 - t) * 40 + 2 * (1 - t) * t * 170 + t * t * 40
    ctx.fillStyle = i % 2 ? gold : '#FFFFFF'
    ctx.shadowColor = gold
    ctx.shadowBlur = 18
    ctx.beginPath()
    ctx.arc(x, y + 14, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.shadowBlur = 0
  ctx.shadowColor = 'transparent'
  const R = 260
  const cy = 620
  for (let ring = 0; ring < 3; ring++) {
    const rr = R + 42 + ring * 34
    const n = 36 + ring * 12
    ctx.fillStyle = alpha(gold, 0.55 - ring * 0.14)
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(W / 2 + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 5 - ring, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.strokeStyle = gold
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(W / 2, cy, R + 12, 0, Math.PI * 2)
  ctx.stroke()
  picture(ctx, s, 'circle', W / 2 - R, cy - R, 2 * R, 2 * R, { bg: mixHex(p, '#FFFFFF', 0.2), bg2: deep, fg: '#FFFFFF', line: alpha(gold, 0.12) }, head)
  for (const [x, y, r] of [[140, 330, 22], [940, 340, 26], [110, 840, 18], [970, 880, 20], [190, 1010, 14], [890, 1050, 16]]) sparkle(ctx, x, y, r, gold)
  if (s.offer) badge(ctx, s.offer, W / 2 + R - 10, cy - R + 50, 118, gold, deep, head)
  if (s.shop) {
    ctx.fillStyle = gold
    ctx.textAlign = 'center'
    ctx.font = text(30, 700)
    spaced(ctx, s.shop.toUpperCase(), W / 2, s.logo ? 236 : 210, W - 300, 8)
  }
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  const { ls, px } = fit(ctx, s.headline, W - 2 * M, 2, 80, 48, head)
  const hy = cy + R + 122
  ls.forEach((l, i) => ctx.fillText(l, W / 2, hy + i * px * 1.1))
  const after = hy + (ls.length - 1) * px * 1.1
  if (s.cta) pill(ctx, s.cta, W / 2, after + 36, gold, deep, head(38), true)
  contactStrip(ctx, s, H - 72, alpha('#FFFFFF', 0.9), gold, text(30, 600))
  logoAt(ctx, s.logo, W / 2, 150, 92, '#FFFFFF')
}

// --- Boutique templates ---------------------------------------------------------------------------
// Three ready designs with their own colours. The owner's photo, logo, offer and contact go in;
// without a photo, a drawn kurti on a hanger keeps the poster looking finished.

export type PosterTemplate = 'cover' | 'royal' | 'scrapbook' | 'sale' | 'blush' | 'bloom'
export const POSTER_TEMPLATES: PosterTemplate[] = ['cover', 'royal', 'scrapbook', 'sale', 'blush', 'bloom']
/** The brand-kit styles draw with the premium templates (keys kept for saved brand kits). */
export const STYLE_TEMPLATE: Record<PosterStyle, PosterTemplate> = { elegant: 'royal', bold: 'sale', minimal: 'cover', festive: 'bloom' }

const SERIF = `'Playfair Display', 'Noto Serif Tamil', 'Noto Serif Devanagari', Georgia, serif`
function serifFont(px: number, w = 700, italic = false) {
  return `${italic ? 'italic ' : ''}${w} ${px}px ${SERIF}`
}

/** A kurti on a hanger, with butis, a waist band, a zari hem and neck embroidery. */
function garment(ctx: CanvasRenderingContext2D, cx: number, top: number, gh: number, c: { a: string; b: string; trim: string; line: string }) {
  const u = gh / 120
  const ty = top + 20 * u
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = c.line
  ctx.lineWidth = Math.max(3, u * 1.1)
  ctx.beginPath()
  ctx.arc(cx, top + 4 * u, 4 * u, Math.PI, Math.PI * 2.45)
  ctx.lineTo(cx, top + 11 * u)
  ctx.moveTo(cx - 24 * u, ty + 2 * u)
  ctx.lineTo(cx, top + 11 * u)
  ctx.lineTo(cx + 24 * u, ty + 2 * u)
  ctx.stroke()

  const dress = () => {
    ctx.beginPath()
    ctx.moveTo(cx - 8 * u, ty)
    ctx.lineTo(cx - 20 * u, ty + 4 * u)
    ctx.lineTo(cx - 31 * u, ty + 24 * u)
    ctx.lineTo(cx - 23 * u, ty + 28 * u)
    ctx.lineTo(cx - 16 * u, ty + 18 * u)
    ctx.quadraticCurveTo(cx - 13 * u, ty + 32 * u, cx - 14 * u, ty + 40 * u)
    ctx.quadraticCurveTo(cx - 26 * u, ty + 70 * u, cx - 36 * u, ty + 92 * u)
    ctx.quadraticCurveTo(cx, ty + 100 * u, cx + 36 * u, ty + 92 * u)
    ctx.quadraticCurveTo(cx + 26 * u, ty + 70 * u, cx + 14 * u, ty + 40 * u)
    ctx.quadraticCurveTo(cx + 13 * u, ty + 32 * u, cx + 16 * u, ty + 18 * u)
    ctx.lineTo(cx + 23 * u, ty + 28 * u)
    ctx.lineTo(cx + 31 * u, ty + 24 * u)
    ctx.lineTo(cx + 20 * u, ty + 4 * u)
    ctx.lineTo(cx + 8 * u, ty)
    ctx.quadraticCurveTo(cx, ty + 12 * u, cx - 8 * u, ty)
    ctx.closePath()
  }
  ctx.shadowColor = 'rgba(0,0,0,0.22)'
  ctx.shadowBlur = 14 * u
  ctx.shadowOffsetY = 4 * u
  dress()
  const g = ctx.createLinearGradient(cx - 30 * u, ty, cx + 30 * u, ty + 100 * u)
  g.addColorStop(0, c.a)
  g.addColorStop(1, c.b)
  ctx.fillStyle = g
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.save()
  dress()
  ctx.clip()
  // Butis: small four-dot flowers in rows.
  ctx.fillStyle = alpha(c.trim, 0.55)
  for (let row = 0, yy = ty + 24 * u; yy < ty + 84 * u; yy += 8 * u, row++) {
    for (let xx = cx - 40 * u + (row % 2) * 4 * u; xx < cx + 40 * u; xx += 8 * u) {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        ctx.beginPath()
        ctx.arc(xx + dx * 0.9 * u, yy + dy * 0.9 * u, 0.55 * u, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  ctx.strokeStyle = c.trim
  ctx.lineWidth = 3 * u
  ctx.beginPath()
  ctx.moveTo(cx - 40 * u, ty + 88 * u)
  ctx.quadraticCurveTo(cx, ty + 96 * u, cx + 40 * u, ty + 88 * u)
  ctx.stroke()
  ctx.lineWidth = 0.8 * u
  ctx.beginPath()
  ctx.moveTo(cx - 40 * u, ty + 83 * u)
  ctx.quadraticCurveTo(cx, ty + 91 * u, cx + 40 * u, ty + 83 * u)
  ctx.stroke()
  ctx.lineWidth = 1.8 * u
  ctx.beginPath()
  ctx.moveTo(cx - 16 * u, ty + 40 * u)
  ctx.quadraticCurveTo(cx, ty + 42 * u, cx + 16 * u, ty + 40 * u)
  ctx.stroke()
  ctx.restore()
  // Neck embroidery: gold dots along the neckline.
  ctx.fillStyle = c.trim
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const x = (1 - t) * (1 - t) * (cx - 9 * u) + 2 * (1 - t) * t * cx + t * t * (cx + 9 * u)
    const y = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * (ty + 14 * u) + t * t * ty
    ctx.beginPath()
    ctx.arc(x, y + 2 * u, 0.9 * u, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

interface BlockColours { bg: string; bg2: string; dot: string; dress: { a: string; b: string; trim: string; line: string }; fg: string }

/** The owner's photo in a shape; without one, a drawn kurti on a soft patterned ground with the product name. */
function boutiqueBlock(ctx: CanvasRenderingContext2D, s: PosterSpec, shape: Shape, x: number, y: number, w: number, h: number, c: BlockColours) {
  ctx.save()
  shapePath(ctx, shape, x, y, w, h)
  ctx.clip()
  if (s.photo) {
    drawCover(ctx, s.photo, x, y, w, h)
    ctx.restore()
    return
  }
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, c.bg)
  g.addColorStop(1, c.bg2)
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = c.dot
  for (let row = 0, yy = y + 22; yy < y + h; yy += 40, row++) {
    for (let xx = x + (row % 2) * 20; xx < x + w + 20; xx += 40) {
      ctx.beginPath()
      ctx.arc(xx, yy, 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const circle = shape === 'circle'
  const gh = circle ? h * 0.6 : Math.min(h * 0.62, w * 1.05)
  const top = shape === 'arch' ? y + h * 0.16 : circle ? y + h * 0.1 : y + h * 0.08
  const name = s.product || s.shop
  if (s.art === 'monogram') {
    // Not a clothes shop: a ring with the product's first letter, in the template's colours.
    const r = gh * 0.36
    const cy = top + gh * 0.42
    ctx.fillStyle = c.dress.a
    ctx.beginPath()
    ctx.arc(x + w / 2, cy, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = c.dress.trim
    ctx.lineWidth = Math.max(4, r * 0.06)
    ctx.beginPath()
    ctx.arc(x + w / 2, cy, r * 0.86, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = c.dress.trim
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = serifFont(Math.round(r * 1.05), 700, true)
    ctx.fillText((name || '★').trim().slice(0, 1).toUpperCase(), x + w / 2, cy + r * 0.04)
    ctx.textBaseline = 'alphabetic'
  } else {
    garment(ctx, x + w / 2, top, gh, c.dress)
  }
  if (name) {
    ctx.fillStyle = c.fg
    ctx.textAlign = 'center'
    const { ls, px } = fit(ctx, name, circle ? w * 0.56 : w - 120, 2, 54, 32, (n) => serifFont(n, 600, true))
    const lh = px * 1.1
    const base = circle ? y + h * 0.86 : y + h - 48
    ls.forEach((l, i) => ctx.fillText(l, x + w / 2, base - (ls.length - 1 - i) * lh))
  }
  ctx.restore()
}

/** The offer in a round seal: text sized to fit, never cut (shares the badge text rules). */
function sealText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, fg: string) {
  badge(ctx, text, cx, cy, r, 'rgba(0,0,0,0)', fg, (px) => serifFont(px, 700))
}

/** A scalloped rosette, like a jeweller's seal. */
function rosette(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string | CanvasGradient, ring: string) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  const n = 22
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86, r * 0.15, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = ring
  ctx.lineWidth = 3
  ctx.setLineDash([6, 7])
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/** A sunburst, for festival offers. */
function burst(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 22
  ctx.shadowOffsetY = 8
  ctx.fillStyle = fill
  ctx.beginPath()
  const n = 24
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 ? r * 0.86 : r
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** A hanging price tag with a hole and string; the offer in the owner's words. */
function priceTag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, angle: number, c: { bg: string; fg: string; hole: string; line: string }) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const tw = 270
  const { ls, px } = fit(ctx, text, tw, 3, 46, 26, (n) => serifFont(n, 700))
  const lh = px * 1.12
  const w = tw + 90
  const h = Math.max(120, ls.length * lh + 64)
  ctx.strokeStyle = c.line
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(30, h / 2)
  ctx.bezierCurveTo(-30, h / 2 - 20, -40, -40, -10, -70)
  ctx.stroke()
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 10
  ctx.fillStyle = c.bg
  ctx.beginPath()
  ctx.moveTo(48, 0)
  ctx.lineTo(w, 0)
  ctx.lineTo(w, h)
  ctx.lineTo(48, h)
  ctx.lineTo(0, h / 2)
  ctx.closePath()
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = c.hole
  ctx.beginPath()
  ctx.arc(34, h / 2, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = alpha(c.fg, 0.45)
  ctx.lineWidth = 2
  ctx.setLineDash([5, 6])
  ctx.beginPath()
  ctx.moveTo(58, 10)
  ctx.lineTo(w - 10, 10)
  ctx.lineTo(w - 10, h - 10)
  ctx.lineTo(58, h - 10)
  ctx.lineTo(14, h / 2)
  ctx.closePath()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = c.fg
  ctx.textAlign = 'center'
  ctx.font = serifFont(px, 700)
  const top = h / 2 - ((ls.length - 1) * lh) / 2 + px * 0.36
  ls.forEach((l, i) => ctx.fillText(l, 48 + (w - 48) / 2, top + i * lh))
  ctx.restore()
}

/** A marigold: two rings of petals and a deep centre. */
function marigold(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save()
  ctx.fillStyle = '#E8780C'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#FBB424'
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32, r * 0.36, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#B4530A'
  ctx.beginPath()
  ctx.arc(x, y, r * 0.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** A mango leaf, hanging from the garland. */
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = '#3E8E41'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(len * 0.32, len * 0.45, 0, len)
  ctx.quadraticCurveTo(-len * 0.32, len * 0.45, 0, 0)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 4)
  ctx.lineTo(0, len - 6)
  ctx.stroke()
  ctx.restore()
}

/** A zari border band: gold with a woven diamond-and-dot motif. */
function zari(ctx: CanvasRenderingContext2D, y: number, h: number, ink: string) {
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#A87523')
  g.addColorStop(0.35, '#F6DE97')
  g.addColorStop(0.65, '#D4A23F')
  g.addColorStop(1, '#A87523')
  ctx.fillStyle = g
  ctx.fillRect(0, y, W, h)
  ctx.fillStyle = alpha(ink, 0.7)
  ctx.fillRect(0, y + 7, W, 2)
  ctx.fillRect(0, y + h - 9, W, 2)
  const mid = y + h / 2
  for (let x = 27; x < W; x += 54) {
    ctx.beginPath()
    ctx.moveTo(x, mid - 13)
    ctx.lineTo(x + 11, mid)
    ctx.lineTo(x, mid + 13)
    ctx.lineTo(x - 11, mid)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + 27, mid, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }
}

function pillAt(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, h: number, bg: string | CanvasGradient, fg: string, font: string, align: 'center' | 'left' = 'center') {
  ctx.save()
  ctx.font = font
  const w = Math.min(ctx.measureText(value).width + 96, W - 2 * M)
  const left = align === 'center' ? x - w / 2 : x
  ctx.shadowColor = 'rgba(0,0,0,0.22)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 6
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(left, y, w, h, h / 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(value, left + w / 2, y + h / 2 + 2, w - 56)
  ctx.restore()
}

function drawTemplate(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn, head: (px: number) => string) {
  ctx.textBaseline = 'alphabetic'
  if (s.template === 'cover') return coverStory(ctx, s, text)
  if (s.template === 'scrapbook') return scrapbook(ctx, s, text)
  if (s.template === 'sale') return boldSale(ctx, s, text, head)
  if (s.template === 'royal') return royalSilk(ctx, s, text)
  if (s.template === 'blush') return blushEdit(ctx, s, text)
  return festiveBloom(ctx, s, text)
}

/** Royal Silk: maroon silk, zari borders, the photo in a gold temple arch, an offer seal. For sarees and bridal wear. */
function royalSilk(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn) {
  const maroon = '#5E0F26'
  const ivory = '#FFF4DF'
  const gold = '#E2B85A'
  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H * 0.42, H * 0.8)
  bg.addColorStop(0, '#86203D')
  bg.addColorStop(1, '#360614')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  // Silk sheen: soft diagonal light.
  for (const [x0, a] of [[-200, 0.07], [380, 0.05], [820, 0.06]] as const) {
    const g = ctx.createLinearGradient(x0, 0, x0 + 420, H)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.5, `rgba(255,236,210,${a})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  zari(ctx, 0, 64, maroon)
  zari(ctx, H - 64, 64, maroon)
  ctx.strokeStyle = alpha(gold, 0.6)
  ctx.lineWidth = 2
  ctx.strokeRect(34, 84, W - 68, H - 168)

  let shopY = 152
  if (s.logo) {
    logoAt(ctx, s.logo, W / 2, 150, 96, ivory)
    shopY = 240
  }
  if (s.shop) {
    ctx.fillStyle = gold
    ctx.textAlign = 'center'
    ctx.font = text(30, 700)
    spaced(ctx, s.shop.toUpperCase(), W / 2, shopY, W - 220, 9)
  }
  // Bottom up: contact, call to action, ornament, headline; the arch takes the space that is left.
  const contactY = H - 108
  const ctaTop = contactY - 56 - 76
  const ornY = ctaTop - 34
  const { ls, px } = fit(ctx, s.headline, W - 240, 2, 74, 46, (n) => serifFont(n, 700))
  const lh = px * 1.12
  const last = ornY - 44
  const first = last - (ls.length - 1) * lh
  const ay = (s.shop ? shopY : shopY - 40) + 84
  const ah = Math.max(440, first - px - 46 - ay)
  const aw = Math.min(600, ah * 0.96)
  const ax = (W - aw) / 2
  for (const [off, lw] of [[14, 4], [28, 1.5]] as const) {
    ctx.strokeStyle = gold
    ctx.lineWidth = lw
    shapePath(ctx, 'arch', ax - off, ay - off, aw + 2 * off, ah + off)
    ctx.stroke()
  }
  // Finial on top of the arch.
  ctx.fillStyle = gold
  ctx.beginPath()
  ctx.arc(W / 2, ay - 38, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(W / 2, ay - 64)
  ctx.lineTo(W / 2 + 6, ay - 47)
  ctx.lineTo(W / 2 - 6, ay - 47)
  ctx.closePath()
  ctx.fill()
  boutiqueBlock(ctx, s, 'arch', ax, ay, aw, ah, {
    bg: '#F7E6CC', bg2: '#E9C99A', dot: alpha(maroon, 0.08), fg: maroon,
    dress: { a: '#9B1B3F', b: '#5E0F26', trim: '#E8C467', line: '#8A6A2E' },
  })
  for (const [x, y] of [[ax - 60, ay + ah - 30], [ax + aw + 60, ay + ah - 30]]) sparkle(ctx, x, y, 20, gold)
  if (s.offer) {
    const sealG = ctx.createLinearGradient(0, ay, 0, ay + 240)
    sealG.addColorStop(0, '#F6DE97')
    sealG.addColorStop(1, '#C9962E')
    const r = 118
    const cx = Math.min(ax + aw + 10, W - 56 - r)
    rosette(ctx, cx, ay + 140, r, sealG, maroon)
    sealText(ctx, s.offer, cx, ay + 140, r * 0.72, maroon)
  }
  ctx.fillStyle = ivory
  ctx.textAlign = 'center'
  ctx.font = serifFont(px, 700)
  ls.forEach((l, i) => ctx.fillText(l, W / 2, first + i * lh))
  // Ornament: line, diamond, line.
  ctx.fillStyle = gold
  ctx.fillRect(W / 2 - 170, ornY, 130, 2)
  ctx.fillRect(W / 2 + 40, ornY, 130, 2)
  ctx.save()
  ctx.translate(W / 2, ornY + 1)
  ctx.rotate(Math.PI / 4)
  ctx.fillRect(-9, -9, 18, 18)
  ctx.restore()
  if (s.cta) {
    const g = ctx.createLinearGradient(0, ctaTop, 0, ctaTop + 76)
    g.addColorStop(0, '#F6DE97')
    g.addColorStop(1, '#C9962E')
    pillAt(ctx, s.cta, W / 2, ctaTop, 76, g, maroon, text(34, 800))
  }
  contactStrip(ctx, s, contactY, ivory, gold, text(30, 600))
}

/** Blush Edit: a fashion-magazine page in blush and terracotta, the product name running down the side, a price tag. For kurtis and new arrivals. */
function blushEdit(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn) {
  const blush = '#F6E3DC'
  const terra = '#C4654B'
  const ink = '#2A1F23'
  ctx.fillStyle = blush
  ctx.fillRect(0, 0, W, H)
  // Paper grain: faint dots.
  ctx.fillStyle = alpha(terra, 0.05)
  for (let y = 10; y < H; y += 26) for (let x = (y / 26) % 2 ? 13 : 0; x < W; x += 26) ctx.fillRect(x, y, 2, 2)
  // A big soft circle behind, top left.
  ctx.fillStyle = alpha('#E9B8A8', 0.55)
  ctx.beginPath()
  ctx.arc(170, 300, 250, 0, Math.PI * 2)
  ctx.fill()

  if (s.shop) {
    ctx.fillStyle = ink
    ctx.textAlign = 'left'
    ctx.font = text(30, 800)
    spaced(ctx, s.shop.toUpperCase(), M, 104, W - 2 * M - 140, 7)
  }
  logoAt(ctx, s.logo, W - M - 44, 92, 88, '#FFFFFF')
  ctx.fillStyle = alpha(ink, 0.25)
  ctx.fillRect(M, 150, W - 2 * M, 2)

  const px0 = 330
  const py = 200
  const pw = W - M - px0
  const ph = 640
  ctx.fillStyle = terra
  ctx.fillRect(px0 - 44, py + 44, pw, ph)
  ctx.save()
  ctx.shadowColor = 'rgba(42,31,35,0.25)'
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 10
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(px0, py, pw, ph)
  ctx.restore()
  boutiqueBlock(ctx, s, 'rect', px0, py, pw, ph, {
    bg: '#FBEFEA', bg2: '#EFCFC3', dot: alpha(terra, 0.12), fg: ink,
    dress: { a: '#D97A5F', b: '#A9473A', trim: '#FBE3B8', line: '#7A5A4E' },
  })
  // The product name, running up the left side like a magazine spine.
  const side = (s.product || s.shop).toUpperCase()
  if (side) {
    ctx.save()
    ctx.translate(M + 44, py + ph / 2 + 22)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.font = text(34, 800)
    spaced(ctx, side, 0, 0, ph - 80, 10)
    ctx.restore()
    ctx.fillStyle = terra
    ctx.fillRect(M + 32, py, 3, 70)
    ctx.fillRect(M + 32, py + ph - 26, 3, 70)
  }
  if (s.offer) priceTag(ctx, s.offer, px0 - 120, py + 80, -0.08, { bg: ink, fg: blush, hole: blush, line: ink })

  ctx.fillStyle = ink
  ctx.textAlign = 'left'
  const { ls, px } = fit(ctx, s.headline, W - 2 * M, 2, 92, 54, (n) => serifFont(n, 600, true))
  const lh = px * 1.08
  const top = py + ph + 44
  const blockH = px * 0.8 + (ls.length - 1) * lh + (s.cta ? 38 + 76 : 0)
  const first = top + Math.max(36, (H - 104 - top - blockH) / 2) + px * 0.8
  ls.forEach((l, i) => ctx.fillText(l, M, first + i * lh))
  const last = first + (ls.length - 1) * lh
  if (s.cta) pillAt(ctx, `${s.cta}  →`, M, last + 38, 76, ink, blush, text(32, 700), 'left')
  ctx.fillStyle = alpha(ink, 0.25)
  ctx.fillRect(M, H - 104, W - 2 * M, 2)
  contactStrip(ctx, s, H - 58, ink, terra, text(30, 600), 'left')
}

/** Festive Bloom: emerald with a marigold torana, the photo in a ring of flowers, a sunburst offer. For festival sales. */
function festiveBloom(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn) {
  const ivory = '#FFF6E3'
  const gold = '#E8C46A'
  const deep = '#073224'
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H * 0.45, H * 0.85)
  bg.addColorStop(0, '#13644A')
  bg.addColorStop(1, '#052219')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  // Jaali lattice.
  ctx.strokeStyle = alpha(gold, 0.07)
  ctx.lineWidth = 2
  for (let i = -H; i < W + H; i += 64) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + H, H)
    ctx.moveTo(i, H)
    ctx.lineTo(i + H, 0)
    ctx.stroke()
  }
  // Rangoli corners.
  for (const cx of [0, W]) {
    for (let k = 0; k < 4; k++) {
      const rr = 120 + k * 46
      const n = 14 + k * 5
      ctx.fillStyle = alpha(gold, 0.42 - k * 0.08)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * (Math.PI / 2)
        const x = cx === 0 ? Math.cos(a) * rr : W - Math.cos(a) * rr
        ctx.beginPath()
        ctx.arc(x, H - Math.sin(a) * rr, 5 - k * 0.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  // Torana: a sagging marigold garland with mango leaves, and flower strings down both sides.
  const curve = (t: number) => ({ x: W * t, y: (1 - t) * (1 - t) * 16 + 2 * (1 - t) * t * 170 + t * t * 16 })
  ctx.strokeStyle = alpha(gold, 0.7)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 16)
  ctx.quadraticCurveTo(W / 2, 170, W, 16)
  ctx.stroke()
  for (let i = 1; i < 18; i += 2) {
    const p = curve(i / 18)
    leaf(ctx, p.x, p.y + 10, 58, (i % 4 === 1 ? 1 : -1) * 0.18)
  }
  for (let i = 0; i <= 18; i++) {
    const p = curve(i / 18)
    marigold(ctx, p.x, p.y, 24)
  }
  for (const x of [52, W - 52]) {
    for (let k = 1; k <= 5; k++) marigold(ctx, x, 16 + k * 40, 19)
    ctx.fillStyle = gold
    ctx.beginPath()
    ctx.moveTo(x - 12, 250)
    ctx.lineTo(x + 12, 250)
    ctx.lineTo(x, 286)
    ctx.closePath()
    ctx.fill()
  }

  let shopY = 196
  if (s.logo) {
    logoAt(ctx, s.logo, W / 2, 206, 88, ivory)
    shopY = 296
  }
  if (s.shop) {
    ctx.fillStyle = gold
    ctx.textAlign = 'center'
    ctx.font = text(30, 700)
    spaced(ctx, s.shop.toUpperCase(), W / 2, shopY, W - 300, 9)
  }
  const { ls, px } = fit(ctx, s.headline, W - 2 * M - 40, 2, 78, 46, (n) => serifFont(n, 700))
  const lh = px * 1.1
  const contactY = H - 70
  const ctaTop = contactY - 52 - 80
  const last = ctaTop - 44
  const first = last - (ls.length - 1) * lh
  const spaceTop = (s.shop ? shopY : shopY - 40) + 64
  const ring = 56
  const R = Math.min(262, (first - px - 40 - spaceTop - 2 * ring) / 2)
  const cy = spaceTop + ring + R
  // A ring of marigolds around the photo.
  ctx.strokeStyle = gold
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(W / 2, cy, R + 8, 0, Math.PI * 2)
  ctx.stroke()
  boutiqueBlock(ctx, s, 'circle', W / 2 - R, cy - R, 2 * R, 2 * R, {
    bg: '#FFF3DC', bg2: '#F7DDB0', dot: alpha('#0F5A43', 0.08), fg: deep,
    dress: { a: '#E0457B', b: '#9C1F52', trim: '#F7D27A', line: '#8A6A2E' },
  })
  const n = 22
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    marigold(ctx, W / 2 + Math.cos(a) * (R + 34), cy + Math.sin(a) * (R + 34), 21)
  }
  for (const [x, y, r] of [[150, cy - 120, 20], [W - 150, cy - 150, 24], [170, cy + 170, 14], [W - 165, cy + 150, 16]]) sparkle(ctx, x, y, r, gold)
  if (s.offer) {
    const r = 120
    const bx = Math.min(W / 2 + R + 10, W - 40 - r)
    burst(ctx, bx, cy - R + 70, r, '#F59E0B')
    ctx.strokeStyle = alpha(deep, 0.5)
    ctx.lineWidth = 2
    ctx.setLineDash([5, 6])
    ctx.beginPath()
    ctx.arc(bx, cy - R + 70, r * 0.72, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    sealText(ctx, s.offer, bx, cy - R + 70, r * 0.7, deep)
  }
  ctx.fillStyle = ivory
  ctx.textAlign = 'center'
  ctx.font = serifFont(px, 700)
  ls.forEach((l, i) => ctx.fillText(l, W / 2, first + i * lh))
  if (s.cta) pillAt(ctx, s.cta, W / 2, ctaTop, 80, '#F59E0B', deep, text(36, 800))
  contactStrip(ctx, s, contactY, ivory, gold, text(30, 600))
}

// --- Pinterest-style templates: Cover Story, Scrapbook, Bold Sale ---------------------------------

const HAND = `'Caveat', 'Noto Sans Tamil', 'Noto Sans Devanagari', cursive`
function handFont(px: number) {
  return `700 ${px}px ${HAND}`
}

/** No words in the placeholder: the template writes the product name itself. */
const bare = (s: PosterSpec): PosterSpec => ({ ...s, product: '', shop: '' })

/** Cover Story: a fashion-magazine cover. Full-page photo, the shop name as the masthead, cover lines, an offer sticker. */
function coverStory(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn) {
  const cream = '#FFF8EE'
  const gold = '#F2C14E'
  const ink = '#1B1412'
  if (s.photo) drawCover(ctx, s.photo, 0, 0, W, H)
  else {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, '#EAD7C7')
    g.addColorStop(1, '#B58873')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    boutiqueBlock(ctx, bare(s), 'rect', 150, 330, 780, 760, {
      bg: 'rgba(0,0,0,0)', bg2: 'rgba(0,0,0,0)', dot: alpha('#FFFFFF', 0.14), fg: ink,
      dress: { a: '#8C2F45', b: '#4E1626', trim: gold, line: '#3B2A24' },
    })
  }
  let g = ctx.createLinearGradient(0, 0, 0, 470)
  g.addColorStop(0, 'rgba(12,8,8,0.62)')
  g.addColorStop(1, 'rgba(12,8,8,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, 470)
  g = ctx.createLinearGradient(0, H - 640, 0, H)
  g.addColorStop(0, 'rgba(12,8,8,0)')
  g.addColorStop(1, 'rgba(12,8,8,0.82)')
  ctx.fillStyle = g
  ctx.fillRect(0, H - 640, W, 640)
  ctx.strokeStyle = alpha('#FFFFFF', 0.75)
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, W - 56, H - 56)

  // Kicker line, then the masthead.
  const kicker = (s.product || '').toUpperCase()
  if (kicker) {
    ctx.fillStyle = cream
    ctx.textAlign = 'center'
    ctx.font = text(24, 700)
    spaced(ctx, kicker, W / 2, 96, W - 360, 9)
    ctx.fillStyle = alpha(cream, 0.6)
    ctx.fillRect(M + 20, 88, 110, 2)
    ctx.fillRect(W - M - 130, 88, 110, 2)
  }
  const mast = (s.shop || s.product || '').toUpperCase()
  const { ls, px } = fit(ctx, mast, W - 2 * M, 1, 200, 70, (n) => serifFont(n, 700))
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.font = serifFont(px, 700)
  ctx.save()
  ctx.letterSpacing = /[ऀ-෿]/.test(mast) ? '0px' : '-2px'
  ctx.fillText(ls[0] ?? '', W / 2, 130 + px * 0.8)
  ctx.restore()
  const mastBottom = 130 + px * 0.9

  if (s.offer) {
    const r = 118
    ctx.save()
    ctx.translate(W - M - r + 12, mastBottom + r + 30)
    ctx.rotate(0.16)
    rosette(ctx, 0, 0, r, gold, ink)
    sealText(ctx, s.offer, 0, 0, r * 0.72, ink)
    ctx.restore()
  }

  // Cover lines: the headline in italic serif, the call to action underlined.
  const { ls: hl, px: hp } = fit(ctx, s.headline, W - 2 * M - 60, 3, 100, 54, (n) => serifFont(n, 600, true))
  const lh = hp * 1.05
  const ctaY = H - 160
  const last = ctaY - 72
  const first = last - (hl.length - 1) * lh
  ctx.fillStyle = gold
  ctx.fillRect(M, first - hp - 24, 96, 6)
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.font = serifFont(hp, 600, true)
  hl.forEach((l, i) => ctx.fillText(l, M, first + i * lh))
  if (s.cta) {
    ctx.font = text(34, 800)
    ctx.fillStyle = gold
    const label = `${s.cta}  →`
    ctx.fillText(label, M, ctaY, W - 2 * M)
    ctx.fillRect(M, ctaY + 14, Math.min(ctx.measureText(label).width, W - 2 * M), 3)
  }
  contactStrip(ctx, s, H - 82, cream, gold, text(28, 600), 'left')
  logoAt(ctx, s.logo, W - M - 36, H - 90, 76, cream)
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = color
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, size * 0.35)
  ctx.bezierCurveTo(-size, -size * 0.3, -size * 0.45, -size, 0, -size * 0.45)
  ctx.bezierCurveTo(size * 0.45, -size, size, -size * 0.3, 0, size * 0.35)
  ctx.stroke()
  ctx.restore()
}

function starOutline(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 ? r * 0.45 : r
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.stroke()
  ctx.restore()
}

function tape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angle: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = alpha(color, 0.82)
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.strokeStyle = alpha('#FFFFFF', 0.45)
  ctx.lineWidth = 6
  for (let i = -w / 2 + 12; i < w / 2; i += 22) {
    ctx.beginPath()
    ctx.moveTo(i, -h / 2)
    ctx.lineTo(i + 14, h / 2)
    ctx.stroke()
  }
  ctx.restore()
}

/** Scrapbook: a tilted polaroid with washi tape on kraft paper, a handwritten headline, doodles and a price sticker. */
function scrapbook(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn) {
  const paper = '#F1E7DA'
  const brown = '#3B2A24'
  const coral = '#E5735C'
  const mint = '#7FBF9E'
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = alpha(brown, 0.06)
  for (let y = 60; y < H; y += 56) ctx.fillRect(0, y, W, 2)
  ctx.fillStyle = alpha(brown, 0.05)
  for (let i = 0; i < 1600; i++) ctx.fillRect((i * 97) % W, (i * 233) % H, 2, 2)

  if (s.shop) {
    ctx.fillStyle = brown
    ctx.textAlign = 'left'
    ctx.font = text(28, 800)
    spaced(ctx, s.shop.toUpperCase(), M, 104, W - 2 * M - 120, 6)
  }
  logoAt(ctx, s.logo, W - M - 40, 92, 84, '#FFFFFF')

  const pw = 640
  const ph = 740
  const py = 172
  ctx.save()
  ctx.translate(W / 2, py + ph / 2)
  ctx.rotate(-0.045)
  ctx.shadowColor = 'rgba(59,42,36,0.28)'
  ctx.shadowBlur = 34
  ctx.shadowOffsetY = 14
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(-pw / 2, -ph / 2, pw, ph)
  ctx.shadowColor = 'transparent'
  const inset = 36
  const side = pw - 2 * inset
  boutiqueBlock(ctx, bare(s), 'rect', -pw / 2 + inset, -ph / 2 + inset, side, side, {
    bg: '#FBEFE6', bg2: '#EBD3C2', dot: alpha(coral, 0.12), fg: brown,
    dress: { a: '#E5735C', b: '#B4483A', trim: '#FCE3B0', line: '#6B4B3E' },
  })
  if (s.product) {
    ctx.fillStyle = brown
    ctx.textAlign = 'center'
    const { ls, px } = fit(ctx, s.product, side - 40, 1, 66, 38, handFont)
    ctx.font = handFont(px)
    ctx.fillText(ls[0] ?? '', 0, -ph / 2 + inset + side + (ph - inset - side) / 2 + px * 0.32)
  }
  tape(ctx, -pw / 2 + 50, -ph / 2 + 4, 180, 52, -0.6, '#F4B6C2')
  tape(ctx, pw / 2 - 50, -ph / 2 + 4, 180, 52, 0.6, '#BFE3D0')
  ctx.restore()

  heart(ctx, 120, 330, 46, coral)
  heart(ctx, 975, 760, 34, coral)
  starOutline(ctx, 960, 300, 34, mint)
  starOutline(ctx, 112, 820, 26, mint)

  if (s.offer) {
    const r = 112
    ctx.save()
    ctx.translate(W / 2 + pw / 2 - 40, py + 110)
    ctx.rotate(0.22)
    ctx.shadowColor = 'rgba(0,0,0,0.22)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 6
    ctx.fillStyle = coral
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = alpha('#FFFFFF', 0.7)
    ctx.lineWidth = 3
    ctx.setLineDash([7, 7])
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    sealText(ctx, s.offer, 0, 0, r * 0.7, '#FFFFFF')
    ctx.restore()
  }

  const { ls, px } = fit(ctx, s.headline, W - 2 * M, 2, 108, 60, handFont)
  const lh = px * 0.95
  const top = py + ph + 30
  ctx.save()
  ctx.translate(W / 2, top)
  ctx.rotate(-0.02)
  ctx.fillStyle = brown
  ctx.textAlign = 'center'
  ctx.font = handFont(px)
  ls.forEach((l, i) => ctx.fillText(l, 0, px * 0.8 + i * lh))
  ctx.restore()
  const after = top + px * 0.8 + (ls.length - 1) * lh
  if (s.cta) pillAt(ctx, s.cta, W / 2, after + 34, 72, brown, paper, text(32, 800))
  contactStrip(ctx, s, H - 48, brown, coral, text(28, 600))
}

/** Bold Sale: a two-tone split, a huge headline, a tilted photo card, a starburst offer and a product-name band. */
function boldSale(ctx: CanvasRenderingContext2D, s: PosterSpec, text: FontFn, head: (px: number) => string) {
  const red = '#FF4F2E'
  const cream = '#FFF3E3'
  const ink = '#141012'
  const yellow = '#FFD23F'
  ctx.fillStyle = cream
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = red
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(W, 0)
  ctx.lineTo(W, 700)
  ctx.lineTo(0, 820)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = alpha('#FFFFFF', 0.08)
  ctx.lineWidth = 2
  for (let i = 0; i < 12; i++) {
    ctx.beginPath()
    ctx.arc(W - 60, 80, 90 + i * 60, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (s.shop) {
    ctx.fillStyle = alpha('#FFFFFF', 0.9)
    ctx.textAlign = 'left'
    ctx.font = text(28, 800)
    spaced(ctx, s.shop.toUpperCase(), M, 100, W - 2 * M - 140, 6)
  }
  logoAt(ctx, s.logo, W - M - 44, 90, 88, '#FFFFFF', false)
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  const { ls, px } = fit(ctx, s.headline.toUpperCase(), W - 2 * M, 3, 112, 62, head)
  ls.forEach((l, i) => ctx.fillText(l, M, 160 + px * 0.82 + i * px * 0.95))

  const cw = 500
  const ch = 580
  const cx = W - M - cw / 2 + 6
  const cy = 790
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(0.05)
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 18
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(-cw / 2 - 16, -ch / 2 - 16, cw + 32, ch + 32)
  ctx.shadowColor = 'transparent'
  boutiqueBlock(ctx, bare(s), 'rect', -cw / 2, -ch / 2, cw, ch, {
    bg: '#FFE1D6', bg2: '#FFC4B0', dot: alpha(red, 0.12), fg: ink,
    dress: { a: '#FF4F2E', b: '#B8321C', trim: yellow, line: '#3B2A24' },
  })
  ctx.restore()

  if (s.offer) {
    const r = 150
    ctx.save()
    ctx.translate(M + 150, 860)
    ctx.rotate(-0.12)
    burst(ctx, 0, 0, r, yellow)
    sealText(ctx, s.offer, 0, 0, r * 0.72, ink)
    ctx.restore()
  }

  // A tilted band with the product name repeated, like a shop banner.
  const word = (s.product || s.shop || '').toUpperCase()
  if (word) {
    ctx.save()
    ctx.translate(W / 2, 1140)
    ctx.rotate(-0.04)
    ctx.fillStyle = ink
    ctx.fillRect(-W, -38, W * 2, 76)
    ctx.fillStyle = yellow
    ctx.font = text(36, 900)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const unit = `${word}   ✦   `
    const uw = ctx.measureText(unit).width
    for (let x = -W; x < W; x += uw) ctx.fillText(unit, x, 2)
    ctx.restore()
  }
  if (s.cta) pillAt(ctx, s.cta, W / 2, 1208, 72, ink, yellow, text(32, 800))
  contactStrip(ctx, s, H - 34, ink, red, text(26, 600))
}
