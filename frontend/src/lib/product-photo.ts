/**
 * The owner's main product photo from the brand kit. It stays on the phone (like every photo in the app):
 * resized to 1200 px and kept as a JPEG in local storage, then used by every poster and the style previews.
 * Without one, the first product photo the owner uploaded (at sign-up or in My Business) is used instead.
 */
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useMe } from '@/lib/queries'
import type { ProductPhotoData } from '@/lib/types'

const KEY = 'gp.productPhoto'
const EVENT = 'gp-product-photo'
const MAX = 1200

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function toImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/** Resize and keep the photo; returns false if the file is not a picture. */
export async function saveProductPhoto(file: File): Promise<boolean> {
  if (!file.type.startsWith('image/')) return false
  const url = URL.createObjectURL(file)
  try {
    const img = await toImage(url)
    const r = Math.min(1, MAX / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * r)
    c.height = Math.round(img.height * r)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    const data = c.toDataURL('image/jpeg', 0.85)
    try {
      localStorage.setItem(KEY, data)
    } catch {
      // Storage full or private mode: it still works for this visit.
      memory = data
    }
    window.dispatchEvent(new Event(EVENT))
    return true
  } catch {
    return false
  } finally {
    URL.revokeObjectURL(url)
  }
}

let memory: string | null = null

export function clearProductPhoto() {
  memory = null
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing to clear.
  }
  window.dispatchEvent(new Event(EVENT))
}

/** The saved product photo as an image ready for the poster renderer (null until one is added). */
export function useProductPhoto() {
  const [local, setSrc] = useState<string | null>(() => read() ?? memory)
  const { data: me } = useMe()
  const { data: uploaded } = useQuery({
    queryKey: ['photos'], queryFn: () => api.get<{ photos: ProductPhotoData[] }>('photos'), enabled: !local && !!me,
  })
  const src = local ?? uploaded?.photos[0]?.url ?? null
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    const sync = () => setSrc(read() ?? memory)
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [])
  useEffect(() => {
    let alive = true
    if (!src) {
      setImg(null)
      return
    }
    toImage(src).then((i) => alive && setImg(i)).catch(() => alive && setImg(null))
    return () => {
      alive = false
    }
  }, [src])
  return { src, img }
}
