/**
 * Brand identity (central business profile) for posters and videos: the owner's two colours become a
 * poster palette, and their logo is loaded once for drawing.
 */
import { useEffect, useMemo, useState } from 'react'
import { loadImageUrl, type Palette, type PosterStyle } from './poster'
import { useBusiness } from './queries'
import type { Brand } from './types'

function hex(c: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(c)
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}

/** True when white text is easier to read on this colour. */
export function isDark(c: string) {
  const rgb = hex(c)
  if (!rgb) return true
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.42
}

function mix(c: string, other: string, amount: number) {
  const a = hex(c)
  const b = hex(other)
  if (!a || !b) return c
  const v = a.map((x, i) => Math.round(x + (b[i] - x) * amount))
  return `#${v.map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

export function brandPalette(brand: Brand | undefined | null): Palette | null {
  if (!brand?.primary) return null
  const dark = isDark(brand.primary)
  const accent = brand.secondary || (dark ? '#F5B83D' : '#16163F')
  return {
    bg: brand.primary,
    panel: mix(brand.primary, dark ? '#FFFFFF' : '#000000', 0.12),
    fg: dark ? '#FFFFFF' : '#16163F',
    soft: dark ? 'rgba(255,255,255,0.75)' : 'rgba(22,22,63,0.65)',
    accent,
    accentFg: isDark(accent) ? '#FFFFFF' : '#16163F',
  }
}

/** The brand palette and logo image, ready for renderPoster / renderReel. */
export function useBrandAssets() {
  const { data } = useBusiness()
  const brand = data?.brand
  const palette = useMemo(() => brandPalette(brand), [brand])
  const [logo, setLogo] = useState<HTMLImageElement | null>(null)
  const url = brand?.logo ?? ''
  useEffect(() => {
    let alive = true
    if (!url) {
      setLogo(null)
      return
    }
    loadImageUrl(url).then((img) => alive && setLogo(img)).catch(() => alive && setLogo(null))
    return () => {
      alive = false
    }
  }, [url])
  const style: PosterStyle = brand?.theme || 'elegant'
  const colors = useMemo(() => (brand?.primary ? { primary: brand.primary, secondary: brand.secondary || '#F5B83D' } : null), [brand?.primary, brand?.secondary])
  const contact = useMemo(() => ({ phone: brand?.phone || brand?.account_phone || '', instagram: brand?.instagram ?? '' }), [brand?.phone, brand?.account_phone, brand?.instagram])
  // Without a photo, posters draw a kurti for clothes shops and the product's first letter for everyone else.
  const art: 'garment' | 'monogram' = /boutique|fashion/i.test(data?.segment?.en ?? '') ? 'garment' : 'monogram'
  return { brand, palette, logo: url ? logo : null, style, colors, contact, art, complete: !!brand?.complete }
}
