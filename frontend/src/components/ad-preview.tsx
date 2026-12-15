import {
  CheckCircle as PCheck, FacebookLogo as PFacebook, Globe as PGlobe, InstagramLogo as PInstagram, Pause as PPause, Play as PPlay, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { loadAdDesign, saveAdDesign, type AdDesignKey } from '@/lib/ad-design'
import { useBrandAssets } from '@/lib/brand'
import { POSTER_TEMPLATES, renderPoster, STYLE_TEMPLATE, type PosterTemplate } from '@/lib/poster'
import { useProductPhoto } from '@/lib/product-photo'
import { useBusiness, usePhotos } from '@/lib/queries'
import { usePhotoImages } from './product-photos'
import type { AdData } from '@/lib/types'
import { cn } from '@/lib/utils'

type AdWords = Pick<AdData, 'poster_headline' | 'poster_cta' | 'product' | 'offer'>

export interface AdDesign { template: PosterTemplate; url: string; blob: Blob }
const SHOW_MS = 2800
const PICKED_MS = 5000 // the owner's pick stays a little longer, then the others keep taking turns

/**
 * The ad's picture in every poster design, drawn on the phone with the brand kit and the product photo. The designs
 * keep taking turns, also after the owner taps one; that pick is remembered for the ad. `only`: draw just the current design.
 */
export function useAdDesigns(ad: AdWords | null, { id, guest, only = false }: {
  id: AdDesignKey
  guest?: { shop: string; category: string; photo?: HTMLImageElement | null; logo?: HTMLImageElement | null }
  only?: boolean
}) {
  const { data: biz } = useBusiness()
  const shop = guest?.shop ?? biz?.fields.shop_name ?? ''
  const brand = useBrandAssets()
  const { palette, style, colors, contact } = brand
  const logo = guest ? guest.logo ?? null : brand.logo
  const art = guest ? (guest.category === 'boutique' ? 'garment' : 'monogram') : brand.art
  // Their own product photo: the one they added before signing up, else the first saved one, else the brand-kit photo.
  const { data: saved } = usePhotos()
  const savedImgs = usePhotoImages(guest ? undefined : saved?.photos)
  const { img: kitPhoto } = useProductPhoto()
  const photo = guest ? guest.photo ?? null : savedImgs[0] ?? kitPhoto

  // The brand kit's own design first, then the others.
  const order = useMemo(() => {
    const first = STYLE_TEMPLATE[style] ?? 'royal'
    return [first, ...POSTER_TEMPLATES.filter((x) => x !== first)]
  }, [style])
  const [picked, setPicked] = useState<PosterTemplate | null>(() => loadAdDesign(id))
  const [showing, setShowing] = useState<PosterTemplate | null>(null)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const current = showing ?? picked ?? order[0]

  const [drawn, setDrawn] = useState<Partial<Record<PosterTemplate, AdDesign>>>({})
  const urls = useRef(new Set<string>())
  const key = ad ? `${ad.poster_headline}|${ad.poster_cta}|${ad.product}|${ad.offer}` : ''
  useEffect(() => {
    if (!ad) return
    let alive = true
    const timer = setTimeout(async () => {
      // One at a time, the one on screen first, so the page never waits for all of them.
      for (const template of only ? [current] : [current, ...order.filter((x) => x !== current)]) {
        const blob = await renderPoster({
          template, layout: ad.offer ? 'offer' : 'new', theme: 'navy', colors, contact, palette, logo, photo,
          headline: ad.poster_headline, cta: ad.poster_cta, product: ad.product, offer: ad.offer, shop, art,
        }).catch(() => null)
        if (!alive) return
        if (!blob) continue
        const url = URL.createObjectURL(blob)
        urls.current.add(url)
        setDrawn((d) => {
          const old = d[template]?.url
          if (old) setTimeout(() => { URL.revokeObjectURL(old); urls.current.delete(old) }, 1000)
          return { ...d, [template]: { template, url, blob } }
        })
      }
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
    // `current` only decides who is drawn first: changing design must not redraw them all.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, shop, art, photo, logo, order, colors, contact, palette, only])
  useEffect(() => {
    const all = urls.current
    return () => all.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  // Only designs already drawn take a turn.
  useEffect(() => {
    if (!playing || only) return
    const timer = setTimeout(() => {
      const ready = order.filter((x) => drawn[x])
      if (ready.length > 1) setShowing(ready[(ready.indexOf(current) + 1) % ready.length])
    }, current === picked ? PICKED_MS : SHOW_MS)
    return () => clearTimeout(timer)
  }, [playing, only, order, drawn, current, picked])

  const pick = (design: PosterTemplate) => {
    setShowing(design)
    setPicked(design)
    saveAdDesign(id, design)
  }
  return { order, drawn, current, picked, playing, setPlaying, pick, url: drawn[current]?.url ?? '', blob: drawn[current]?.blob ?? null }
}
type AdDesigns = ReturnType<typeof useAdDesigns>

/** The picture inside the ad: each design slides in over the one before it. */
function DesignStage({ d, alt }: { d: AdDesigns; alt: string }) {
  const [turn, setTurn] = useState<{ on: PosterTemplate; under: PosterTemplate | null }>({ on: d.current, under: null })
  if (turn.on !== d.current) setTurn({ on: d.current, under: turn.on })
  const { under } = turn
  return d.order.map((x) => {
    const p = d.drawn[x]
    if (!p) return null
    const on = x === d.current
    return (
      <img key={x} src={p.url} alt={on ? alt : ''} aria-hidden={!on}
        className={cn('absolute inset-0 h-full w-full object-cover', on ? 'z-20' : x === under ? 'z-10' : 'invisible', on && under && 'animate-design-in')} />
    )
  })
}

/** Under the ad: every design as a small picture to tap, and a pause button for the slideshow. */
export function DesignPicker({ d, className }: { d: AdDesigns; className?: string }) {
  const { t } = useT()
  const name = (x: PosterTemplate) => t(`posters.templates.${x}`)
  return (
    <div className={cn('mx-auto w-full max-w-[380px]', className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted">{d.picked ? t('adDesigns.picked', { name: name(d.picked) }) : t('adDesigns.tap')}</p>
        <button type="button" onClick={() => d.setPlaying(!d.playing)}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary">
          {d.playing ? <PPause weight="fill" className="h-4 w-4" /> : <PPlay weight="fill" className="h-4 w-4" />}{t(d.playing ? 'adDesigns.pause' : 'adDesigns.play')}
        </button>
      </div>
      <div className="mt-1 grid grid-cols-6 gap-2" role="group" aria-label={t('adDesigns.label')}>
        {d.order.map((x) => (
          <button key={x} type="button" disabled={!d.drawn[x]} onClick={() => d.pick(x)} aria-pressed={d.picked === x} aria-label={name(x)} title={name(x)}
            className={cn('relative aspect-[4/5] min-w-0 cursor-pointer overflow-hidden rounded-lg bg-surface-2 ring-2 ring-offset-2 ring-offset-bg transition-shadow duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
              d.current === x ? 'ring-primary' : 'ring-transparent hover:ring-line')}>
            {d.drawn[x] ? <img src={d.drawn[x].url} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full animate-pulse bg-line" />}
            {d.picked === x && <PCheck weight="fill" className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-white text-primary" />}
          </button>
        ))}
      </div>
    </div>
  )
}

/** An Instagram (default) or Facebook feed ad as people will see it, with the "Send message" (WhatsApp) button. */
export function AdMock({ ad, url, platform = 'instagram', className, shopName, video, logoSrc, designs }: { ad: Pick<AdData, 'headline' | 'primary_text'>; url: string; platform?: 'facebook' | 'instagram'; className?: string; shopName?: string; video?: boolean; logoSrc?: string; designs?: AdDesigns }) {
  const { t } = useT()
  const { data: biz } = useBusiness()
  const { logo } = useBrandAssets()
  const shop = shopName || biz?.fields.shop_name || t('v2.ad.yourBusiness')
  const avatar = logoSrc || logo?.src
  const insta = platform === 'instagram'
  return (
    <div className={cn('mx-auto w-full max-w-[380px] overflow-hidden rounded-2xl border border-line bg-white text-[#1c1e21] shadow-card', className)}>
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e4e6eb] text-sm font-bold">
          {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : shop.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">{insta ? shop.toLowerCase().replace(/\s+/g, '') : shop}</p>
          <p className="flex items-center gap-1 text-[12px] text-[#65676b]">{t('v2.ad.sponsored')}{!insta && <PGlobe className="h-3 w-3" />}</p>
        </div>
        {insta ? <PInstagram weight="fill" className="h-5 w-5 text-[#DD2A7B]" /> : <PFacebook weight="fill" className="h-5 w-5 text-[#1877F2]" />}
      </div>
      {!insta && <p className="whitespace-pre-line px-3 pb-2.5 text-[14px] leading-snug">{ad.primary_text}</p>}
      <div className="relative isolate aspect-[4/5] overflow-hidden bg-[#f0f2f5]">
        {url && designs ? <DesignStage d={designs} alt={ad.headline} /> : url && video ? <video src={url} muted loop autoPlay playsInline controls className="h-full w-full object-cover" /> : url ? <img src={url} alt={ad.headline} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-[#65676b]" /></div>}
      </div>
      <div className="flex items-center gap-3 bg-[#f0f2f5] px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase text-[#65676b]">WhatsApp</p>
          <p className="truncate text-[14px] font-semibold">{ad.headline}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#e4e6eb] px-3 py-2 text-[13px] font-semibold">
          <PWhatsapp weight="fill" className="h-4 w-4 text-[#25D366]" />{t('v2.ad.sendMessage')}
        </span>
      </div>
      {insta && <p className="whitespace-pre-line px-3 py-2.5 text-[14px] leading-snug"><span className="font-semibold">{shop.toLowerCase().replace(/\s+/g, '')}</span> {ad.primary_text}</p>}
    </div>
  )
}
