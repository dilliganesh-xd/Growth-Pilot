/**
 * The logo and product photos a visitor adds while describing the business (before signing up).
 * They stay on the phone (memory, plus local storage when it fits) and go to the server right after sign-up.
 */
import { api, upload } from './api'
import { loadImageUrl } from './poster'

export interface GuestMedia { logo: Blob | null; photos: Blob[] }

const KEY = 'gp.guestMedia'
export const MAX_PHOTOS = 6
let mem: GuestMedia = { logo: null, photos: [] }
let restoring: Promise<void> | null = null

/** Phone photos are big: a 1600 px JPEG is plenty for ads (logos: 512 px PNG, keeping see-through edges). */
export async function shrinkImage(file: Blob, max = 1600, type: 'image/jpeg' | 'image/png' = 'image/jpeg'): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImageUrl(url)
    const r = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * r)
    c.height = Math.round(img.height * r)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('image'))), type, 0.86))
  } finally {
    URL.revokeObjectURL(url)
  }
}

const toDataUrl = (b: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result))
  r.onerror = reject
  r.readAsDataURL(b)
})
const fromDataUrl = (s: string) => fetch(s).then((r) => r.blob())

async function persist() {
  try {
    const data = { logo: mem.logo ? await toDataUrl(mem.logo) : null, photos: await Promise.all(mem.photos.map(toDataUrl)) }
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // Too big for storage or private mode: they stay in memory for this visit.
  }
}

/** What the visitor added so far (restored from storage after a reload). Everyone who asks waits for the same restore. */
export async function loadGuestMedia(): Promise<GuestMedia> {
  restoring ??= restore()
  await restoring
  return mem
}

async function restore() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw || mem.logo || mem.photos.length) return
    const d = JSON.parse(raw) as { logo: string | null; photos: string[] }
    const found = { logo: d.logo ? await fromDataUrl(d.logo) : null, photos: await Promise.all(d.photos.map(fromDataUrl)) }
    if (!mem.logo && !mem.photos.length) mem = found // unless they added something meanwhile
  } catch {
    // Nothing usable saved.
  }
}

export async function setGuestMedia(m: GuestMedia) {
  mem = { logo: m.logo, photos: m.photos.slice(0, MAX_PHOTOS) }
  await persist()
}

export function clearGuestMedia() {
  mem = { logo: null, photos: [] }
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing saved.
  }
}

/** After sign-up (or for a signed-in owner): the logo goes to the brand kit, the photos to Product photos. */
export async function uploadGuestMedia() {
  const m = await loadGuestMedia()
  if (m.logo) await api.post('business/logo', { data_url: await toDataUrl(m.logo) })
  for (let i = 0; i < m.photos.length; i++) {
    const form = new FormData()
    form.append('image', m.photos[i], `product-${i + 1}.jpg`)
    await upload('photos', form)
  }
  clearGuestMedia()
}
