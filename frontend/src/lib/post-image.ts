/**
 * Draws a ready-to-post Instagram square (1080 x 1080) from the owner's own photo, on the phone.
 * No upload and no AI cost: the photo never leaves the device until they share it.
 */

export type PostStyle = 'clean' | 'frame' | 'offer'
export interface PostOptions {
  style: PostStyle
  color: string
  headline: string
  price: string
  name: string
}

const SIZE = 1080

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

function cssVar(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/** Draws the image to fill the box, cropping the overflow (like CSS object-fit: cover). */
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r = 0) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / scale
  const sh = h / scale
  const sx = (img.naturalWidth - sw) / 2
  const sy = (img.naturalHeight - sh) / 2
  ctx.save()
  if (r) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.clip()
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
  ctx.restore()
}

/** Splits text into at most `max` lines that fit `width`; the last line ends with … if cut. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const words = text.trim().split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (ctx.measureText(next).width <= width || !line) line = next
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  if (lines.length > max) {
    const kept = lines.slice(0, max)
    let last = kept[max - 1]
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1)
    kept[max - 1] = `${last.trimEnd()}…`
    return kept
  }
  return lines
}

function pill(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string, font: string, align: 'left' | 'right' = 'left') {
  ctx.save()
  ctx.font = font
  const w = ctx.measureText(text).width + 56
  const h = 84
  const left = align === 'right' ? x - w : x
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(left, y, w, h, h / 2)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, left + 28, y + h / 2 + 2)
  ctx.restore()
}

export async function renderPost(img: HTMLImageElement, o: PostOptions): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  const display = cssVar('--font-display', 'sans-serif')
  const body = cssVar('--font-sans', 'sans-serif')
  const head = (px: number) => `800 ${px}px ${display}`
  const small = (px: number, w = 600) => `${w} ${px}px ${body}`
  // Make sure the fonts (and Tamil / Hindi glyphs) are ready before drawing text.
  await Promise.all([
    document.fonts.load(head(80), o.headline || 'A'), document.fonts.load(small(36), `${o.name}${o.price}` || 'A'),
  ]).catch(() => undefined)

  ctx.textBaseline = 'alphabetic'
  if (o.style === 'clean') {
    drawCover(ctx, img, 0, 0, SIZE, SIZE)
    const g = ctx.createLinearGradient(0, SIZE * 0.45, 0, SIZE)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.78)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, SIZE, SIZE)
    if (o.price) pill(ctx, o.price, SIZE - 60, 60, '#ffffff', '#16163F', head(46), 'right')
    ctx.font = head(84)
    const lines = wrap(ctx, o.headline, SIZE - 144, 2)
    ctx.fillStyle = '#ffffff'
    let y = SIZE - 96 - (o.name ? 56 : 0) - (lines.length - 1) * 96
    for (const l of lines) {
      ctx.fillText(l, 72, y)
      y += 96
    }
    if (o.name) {
      ctx.font = small(36)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillText(o.name, 72, SIZE - 72)
    }
  } else if (o.style === 'frame') {
    ctx.fillStyle = o.color
    ctx.fillRect(0, 0, SIZE, SIZE)
    drawCover(ctx, img, 56, 56, SIZE - 112, 744, 36)
    if (o.price) pill(ctx, o.price, 88, 88, '#ffffff', '#16163F', head(44))
    ctx.font = head(70)
    const lines = wrap(ctx, o.headline, SIZE - 144, 2)
    ctx.fillStyle = '#ffffff'
    let y = 800 + (lines.length === 1 ? 118 : 90)
    for (const l of lines) {
      ctx.fillText(l, 72, y)
      y += 80
    }
    if (o.name) {
      ctx.font = small(34)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.textAlign = 'right'
      ctx.fillText(o.name, SIZE - 72, SIZE - 40)
      ctx.textAlign = 'left'
    }
  } else {
    drawCover(ctx, img, 0, 0, SIZE, 620)
    ctx.fillStyle = o.color
    ctx.fillRect(0, 620, SIZE, SIZE - 620)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = head(76)
    const lines = wrap(ctx, o.headline, SIZE - 144, 2)
    let y = 720 + (lines.length === 1 ? 20 : 0)
    for (const l of lines) {
      ctx.fillText(l, SIZE / 2, y)
      y += 86
    }
    if (o.price) {
      ctx.font = head(96)
      ctx.fillText(o.price, SIZE / 2, y + 70)
    }
    if (o.name) {
      ctx.font = small(34)
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      ctx.fillText(o.name, SIZE / 2, SIZE - 40)
    }
    ctx.textAlign = 'left'
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('render'))), 'image/jpeg', 0.92))
}

/** A short headline from the caption: its first phrase (up to an emoji or full stop), without hashtags or price. */
export function headlineFrom(caption: string) {
  const text = caption.replace(/#\S+/g, '').replace(/(?:Rs\.?|₹)\s?\d[\d,]*/gi, '')
  const parts = text.split(/[.!?\n]|\p{Extended_Pictographic}/u).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean)
  // Skip a greeting ("Hello", "Hi there") and use the first real phrase.
  let first = parts.find((p) => p.length >= 10) ?? parts[0] ?? ''
  if (first.length > 34) first = first.slice(0, first.lastIndexOf(' ', 34) > 12 ? first.lastIndexOf(' ', 34) : 34)
  return first.replace(/[\s:,;–-]+$/, '')
}

/** A price written in the caption, such as "Rs 899" or "₹1,299". */
export function priceFrom(caption: string) {
  const m = caption.match(/(?:Rs\.?|₹)\s?\d[\d,]*/i)
  return m ? m[0].replace(/^Rs\.?\s?/i, '₹') : ''
}
