import { CalendarStar as PCalendarStar } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Check, Download, ImagePlus, Loader2, Share2, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BackgroundPicker } from '@/components/background-picker'
import { backLabel, backTo, tickTask } from '@/components/campaign'
import { DraftCard, useErrorText, useWriteLang, WriteIn } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Field, IconTile, Input, Skeleton } from '@/components/ui/primitives'
import i18n, { useT } from '@/i18n'
import { api } from '@/lib/api'
import { downloadFile, renderPoster, sharePosters, THEMES, type PosterTheme } from '@/lib/poster'
import { loadImage } from '@/lib/post-image'
import { queryClient, useBusiness, useCampaign } from '@/lib/queries'
import type { CampaignGoal, GenItem, Quota } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'
import { useProductChoices } from './Posters'

/** Campaign Studio: a festival pack. 4 posts, a WhatsApp broadcast, a greeting and one poster. */
export default function Pack() {
  const { t, pick, lang } = useT()
  const errText = useErrorText()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const back = backTo(params)
  const { data: camp, isLoading, isError, refetch } = useCampaign()
  const { data: biz } = useBusiness()
  const products = useProductChoices()
  const [writeLang, setWriteLang] = useWriteLang()
  const fileRef = useRef<HTMLInputElement>(null)
  const [product, setProduct] = useState('')
  const [offer, setOffer] = useState('')
  const [items, setItems] = useState<GenItem[] | null>(null)
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [bg, setBg] = useState<HTMLImageElement | null>(null)
  const [theme, setTheme] = useState<PosterTheme>('rose')
  const [poster, setPoster] = useState<Blob | null>(null)
  const [posterUrl, setPosterUrl] = useState('')
  const [saved, setSaved] = useState(false)

  const wanted = Number(params.get('festival')) || null
  const festival = [camp?.current?.festival, camp?.festival, ...(camp?.festivals ?? [])].find((f) => f && (!wanted || f.id === wanted))
    ?? camp?.current?.festival ?? camp?.festival ?? camp?.festivals?.[0] ?? null
  const goal: CampaignGoal = camp?.current?.goal ?? 'orders'
  const tw = i18n.getFixedT(writeLang)

  useEffect(() => {
    if (!product && products[0]) setProduct(products[0])
  }, [products, product])

  const create = useMutation({
    mutationFn: () => api.post<{ items: GenItem[]; quota: Quota }>('ai/pack', {
      festival: festival!.id, product: product.trim(), offer: offer.trim(), goal: tw(`campaign.goals.${goal}.t`), language: writeLang,
    }),
    onSuccess: (r) => {
      setItems(r.items)
      setSaved(false)
      queryClient.invalidateQueries({ queryKey: ['quota'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  useEffect(() => {
    if (!items || !festival) return
    let alive = true
    renderPoster({
      layout: 'offer', theme, headline: tw('pack.posterHeadline', { f: festival.name[writeLang] || festival.name.en }) as string,
      product: product.trim(), offer: offer.trim(), cta: tw('pack.posterCta') as string, shop: biz?.fields.shop_name ?? '', photo, background: bg,
    }).then((b) => {
      if (!alive) return
      setPoster(b)
      setPosterUrl((old) => {
        if (old) URL.revokeObjectURL(old)
        return URL.createObjectURL(b)
      })
    }).catch(() => undefined)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, theme, photo, bg])

  const save = useMutation({
    mutationFn: async () => {
      await api.post('content', { kind: 'offer', source: 'pack', items: items!.map((i) => ({ label: i.label, text: i.text })) })
      await tickTask(params)
    },
    onSuccess: () => {
      setSaved(true)
      toast.success(back ? t('posters.savedTask') : t('posters.saved'))
      ;['content', 'campaign', 'home'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }))
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-72" /></div>
  if (isError || !camp) return <ErrorState onRetry={() => refetch()} />
  if (!festival) {
    return (
      <div>
        <PageHeader title={t('pack.title')} />
        <Card className="p-6 text-center">
          <IconTile icon={PCalendarStar} tone="brand" size="xl" className="mx-auto" />
          <p className="mt-4 font-bold">{t('pack.none')}</p>
          <ButtonLink to="/app/studio" variant="soft" className="mt-4">{t('campaign.toStudio')}</ButtonLink>
        </Card>
      </div>
    )
  }

  const date = new Date(festival.date).toLocaleDateString(`${lang}-IN`, { day: 'numeric', month: 'long' })
  return (
    <div className="space-y-5">
      <PageHeader title={t('pack.titleFor', { f: pick(festival.name) })} sub={t('pack.sub', { date, n: festival.days })} />

      {!items && (
        <Card className="space-y-5 p-5 sm:p-6">
          <p className="text-sm text-muted">{t('pack.includes')}</p>
          <Field label={t('posters.product')} htmlFor="pack-product">
            <Input id="pack-product" value={product} maxLength={80} onChange={(e) => setProduct(e.target.value)} placeholder={t('posters.productPh')} />
          </Field>
          {products.length > 0 && (
            <div className="-mt-3 flex flex-wrap gap-2">
              {products.map((p) => (
                <button key={p} type="button" onClick={() => setProduct(p)} className={cn('h-9 rounded-full border px-3 text-sm font-semibold', product === p ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>{p}</button>
              ))}
            </div>
          )}
          <Field label={t('pack.offer')} htmlFor="pack-offer" hint={t('posters.offerNote')}>
            <Input id="pack-offer" value={offer} maxLength={40} onChange={(e) => setOffer(e.target.value)} placeholder={tw('pack.offerPh') as string} />
          </Field>
          <WriteIn value={writeLang} onChange={setWriteLang} />
          <Button size="lg" block onClick={() => create.mutate()} disabled={create.isPending || !product.trim()}>
            {create.isPending ? <><Loader2 className="h-5 w-5 animate-spin" /> {t('pack.creating')}</> : <><Sparkles className="h-5 w-5" /> {t('pack.create')}</>}
          </Button>
        </Card>
      )}

      {items && (
        <>
          <Card className="space-y-4 p-5">
            <h2 className="font-bold">{t('pack.poster')}</h2>
            <div className="mx-auto max-w-[320px] overflow-hidden rounded-2xl border border-line">
              {posterUrl ? <img src={posterUrl} alt={t('pack.poster')} className="aspect-[4/5] w-full object-cover" /> : <Skeleton className="aspect-[4/5]" />}
            </div>
            <BackgroundPicker onChange={setBg} />
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(Object.keys(THEMES) as PosterTheme[]).map((k) => (
                <button key={k} type="button" aria-label={t(`posters.themes.${k}`)} aria-pressed={theme === k} onClick={() => setTheme(k)}
                  className={cn('h-10 w-10 rounded-full border border-line ring-offset-2 ring-offset-surface', theme === k && 'ring-2 ring-primary')}
                  style={{ background: `linear-gradient(135deg, ${THEMES[k].bg} 55%, ${THEMES[k].accent} 55%)` }} />
              ))}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await loadImage(f).catch(() => null)) }} />
              {photo
                ? <Button size="sm" variant="ghost" onClick={() => setPhoto(null)}><X className="h-4 w-4" /> {t('posters.removePhoto')}</Button>
                : <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" /> {t('posters.addPhoto')}</Button>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="success" disabled={!poster} onClick={() => poster && sharePosters([poster], items[1]?.text ?? '')}><Share2 className="h-4 w-4" /> {t('post.share')}</Button>
              <Button variant="secondary" disabled={!poster} onClick={() => poster && downloadFile(poster, 'festival-poster.png')}><Download className="h-4 w-4" /> PNG</Button>
            </div>
          </Card>

          <div className="space-y-3">
            {items.map((it, i) => <DraftCard key={i} item={it} />)}
          </div>

          <Card className="space-y-3 p-5">
            <Button size="lg" block variant={saved ? 'soft' : 'primary'} disabled={saved || save.isPending} onClick={() => save.mutate()}>
              {saved ? <><Check className="h-5 w-5" /> {t('posters.savedShort')}</> : t(back ? 'posters.saveTask' : 'posters.save')}
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={async () => { await copyText(items.map((i) => `${i.label}\n${i.text}`).join('\n\n')); toast.success(t('common.copied')) }}>{t('pack.copyAll')}</Button>
              <Button variant="ghost" size="sm" onClick={() => setItems(null)}>{t('posters.change')}</Button>
              {back && saved && <Button variant="ghost" size="sm" onClick={() => navigate(back)}>{t(backLabel(params))}</Button>}
            </div>
            <p className="text-xs text-muted">{t('posters.checkNote')}</p>
          </Card>
        </>
      )}
    </div>
  )
}
