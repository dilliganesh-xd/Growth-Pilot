import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Download, ImagePlus, Loader2, RefreshCw, Share2, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText, useWriteLang, WriteIn } from '@/components/generator'
import { PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge, Card, Field, Input } from '@/components/ui/primitives'
import i18n, { useT } from '@/i18n'
import { api } from '@/lib/api'
import { downloadFile, renderPoster, sharePosters, THEMES, type PosterLayout, type PosterTheme } from '@/lib/poster'
import { loadImage } from '@/lib/post-image'
import { queryClient, useBusiness } from '@/lib/queries'
import type { PosterWords, Quota } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'

const LAYOUTS: PosterLayout[] = ['new', 'style', 'offer']
const OFFERS = ['off10', 'delivery', 'few'] as const
const THEME_KEYS = Object.keys(THEMES) as PosterTheme[]

/** Product names from the business profile, for one-tap choice. */
export function useProductChoices() {
  const { data: biz } = useBusiness()
  return useMemo(() => {
    const raw = `${biz?.fields.best_sellers ?? ''},${biz?.fields.products ?? ''}`
    const seen = new Set<string>()
    return raw.split(',').map((s) => s.trim()).filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase())).slice(0, 4)
  }, [biz])
}

/** One poster: its preview, a headline the owner can retype (redraws at once), and its caption. */
function PosterCard({ index, words, blob, onHeadline }: { index: number; words: PosterWords; blob: Blob | undefined; onHeadline: (v: string) => void }) {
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
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">{index + 1} / 3</span>
      </div>
      <div className="space-y-3 p-4">
        <Field label={t('posters.headline')} htmlFor={`poster-h-${index}`}>
          <Input id={`poster-h-${index}`} value={words.headline} maxLength={40} onChange={(e) => onHeadline(e.target.value)} />
        </Field>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('post.caption')}</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-fg">{words.caption}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button size="sm" variant="secondary" onClick={async () => { if (await copyText(words.caption)) { setCopied(true); setTimeout(() => setCopied(false), 1600) } }}>
            {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('post.copyCaption')}
          </Button>
          <Button size="sm" variant="secondary" disabled={!blob} onClick={() => blob && downloadFile(blob, `poster-${index + 1}.png`)}>
            <Download className="h-4 w-4" /> PNG
          </Button>
        </div>
        <Button size="sm" variant="success" block disabled={!blob} onClick={async () => { await copyText(words.caption); if (blob) await sharePosters([blob], words.caption) }}>
          <Share2 className="h-4 w-4" /> {t('posters.shareOne')}
        </Button>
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
  const task = params.get('task')
  const products = useProductChoices()
  const { data: biz } = useBusiness()
  const [writeLang, setWriteLang] = useWriteLang()
  const fileRef = useRef<HTMLInputElement>(null)

  const [product, setProduct] = useState(params.get('product') ?? '')
  const [offerKey, setOfferKey] = useState<(typeof OFFERS)[number] | 'own' | ''>('off10')
  const [ownOffer, setOwnOffer] = useState('')
  const [theme, setTheme] = useState<PosterTheme>('navy')
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [photoName, setPhotoName] = useState('')
  const [words, setWords] = useState<PosterWords[] | null>(null)
  const [blobs, setBlobs] = useState<Blob[]>([])
  const [saved, setSaved] = useState(false)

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
    },
    onError: (e) => toast.error(errText(e)),
  })

  // Redraw when the words, theme or photo change. Only the text layer differs, so it is quick.
  useEffect(() => {
    if (!words) return
    let alive = true
    const product1 = product.trim() || products[0] || ''
    Promise.all(words.map((w, i) => renderPoster({
      layout: LAYOUTS[i], theme, headline: w.headline, product: product1, offer: LAYOUTS[i] === 'offer' ? offer : '',
      cta: w.cta, shop, photo,
    }))).then((b) => alive && setBlobs(b)).catch(() => undefined)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, theme, photo, shop])

  async function pickPhoto(file?: File) {
    if (!file) return
    try {
      setPhoto(await loadImage(file))
      setPhotoName(file.name)
    } catch {
      toast.error(t('post.badPhoto'))
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      await api.post('content', { kind: 'posts', source: 'posters', items: words!.map((w) => ({ label: w.headline, text: w.caption })) })
      if (task) await api.post('campaign/done', { key: task, done: true }).catch(() => undefined)
    },
    onSuccess: () => {
      setSaved(true)
      toast.success(task ? t('posters.savedTask') : t('posters.saved'))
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

          <div>
            <p className="mb-2 text-sm font-semibold text-fg">{t('posters.background')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="leaf">{t('posters.colourLayout')}</Badge>
              <span className="inline-flex h-8 items-center rounded-full border border-dashed border-line-strong px-3 text-xs font-semibold text-subtle">{t('posters.aiBackgroundSoon')}</span>
            </div>
            <div className="mt-3 flex gap-2" role="radiogroup" aria-label={t('post.color')}>
              {THEME_KEYS.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={theme === k} aria-label={t(`posters.themes.${k}`)} onClick={() => setTheme(k)}
                  className={cn('grid h-11 w-11 place-items-center rounded-full border border-line ring-offset-2 ring-offset-surface', theme === k && 'ring-2 ring-primary')}
                  style={{ background: `linear-gradient(135deg, ${THEMES[k].bg} 55%, ${THEMES[k].accent} 55%)` }}>
                  {theme === k && <Check className="h-4 w-4" style={{ color: THEMES[k].fg }} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-fg">{t('posters.photo')}</p>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            {photo ? (
              <div className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
                <img src={photo.src} alt="" className="h-14 w-14 rounded-xl object-cover" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{photoName}</span>
                <Button size="sm" variant="ghost" onClick={() => { setPhoto(null); setPhotoName('') }} aria-label={t('posters.removePhoto')}><X className="h-4 w-4" /></Button>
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
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
            {words.map((w, i) => (
              <PosterCard key={i} index={i} words={w} blob={blobs[i]}
                onHeadline={(v) => setWords((ws) => ws!.map((x, j) => (j === i ? { ...x, headline: v } : x)))} />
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
              {saved ? <><Check className="h-5 w-5" /> {t('posters.savedShort')}</> : t(task ? 'posters.saveTask' : 'posters.save')}
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={() => create.mutate()} disabled={create.isPending}><RefreshCw className="h-4 w-4" /> {t('posters.again')}</Button>
              <Button variant="ghost" size="sm" onClick={() => setWords(null)}>{t('posters.change')}</Button>
              {task && saved && <Button variant="ghost" size="sm" onClick={() => navigate('/app/campaign')}>{t('campaign.back')}</Button>}
            </div>
            <p className="text-xs text-muted">{t('posters.checkNote')}</p>
          </Card>
        </>
      )}
    </div>
  )
}
