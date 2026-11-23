/**
 * A short vertical video (9:16, about 10 seconds) made on the phone from the owner's photos.
 * Each photo slowly zooms in, the words fade in on top, and the last scene shows the call to action.
 * No upload and no AI video: the canvas is recorded in real time with MediaRecorder.
 */
import { drawCover, wrap } from './post-image'
import { THEMES, type Palette, type PosterTheme } from './poster'

export interface ReelSpec {
  photos: HTMLImageElement[]
  headline: string
  product: string
  offer: string
  cta: string
  shop: string
  theme: PosterTheme
  palette?: Palette | null
  logo?: HTMLImageElement | null
}

const W = 720
const H = 1280
const SCENE = 2.6 // seconds per scene
const FADE = 0.45
const FPS = 30

/** The best format this browser can record. Instagram and WhatsApp prefer MP4. */
export function reelFormat() {
  const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  const type = typeof MediaRecorder === 'undefined' ? '' : types.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
  return { type, ext: type.startsWith('video/mp4') ? 'mp4' : 'webm' }
}

export const canMakeReel = () => typeof MediaRecorder !== 'undefined' && !!reelFormat().type && 'captureStream' in HTMLCanvasElement.prototype

function cssVar(name: string, fallback: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

type Scene = { photo: HTMLImageElement | null; kind: 'intro' | 'middle' | 'end' }

function scenesOf(s: ReelSpec): Scene[] {
  const p = s.photos
  if (p.length === 0) return [{ photo: null, kind: 'intro' }, { photo: null, kind: 'middle' }, { photo: null, kind: 'end' }]
  if (p.length === 1) return [{ photo: p[0], kind: 'intro' }, { photo: p[0], kind: 'middle' }, { photo: p[0], kind: 'end' }]
  if (p.length === 2) return [{ photo: p[0], kind: 'intro' }, { photo: p[1], kind: 'middle' }, { photo: p[0], kind: 'end' }]
  return p.slice(0, 4).map((photo, i, all) => ({ photo, kind: i === 0 ? 'intro' : i === all.length - 1 ? 'end' : 'middle' }))
}

export function reelSeconds(s: Pick<ReelSpec, 'photos'>) {
  return Math.max(3, Math.min(4, s.photos.length || 3)) * SCENE
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)

function pill(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, bg: string, fg: string, font: string, alpha: number) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = font
  const w = Math.min(W - 80, ctx.measureText(text).width + 72)
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(cx - w / 2, cy - 42, w, 84, 42)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cx, cy + 2, W - 120)
  ctx.restore()
}

/** Draws one frame at time t (seconds). */
function frame(ctx: CanvasRenderingContext2D, s: ReelSpec, scenes: Scene[], t: number, fonts: { head: (px: number) => string; text: (px: number) => string }) {
  const th = s.palette ?? THEMES[s.theme]
  const idx = Math.min(scenes.length - 1, Math.floor(t / SCENE))
  const local = t - idx * SCENE

  const drawScene = (i: number, at: number, alpha: number) => {
    const sc = scenes[i]
    ctx.save()
    ctx.globalAlpha = alpha
    if (sc.photo) {
      const z = 1 + 0.12 * (at / SCENE)
      const w = W * z
      const h = H * z
      drawCover(ctx, sc.photo, (W - w) / 2, (H - h) / 2 - (i % 2 ? 20 : -20) * (at / SCENE), w, h)
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H)
      g.addColorStop(0, th.bg)
      g.addColorStop(1, th.panel)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    }
    ctx.restore()
  }

  ctx.fillStyle = th.bg
  ctx.fillRect(0, 0, W, H)
  drawScene(idx, local, 1)
  // Cross-fade into the next scene.
  if (idx + 1 < scenes.length && local > SCENE - FADE) drawScene(idx + 1, local - (SCENE - FADE), (local - (SCENE - FADE)) / FADE)

  // Shade the bottom so the words are easy to read on any photo.
  const g = ctx.createLinearGradient(0, H * 0.45, 0, H)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.72)')
  ctx.fillStyle = g
  ctx.fillRect(0, H * 0.45, W, H * 0.55)

  // Shop name, top left, on every scene.
  if (s.shop) {
    ctx.save()
    ctx.font = fonts.text(26)
    const label = s.shop.toUpperCase()
    const w = Math.min(W - 80, ctx.measureText(label).width + 40)
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.beginPath()
    ctx.roundRect(40, 56, w, 52, 26)
    ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 60, 83, W - 120)
    ctx.restore()
  }

  if (s.logo) {
    ctx.save()
    const size = 96
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.beginPath()
    ctx.roundRect(W - 40 - size, 40, size, size, 22)
    ctx.fill()
    const r = Math.min((size - 16) / s.logo.width, (size - 16) / s.logo.height)
    ctx.drawImage(s.logo, W - 40 - size + (size - s.logo.width * r) / 2, 40 + (size - s.logo.height * r) / 2, s.logo.width * r, s.logo.height * r)
    ctx.restore()
  }

  const kind = scenes[idx].kind
  const a = ease(local / 0.6) * (idx + 1 < scenes.length ? 1 - ease((local - (SCENE - FADE)) / FADE) : 1)
  const rise = (1 - ease(local / 0.6)) * 40
  ctx.save()
  ctx.globalAlpha = a
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 12
  if (kind === 'intro') {
    ctx.font = fonts.head(84)
    const ls = wrap(ctx, s.headline, W - 100, 3)
    ls.forEach((l, i) => ctx.fillText(l, 50, H - 200 - (ls.length - 1 - i) * 92 + rise))
  } else if (kind === 'middle') {
    ctx.font = fonts.head(60)
    const ls = wrap(ctx, s.product || s.headline, W - 100, 2)
    ls.forEach((l, i) => ctx.fillText(l, 50, H - 230 - (ls.length - 1 - i) * 70 + rise))
    if (s.offer) {
      ctx.shadowBlur = 0
      pill(ctx, s.offer, W / 2, H - 130 + rise, th.accent, th.accentFg, fonts.head(36), a)
    }
  } else {
    ctx.font = fonts.head(64)
    const ls = wrap(ctx, s.headline, W - 100, 2)
    ls.forEach((l, i) => ctx.fillText(l, 50, H - 270 - (ls.length - 1 - i) * 74 + rise))
    ctx.shadowBlur = 0
    if (s.cta) pill(ctx, s.cta, W / 2, H - 150 + rise, th.accent, th.accentFg, fonts.head(38), a)
  }
  ctx.restore()
}

/** The first frame, as a picture (for the preview before the video is made). */
export async function reelCover(s: ReelSpec): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const fonts = await loadFonts(s)
  frame(ctx, s, scenesOf(s), 0.9, fonts)
  return canvas.toDataURL('image/jpeg', 0.85)
}

async function loadFonts(s: ReelSpec) {
  const display = cssVar('--font-display', 'sans-serif')
  const body = cssVar('--font-sans', 'sans-serif')
  const head = (px: number) => `800 ${px}px ${display}`
  const text = (px: number) => `700 ${px}px ${body}`
  const sample = `${s.headline}${s.product}${s.offer}${s.cta}${s.shop}` || 'A'
  await Promise.all([document.fonts.load(head(80), sample), document.fonts.load(text(30), sample)]).catch(() => undefined)
  return { head, text }
}

/** Records the video. `onProgress` gets 0..1. Resolves with the video file. */
export async function renderReel(s: ReelSpec, onProgress?: (p: number) => void): Promise<Blob> {
  const { type } = reelFormat()
  if (!type) throw new Error('no-recorder')
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const fonts = await loadFonts(s)
  const scenes = scenesOf(s)
  const total = scenes.length * SCENE
  frame(ctx, s, scenes, 0, fonts)

  const stream = canvas.captureStream(FPS)
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3_500_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: type.split(';')[0] }))
  })
  rec.start(250)
  const start = performance.now()
  await new Promise<void>((resolve) => {
    // setTimeout (not requestAnimationFrame) keeps drawing if the owner switches apps for a moment.
    const tick = () => {
      const t = (performance.now() - start) / 1000
      frame(ctx, s, scenes, Math.min(t, total), fonts)
      onProgress?.(Math.min(1, t / total))
      if (t >= total) resolve()
      else setTimeout(tick, 1000 / FPS)
    }
    tick()
  })
  rec.stop()
  stream.getTracks().forEach((tr) => tr.stop())
  return done
}
