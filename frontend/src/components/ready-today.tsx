import {
  ArrowsClockwise as PAgain, CheckCircle as PCheck, Fire as PFire, ImageSquare as PImage, Lightbulb as PBulb,
  PencilSimple as PEdit, Sun as PSun, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from './generator'
import { ShareSheet } from './share-sheet'
import { Button } from './ui/button'
import { Card, Field, Input, Skeleton, Textarea } from './ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useBrandAssets } from '@/lib/brand'
import { renderPoster, type PosterStyle } from '@/lib/poster'
import { saveProductPhoto, useProductPhoto } from '@/lib/product-photo'
import { queryClient, useBusiness, useReady } from '@/lib/queries'
import type { ReadyData, ReadyItem } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'

/** Weekend and festival days get a louder poster; the other days keep the owner's brand-kit style. */
function dayStyle(theme: string, brand: PosterStyle): PosterStyle {
  if (theme === 'festival') return 'festive'
  if (theme === 'weekend') return 'bold'
  return brand
}

function canShareFile(f: File) {
  try {
    return !!navigator.canShare?.({ files: [f] })
  } catch {
    return false
  }
}

function CopyButton({ text }: { text: string }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  return (
    <Button size="sm" variant="secondary" onClick={async () => { if (await copyText(text)) { setDone(true); setTimeout(() => setDone(false), 1600) } }}>
      {done ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {done ? t('common.copied') : t('ready.copy')}
    </Button>
  )
}

function SharedTick() {
  const { t } = useT()
  return <span className="inline-flex items-center gap-1 text-sm font-bold text-success"><PCheck weight="fill" className="h-4 w-4" />{t('ready.shared')}</span>
}

/** One part of the pack: a numbered heading, what it is for, and its own share button. */
function Part({ n, title, hint, done, children }: { n: number; title: string; hint: string; done: boolean; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold', done ? 'bg-success text-white' : 'bg-primary text-white')}>
            {done ? <Check className="h-4 w-4" strokeWidth={3} /> : n}
          </span>
          <div className="min-w-0">
            <h3 className="font-bold text-fg">{title}</h3>
            <p className="text-sm text-muted">{hint}</p>
          </div>
        </div>
        {done && <SharedTick />}
      </div>
      {children}
    </section>
  )
}

/**
 * Ready every morning: today's post (poster + caption), a WhatsApp Status and a message for old customers,
 * written for this business. The owner checks it and taps share; the words can be changed first.
 */
export function ReadyToday() {
  const { t } = useT()
  const { data, isLoading, isError, refetch } = useReady()
  if (isLoading) return <Skeleton className="h-[640px] rounded-3xl" />
  if (isError || !data) {
    return (
      <Card className="p-5 text-center">
        <Button variant="secondary" onClick={() => refetch()}>{t('common.retry')}</Button>
      </Card>
    )
  }
  // A new pack (another day, "write again" or another language) starts with its own words.
  return <ReadyPack key={`${data.date}-${data.again_left}-${data.language}`} data={data} />
}

function ReadyPack({ data }: { data: ReadyData }) {
  const { t, pick } = useT()
  const errText = useErrorText()
  const { data: biz } = useBusiness()
  const shop = biz?.fields.shop_name ?? ''
  const { palette, logo, style: brandStyle, colors, contact } = useBrandAssets()
  const { img: photo } = useProductPhoto()
  const fileRef = useRef<HTMLInputElement>(null)

  const [editing, setEditing] = useState(false)
  const [headline, setHeadline] = useState(data.headline)
  const [caption, setCaption] = useState(data.caption)
  const [offer, setOffer] = useState('')
  const [status, setStatus] = useState(data.status)
  const [message, setMessage] = useState(data.message)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState('')

  useEffect(() => {
    let alive = true
    const timer = setTimeout(() => {
      renderPoster({
        layout: data.layout, theme: 'navy', style: dayStyle(data.theme, brandStyle), colors, contact, palette, logo,
        headline: headline.trim() || data.headline, cta: data.cta, product: data.product, offer: offer.trim(), shop, photo,
      }).then((b) => {
        if (!alive) return
        setBlob(b)
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old)
          return URL.createObjectURL(b)
        })
      }).catch(() => undefined)
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [data, headline, offer, shop, photo, logo, brandStyle, colors, contact, palette])

  const mark = useMutation({
    mutationFn: (item: ReadyItem) => api.post<ReadyData>('ready/shared', { item }),
    onSuccess: (r) => queryClient.setQueryData(['ready'], r),
  })
  const shared = (item: ReadyItem) => data.shared.includes(item) || (mark.isPending && mark.variables === item)
  const done = (item: ReadyItem) => { if (!data.shared.includes(item)) mark.mutate(item) }
  const again = useMutation({
    mutationFn: () => api.post<ReadyData>('ready/again'),
    onSuccess: (r) => queryClient.setQueryData(['ready'], r),
    onError: (e) => toast.error(errText(e)),
  })

  async function shareStatus() {
    await copyText(status)
    const f = blob ? new File([blob], 'status.png', { type: 'image/png' }) : null
    if (f && canShareFile(f)) {
      try {
        await navigator.share({ files: [f], text: status })
      } catch {
        return // closed the share menu
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(status)}`, '_blank', 'noopener')
    }
    done('status')
  }

  function sendMessage() {
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
    done('message')
  }

  async function pickPhoto(file?: File) {
    if (!file) return
    if (!(await saveProductPhoto(file))) toast.error(t('post.badPhoto'))
  }

  const postDone = shared('post')
  const date = new Date(`${data.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <Card className="overflow-hidden p-0">
      <div className="bg-gradient-to-br from-primary-soft to-surface px-5 pb-5 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.1em] text-primary">
            <PSun weight="fill" className="h-4 w-4" />{t('ready.title')}
          </p>
          {data.streak > 0 && (
            <span className="inline-flex h-8 items-center gap-1 rounded-full bg-warning-soft px-3 text-sm font-bold text-warning">
              <PFire weight="fill" className="h-4 w-4" />{t('ready.streak', { count: data.streak })}
            </span>
          )}
        </div>
        <h2 className="mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-fg">{pick(data.theme_name)}</h2>
        <p className="mt-1 text-sm text-muted">{date} · {t('ready.sub')}</p>
      </div>

      {postDone && (
        <div className="flex items-center gap-3 bg-success-soft/70 px-5 py-3">
          <PCheck weight="fill" className="h-6 w-6 shrink-0 text-success" />
          <p className="text-sm font-semibold text-fg">{t('ready.doneTitle')} <span className="font-normal text-muted">{t('ready.doneSub')}</span></p>
        </div>
      )}

      <div className="space-y-5 p-5">
        <Part n={1} title={t('ready.post')} hint={t('ready.postHint')} done={postDone}>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[360px] overflow-hidden rounded-2xl bg-surface-2 shadow-soft">
            {url ? <img src={url} alt={t('ready.posterAlt', { product: data.product })} className="h-full w-full object-cover" />
              : <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted" /></div>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          {!photo && (
            <button type="button" onClick={() => fileRef.current?.click()}
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/40 p-3 text-left transition-colors hover:bg-primary-soft">
              <PImage weight="duotone" className="h-8 w-8 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block font-bold text-fg">{t('ready.addPhoto')}</span>
                <span className="block text-sm text-muted">{t('ready.addPhotoSub')}</span>
              </span>
            </button>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {photo && <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}><PImage weight="bold" className="h-4 w-4" />{t('ready.changePhoto')}</Button>}
            <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)} aria-expanded={editing}><PEdit weight="bold" className="h-4 w-4" />{editing ? t('ready.editDone') : t('ready.edit')}</Button>
          </div>

          {editing && (
            <div className="space-y-3 rounded-2xl bg-surface-2 p-4">
              <Field label={t('ready.headline')} htmlFor="ready-h">
                <Input id="ready-h" value={headline} maxLength={40} onChange={(e) => setHeadline(e.target.value)} />
              </Field>
              <Field label={t('ready.offer')} htmlFor="ready-o" hint={t('ready.offerHint')}>
                <Input id="ready-o" value={offer} maxLength={40} placeholder={t('ready.offerPh')} onChange={(e) => setOffer(e.target.value)} />
              </Field>
              <Field label={t('ready.caption')} htmlFor="ready-c">
                <Textarea id="ready-c" rows={4} value={caption} maxLength={600} onChange={(e) => setCaption(e.target.value)} />
              </Field>
              <Field label={t('ready.status')} htmlFor="ready-s">
                <Textarea id="ready-s" rows={2} value={status} maxLength={200} onChange={(e) => setStatus(e.target.value)} />
              </Field>
              <Field label={t('ready.message')} htmlFor="ready-m">
                <Textarea id="ready-m" rows={3} value={message} maxLength={400} onChange={(e) => setMessage(e.target.value)} />
              </Field>
            </div>
          )}

          {!editing && <p className="whitespace-pre-line rounded-2xl bg-surface-2 p-4 text-[15px] leading-relaxed text-fg">{caption}</p>}
          <ShareSheet file={blob ? { blob, name: 'todays-post.png' } : null} caption={caption} onShared={() => done('post')} note={false} />
        </Part>

        <Part n={2} title={t('ready.status')} hint={t('ready.statusHint')} done={shared('status')}>
          {!editing && <p className="rounded-2xl bg-surface-2 p-4 text-[15px] leading-relaxed text-fg">{status}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="success" onClick={shareStatus} disabled={!blob}><PWhatsapp weight="fill" className="h-5 w-5" />{t('ready.statusBtn')}</Button>
            <CopyButton text={status} />
          </div>
        </Part>

        <Part n={3} title={t('ready.message')} hint={t('ready.messageHint')} done={shared('message')}>
          {!editing && <p className="rounded-2xl bg-surface-2 p-4 text-[15px] leading-relaxed text-fg">{message}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="success" onClick={sendMessage}><PWhatsapp weight="fill" className="h-5 w-5" />{t('ready.messageBtn')}</Button>
            <CopyButton text={message} />
          </div>
        </Part>

        <div className="flex gap-3 rounded-2xl bg-warning-soft/50 p-4">
          <PBulb weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div className="min-w-0 text-sm">
            <p className="font-bold text-fg">{t('ready.why')}</p>
            <p className="mt-0.5 leading-relaxed text-muted">{data.tip}</p>
            <Link to="/app/learn" className="mt-1 inline-block font-semibold text-primary hover:underline">{t('ready.learnMore')}</Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="ghost" onClick={() => again.mutate()} disabled={again.isPending || data.again_left === 0}>
            <PAgain weight="bold" className={cn('h-4 w-4', again.isPending && 'animate-spin')} />
            {again.isPending ? t('ready.writing') : t('ready.again')}
          </Button>
          <span className="text-xs text-muted">{data.again_left > 0 ? t('ready.againLeft', { n: data.again_left }) : t('ready.againNone')}</span>
        </div>
        <p className="text-xs text-muted">{t('ready.checkNote')}</p>
      </div>
    </Card>
  )
}
