import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Download, ImagePlus, Loader2, RefreshCw, Share2, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { backLabel, backTo, tickTask } from '@/components/campaign'
import { useProductChoices } from '@/components/daily'
import { useErrorText, useWriteLang, WriteIn } from '@/components/generator'
import { PageHeader } from '@/components/layout'
import { ShareSheet } from '@/components/share-sheet'
import { Button } from '@/components/ui/button'
import { Card, Field, Input } from '@/components/ui/primitives'
import i18n, { useT } from '@/i18n'
import { api } from '@/lib/api'
import { downloadFile, POSTER_TEMPLATES, renderPoster, sharePosters, type PosterLayout, type PosterSpec, type PosterTemplate } from '@/lib/poster'
import { loadImage } from '@/lib/post-image'
import { useBrandAssets } from '@/lib/brand'
import { useProductPhoto } from '@/lib/product-photo'
import { queryClient, useBusiness } from '@/lib/queries'
import { imageToBlob, startPosters, urlToBlob, useStudio, waitForJobs } from '@/lib/studio'
import type { PosterWords, Quota } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'

const LAYOUTS: PosterLayout[] = ['new', 'style', 'offer']
const OFFERS = ['off10', 'delivery', 'few'] as const

export { useProductChoices }

/** One poster: its preview, a headline the owner can retype (redraws at once), and its caption. */
function PosterCard({ index, words, blob, template, onHeadline, onRedo, redoing }: {
  index: number; words: PosterWords; blob: Blob | undefined; template: PosterTemplate; onHeadline: (v: string) => void
  /** AI posters: the words are part of the picture, so a new headline needs the poster made again. */
  onRedo?: () => void; redoing?: boolean
}) {
  const { t } = useT()
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])

  return (
    <Card className="w-[84vw] max-w-[340px] shrink-0 snap-center overflow-hidden p-0 sm:w-auto sm:max-w-none">
      <div className="relative aspect-[4/5] bg-surface-2">
        {url ? <img src={url} alt={t('posters.previewAlt', { n: index + 1 })} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted" /></div>}
      </div>
      <div className="space-y-3 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">{index + 1}. {onRedo ? t('aiStudio.byAi') : t(`posters.templates.${template}`)}</p>
        <Field label={t('posters.headline')} htmlFor={`poster-h-${index}`}>
          <Input id={`poster-h-${index}`} value={words.headline} maxLength={40} onChange={(e) => onHeadline(e.target.value)} />
        </Field>
        {onRedo && (
          <Button size="sm" variant="ghost" onClick={onRedo} disabled={redoing}>
            {redoing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} {t('aiStudio.redo')}
          </Button>
        )}
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('post.caption')}</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg">{words.caption}</p>
        </div>
        <Button size="sm" variant="secondary" block onClick={async () => { if (await copyText(words.caption)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } }}>
          {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('post.copyCaption')}
        </Button>
        <ShareSheet file={blob ? { blob, name: `poster-${index + 1}.png` } : null} caption={words.caption} note={false} />
      </div>
    </Card>
  )
}

/** Campaign Studio: "Create 3 posters". Three choices, then three ready posters with captions. */
export default function Posters() {
  const { t } = useT()
  const errText = useErrorText()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const back = backTo(params)
  const products = useProductChoices()
  const { data: biz } = useBusiness()
  const [writeLang, setWriteLang] = useWriteLang()
  const fileRef = useRef<HTMLInputElement>(null)

  const [product, setProduct] = useState(params.get('product') ?? '')
  const [offerKey, setOfferKey] = useState<(typeof OFFERS)[number] | 'own' | ''>('off10')
  const [ownOffer, setOwnOffer] = useState('')
  // The logo and contact come from the brand kit; the colours come with each template.
  const { logo, contact, art } = useBrandAssets()
  const [picked, setPhoto] = useState<HTMLImageElement | null>(null)
  // The brand-kit product photo is used until the owner picks another one here.
  const { img: kitPhoto } = useProductPhoto()
  const [noPhoto, setNoPhoto] = useState(false)
  const photo = picked ?? (noPhoto ? null : kitPhoto)
  const [previews, setPreviews] = useState<string[]>([])
  // The owner picks 3 of the designs; poster 1, 2, 3 use them in the order picked.
  const [chosen, setChosen] = useState<PosterTemplate[]>(['cover', 'royal', 'scrapbook'])
  const toggle = (k: PosterTemplate) => setChosen((c) => (c.includes(k) ? (c.length > 1 ? c.filter((x) => x !== k) : c) : [...c, k].slice(-3)))
  const [photoName, setPhotoName] = useState('')
  const [words, setWords] = useState<PosterWords[] | null>(null)
  const [blobs, setBlobs] = useState<Blob[]>([])
  const [saved, setSaved] = useState(false)
  // AI Studio: the posters are designed on the server from the owner's photo, logo and business.
  const { data: studio } = useStudio()
  const ai = !!studio?.ai
  const [aiBusy, setAiBusy] = useState<number[]>([])

  useEffect(() => {
    if (!product && products[0]) setProduct(products[0])
  }, [products, product])

  const tw = i18n.getFixedT(writeLang)
  const offer = offerKey === 'own' ? ownOffer.trim() : offerKey ? (tw(`posters.offers.${offerKey}`) as string) : ''
  const shop = biz?.fields.shop_name ?? ''

  const create = useMutation({
    mutationFn: () => api.post<{ posters: PosterWords[]; quota: Quota }>('ai/posters', { product: product.trim(), offer, language: writeLang }),
    onSuccess: (r) => {
      setWords(r.posters)
      setSaved(false)
      queryClient.invalidateQueries({ queryKey: ['quota'] })
      if (ai) aiPosters(r.posters)
    },
    onError: (e) => toast.error(errText(e)),
  })

  // Each of the 3 posters is one boutique template: Royal Silk, Blush Edit, Festive Bloom.
  const spec = (i: number, headline: string, cta: string): PosterSpec => ({
    template: chosen[i] ?? POSTER_TEMPLATES[i], layout: LAYOUTS[i], theme: 'navy', headline, cta, offer, shop, photo, logo, contact, art,
    product: product.trim() || products[0] || '',
  })

  /** Asks the AI for the posters (all, or only one again); any it cannot make is drawn here instead. */
  async function aiPosters(ws: PosterWords[], only?: number) {
    const idx = only === undefined ? ws.map((_, i) => i) : [only]
    setAiBusy(idx)
    if (only === undefined) setBlobs([])
    try {
      const photoBlob = photo ? await imageToBlob(photo).catch(() => null) : null
      const jobs = await Promise.all(idx.map((i) => startPosters({
        count: 1, look: i, headline: ws[i].headline, cta: ws[i].cta, offer, product: product.trim(), language: writeLang, no_photo: !photoBlob,
      }, photoBlob).then((r) => r[0])))
      const done = await waitForJobs(jobs)
      const got = await Promise.all(done.map((j) => (j.status === 'done' ? urlToBlob(j.url).catch(() => null) : Promise.resolve(null))))
      if (got.some((b) => !b)) toast.error(t('aiStudio.someFailed'))
      const filled = await Promise.all(got.map((b, k) => b ?? renderPoster(spec(idx[k], ws[idx[k]].headline, ws[idx[k]].cta))))
      setBlobs((prev) => {
        const next = only === undefined ? [] : [...prev]
        idx.forEach((i, k) => { next[i] = filled[k] })
        return next
      })
    } catch (e) {
      toast.error(errText(e))
    } finally {
      setAiBusy([])
      queryClient.invalidateQueries({ queryKey: ['quota'] })
    }
  }

  // Redraw when the words or photo change (drawn posters only: AI posters are made again on request).
  useEffect(() => {
    if (!words || ai) return
    let alive = true
    Promise.all(words.map((w, i) => renderPoster(spec(i, w.headline, w.cta)))).then((b) => alive && setBlobs(b)).catch(() => undefined)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, photo, shop, logo, contact, offer, chosen, art])

  // Before the words are written: small previews of the 3 designs with this product, offer and photo.
  useEffect(() => {
    if (words) return
    let alive = true
    const urls: string[] = []
    const timer = setTimeout(() => {
      const name = product.trim() || products[0] || shop
      Promise.all(POSTER_TEMPLATES.map((k) => renderPoster({ ...spec(0, name, t('posters.sampleCta')), template: k })))
        .then((bs) => {
          if (!alive) return
          bs.forEach((b) => urls.push(URL.createObjectURL(b)))
          setPreviews(urls)
        })
        .catch(() => undefined)
    }, 350)
    return () => {
      alive = false
      clearTimeout(timer)
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, product, offer, photo, shop, logo, contact, products, art])

  async function pickPhoto(file?: File) {
    if (!file) return
    try {
      setPhoto(await loadImage(file))
      setNoPhoto(false)
      setPhotoName(file.name)
    } catch {
      toast.error(t('post.badPhoto'))
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      await api.post('content', { kind: 'posts', source: 'posters', items: words!.map((w) => ({ label: w.headline, text: w.caption })) })
      await tickTask(params)
    },
    onSuccess: () => {
      setSaved(true)
      toast.success(back ? t('posters.savedTask') : t('posters.saved'))
      queryClient.invalidateQueries({ queryKey: ['content'] })
      queryClient.invalidateQueries({ queryKey: ['campaign'] })
      queryClient.invalidateQueries({ queryKey: ['home'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  const allCaptions = words?.map((w) => w.caption).join('\n\n') ?? ''

  return (
    <div className="space-y-5">
      <PageHeader title={t('posters.title')} sub={t('posters.sub')} />

      {!words && (
        <Card className="space-y-5 p-5 sm:p-6">
          <Field label={t('posters.product')} htmlFor="poster-product">
            <Input id="poster-product" value={product} maxLength={80} onChange={(e) => setProduct(e.target.value)} placeholder={t('posters.productPh')} />
          </Field>
          {products.length > 0 && (
            <div className="-mt-3 flex flex-wrap gap-2">
              {products.map((p) => (
                <button key={p} type="button" onClick={() => setProduct(p)} className={cn('h-9 rounded-full border px-3 text-sm font-semibold', product === p ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>{p}</button>
              ))}
            </div>
          )}

          <div>
            <p className="mb-2 text-sm font-semibold text-fg">{t('posters.offer')}</p>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {[...OFFERS, 'own' as const, '' as const].map((k) => (
                <button key={k || 'none'} type="button" role="radio" aria-checked={offerKey === k} onClick={() => setOfferKey(k)}
                  className={cn('h-10 rounded-full border px-3.5 text-sm font-semibold', offerKey === k ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>
                  {k === 'own' ? t('posters.ownOffer') : k === '' ? t('posters.noOffer') : (tw(`posters.offers.${k}`) as string)}
                </button>
              ))}
            </div>
            {offerKey === 'own' && <Input className="mt-2" value={ownOffer} maxLength={40} onChange={(e) => setOwnOffer(e.target.value)} placeholder={t('posters.ownOfferPh')} aria-label={t('posters.ownOffer')} />}
            <p className="mt-2 text-xs text-muted">{t('posters.offerNote')}</p>
          </div>

          {ai ? (
            <p className="flex items-start gap-2 rounded-2xl bg-primary-soft p-3 text-sm text-fg"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t('aiStudio.posterNote')}</p>
          ) : (
          <div>
            <p className="mb-2 text-sm font-semibold text-fg">{t('posters.designs')}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {POSTER_TEMPLATES.map((k, i) => {
                const n = chosen.indexOf(k)
                return (
                  <button key={k} type="button" onClick={() => toggle(k)} aria-pressed={n >= 0}
                    className="min-w-0 cursor-pointer rounded-xl text-left focus-visible:outline-2 focus-visible:outline-primary">
                    <div className={cn('relative aspect-[4/5] overflow-hidden rounded-xl border-2 bg-surface-2 transition-colors', n >= 0 ? 'border-primary' : 'border-line')}>
                      {previews[i] ? <img src={previews[i]} alt={t(`posters.templates.${k}`)} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted" /></div>}
                      {n >= 0 && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-white">{n + 1}</span>}
                    </div>
                    <span className="mt-1.5 block truncate text-center text-xs font-semibold text-fg">{t(`posters.templates.${k}`)}</span>
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-muted">{t('posters.designsNote')}</p>
          </div>
          )}

          <div>
            <p className="mb-2 text-sm font-semibold text-fg">{t('posters.photo')}</p>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            {photo ? (
              <div className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
                <img src={photo.src} alt="" className="h-14 w-14 rounded-xl object-cover" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{photoName}</span>
                <Button size="sm" variant="ghost" onClick={() => { setPhoto(null); setPhotoName(''); setNoPhoto(true) }} aria-label={t('posters.removePhoto')}><X className="h-4 w-4" /></Button>
              </div>
            ) : (
              <Button variant="secondary" onClick={() => fileRef.current?.click()}><ImagePlus className="h-5 w-5" /> {t('posters.addPhoto')}</Button>
            )}
            <p className="mt-2 text-xs text-muted">{t('posters.photoNote')}</p>
          </div>

          <WriteIn value={writeLang} onChange={setWriteLang} />

          <Button size="lg" block onClick={() => create.mutate()} disabled={create.isPending || !product.trim() || (offerKey === 'own' && !ownOffer.trim())}>
            {create.isPending ? <><Loader2 className="h-5 w-5 animate-spin" /> {t('posters.designing')}</> : <><Sparkles className="h-5 w-5" /> {t('posters.create')}</>}
          </Button>
        </Card>
      )}

      {words && (
        <>
          {ai && aiBusy.length > 1 && <p className="flex items-center gap-2 text-sm font-semibold text-fg"><Loader2 className="h-4 w-4 animate-spin text-primary" />{t('aiStudio.making')}</p>}
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
            {words.map((w, i) => (
              <PosterCard key={i} index={i} words={w} blob={aiBusy.includes(i) ? undefined : blobs[i]} template={chosen[i] ?? POSTER_TEMPLATES[i]}
                onHeadline={(v) => setWords((ws) => ws!.map((x, j) => (j === i ? { ...x, headline: v } : x)))}
                onRedo={ai ? () => aiPosters(words, i) : undefined} redoing={aiBusy.includes(i)} />
            ))}
          </div>

          <Card className="space-y-3 p-5">
            <h2 className="font-bold">{t('posters.readyTitle')}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button size="lg" variant="success" disabled={blobs.length < 3} onClick={async () => { await copyText(allCaptions); await sharePosters(blobs, allCaptions) }}>
                <Share2 className="h-5 w-5" /> {t('posters.shareAll')}
              </Button>
              <Button size="lg" variant="secondary" disabled={blobs.length < 3} onClick={() => blobs.forEach((b, i) => downloadFile(b, `poster-${i + 1}.png`))}>
                <Download className="h-5 w-5" /> {t('posters.downloadAll')}
              </Button>
            </div>
            <Button size="lg" block variant={saved ? 'soft' : 'primary'} disabled={saved || save.isPending} onClick={() => save.mutate()}>
              {saved ? <><Check className="h-5 w-5" /> {t('posters.savedShort')}</> : t(back ? 'posters.saveTask' : 'posters.save')}
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={() => create.mutate()} disabled={create.isPending || aiBusy.length > 0}><RefreshCw className="h-4 w-4" /> {t('posters.again')}</Button>
              <Button variant="ghost" size="sm" onClick={() => setWords(null)}>{t('posters.change')}</Button>
              {back && saved && <Button variant="ghost" size="sm" onClick={() => navigate(back)}>{t(backLabel(params))}</Button>}
            </div>
            <p className="text-xs text-muted">{t('posters.checkNote')}</p>
            <p className="text-xs text-muted">{t('shareSheet.note')}</p>
          </Card>
        </>
      )}
    </div>
  )
}
