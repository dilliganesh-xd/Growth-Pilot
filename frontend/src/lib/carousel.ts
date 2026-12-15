/**
 * Instagram carousels, drawn on the phone: 4:5 slides (1080 x 1350) in the brand's colours.
 *   1      cover: the product photo, the headline and "swipe"
 *   2..n-1 one point per slide, with a big number
 *   n      the call to action: WhatsApp us, the shop name and number
 * Text in Tamil and Hindi comes out right because the phone draws it with its own fonts.
 */
import { H, THEMES, W, type Palette } from './poster'

export interface CarouselSpec {
  slides: string[] // headline, points..., call to action
  product: string
  shop: string
  phone: string
  palette: Palette | null
  logo: HTMLImageElement | null
  photo: HTMLImageElement | null
  swipe: string // "Swipe" in the owner's language
  whatsapp: string // "WhatsApp us" in the owner's language
}

function cssVar(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Breaks text into lines that fit `width`, shrinking the font until it fits in `maxLines`. Returns the size used. */
function fitLines(ctx: CanvasRenderingContext2D, text: string, width: number, font: (px: number) => string, start: number, maxLines: number) {
  for (let px = start; px >= 36; px -= 4) {
    ctx.font = font(px)
    const words = text.split(/\s+/)
    const out: string[] = []
    let line = ''
    for (const w of words) {
      const next = line ? `${line} ${w}` : w
      if (ctx.measureText(next).width <= width || !line) line = next
      else {
        out.push(line)
        line = w
      }
    }
    if (line) out.push(line)
    if (out.length <= maxLines && out.every((l) => ctx.measureText(l).width <= width)) return { px, lines: out }
  }
  ctx.font = font(36)
  return { px: 36, lines: [text] }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s
  const sh = h / s
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

function header(ctx: CanvasRenderingContext2D, s: CarouselSpec, p: Palette, n: number, total: number, text: (px: number, w?: number) => string, fg: string) {
  if (s.logo) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(110, 110, 46, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.clip()
    const k = Math.min(80 / s.logo.width, 80 / s.logo.height)
    ctx.drawImage(s.logo, 110 - (s.logo.width * k) / 2, 110 - (s.logo.height * k) / 2, s.logo.width * k, s.logo.height * k)
    ctx.restore()
  }
  ctx.font = text(30, 700)
  ctx.fillStyle = fg
  ctx.textAlign = 'left'
  if (s.shop) ctx.fillText(s.shop.toUpperCase(), s.logo ? 176 : 64, 122)
  const label = `${n}/${total}`
  ctx.font = text(28, 700)
  const w = ctx.measureText(label).width + 40
  roundRect(ctx, W - 64 - w, 84, w, 52, 26)
  ctx.fillStyle = p.accent
  ctx.fill()
  ctx.fillStyle = p.accentFg
  ctx.textAlign = 'center'
  ctx.fillText(label, W - 64 - w / 2, 120)
}

async function slide(s: CarouselSpec, i: number): Promise<Blob> {
  const p = s.palette ?? THEMES.navy
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const display = cssVar('--font-display', 'sans-serif')
  const body = cssVar('--font-sans', 'sans-serif')
  const head = (px: number) => `800 ${px}px ${display}`
  const text = (px: number, w = 600) => `${w} ${px}px ${body}`
  await Promise.all([document.fonts.load(head(80), s.slides.join(' ')), document.fonts.load(text(40), s.slides.join(' '))]).catch(() => undefined)
  const total = s.slides.length
  const last = i === total - 1
  const words = s.slides[i]

  if (i === 0) {
    // Cover: photo on top, the headline under it, and a nudge to swipe.
    ctx.fillStyle = p.bg
    ctx.fillRect(0, 0, W, H)
    const top = 180
    const ph = 700
    ctx.save()
    roundRect(ctx, 64, top, W - 128, ph, 36)
    ctx.clip()
    if (s.photo) cover(ctx, s.photo, 64, top, W - 128, ph)
    else {
      ctx.fillStyle = p.panel
      ctx.fillRect(64, top, W - 128, ph)
      ctx.fillStyle = p.accent
      ctx.font = head(320)
      ctx.textAlign = 'center'
      ctx.fillText((s.product || s.shop || 'A').slice(0, 1).toUpperCase(), W / 2, top + ph / 2 + 110)
    }
    ctx.restore()
    header(ctx, s, p, 1, total, text, p.fg)
    const fit = fitLines(ctx, words, W - 128, head, 92, 2)
    ctx.fillStyle = p.fg
    ctx.textAlign = 'left'
    fit.lines.forEach((l, k) => ctx.fillText(l, 64, top + ph + 120 + k * fit.px * 1.08))
    if (s.product) {
      ctx.font = text(40)
      ctx.fillStyle = p.soft
      ctx.fillText(s.product, 64, top + ph + 120 + fit.lines.length * fit.px * 1.08 + 20)
    }
    ctx.font = text(34, 700)
    ctx.fillStyle = p.accent
    ctx.textAlign = 'right'
    ctx.fillText(`${s.swipe} →`, W - 64, H - 70)
  } else if (!last) {
    // A point: big number, the point in large type.
    ctx.fillStyle = i % 2 ? p.panel : p.bg
    ctx.fillRect(0, 0, W, H)
    header(ctx, s, p, i + 1, total, text, p.fg)
    ctx.fillStyle = p.accent
    ctx.font = head(220)
    ctx.textAlign = 'left'
    ctx.fillText(String(i).padStart(2, '0'), 64, 470)
    const fit = fitLines(ctx, words, W - 128, head, 104, 4)
    ctx.fillStyle = p.fg
    fit.lines.forEach((l, k) => ctx.fillText(l, 64, 640 + k * fit.px * 1.12))
    ctx.fillStyle = p.soft
    ctx.fillRect(64, H - 150, 120, 8)
    ctx.font = text(34, 700)
    ctx.fillStyle = p.soft
    ctx.textAlign = 'right'
    ctx.fillText(`${s.swipe} →`, W - 64, H - 70)
  } else {
    // The call to action on the accent colour, with the shop's number.
    ctx.fillStyle = p.accent
    ctx.fillRect(0, 0, W, H)
    header(ctx, s, { ...p, accent: p.accentFg, accentFg: p.accent }, total, total, text, p.accentFg)
    const fit = fitLines(ctx, words, W - 160, head, 120, 3)
    ctx.fillStyle = p.accentFg
    ctx.textAlign = 'center'
    const y0 = 560 - ((fit.lines.length - 1) * fit.px * 1.1) / 2
    fit.lines.forEach((l, k) => ctx.fillText(l, W / 2, y0 + k * fit.px * 1.1))
    // A WhatsApp-green button with the number.
    const label = s.phone ? `${s.whatsapp} · ${s.phone}` : s.whatsapp
    ctx.font = text(44, 800)
    const bw = Math.min(W - 128, ctx.measureText(label).width + 120)
    roundRect(ctx, (W - bw) / 2, 820, bw, 120, 60)
    ctx.fillStyle = '#1F9D55'
    ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(label, W / 2, 898)
    if (s.shop) {
      ctx.font = text(40, 700)
      ctx.fillStyle = p.accentFg
      ctx.fillText(s.shop, W / 2, 1060)
    }
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no blob'))), 'image/png'))
}

/** Every slide as a PNG, in order. */
export async function renderCarousel(s: CarouselSpec): Promise<Blob[]> {
  const out: Blob[] = []
  for (let i = 0; i < s.slides.length; i++) out.push(await slide(s, i))
  return out
}
