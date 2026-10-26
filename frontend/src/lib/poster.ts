/**
 * Campaign Studio posters (1080 x 1350, the Instagram feed and WhatsApp status size), drawn on the phone.
 * The AI writes the words; we draw them in proper fonts, so Tamil and Hindi letters are always right.
 * Layers, bottom to top: colour layout, the owner's photo (or a clean block), headline, offer, shop name and call to action.
 * The offer badge shows exactly what the owner typed.
 */
import { drawCover, wrap } from './post-image'

export type PosterLayout = 'new' | 'style' | 'offer'
export type PosterTheme = 'navy' | 'green' | 'rose' | 'cream'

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
  const t = THEMES[s.theme]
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

  const t = THEMES[s.theme]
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
    ctx.font = head(88)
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
