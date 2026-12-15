import {
  ArrowsClockwise as PSync, CheckCircle as PCheck, MetaLogo as PMeta, ImagesSquare as PImages,
  RocketLaunch as PRocket, Sparkle as PSparkle, Storefront as PLogo,
  VideoCamera as PVideo, WarningCircle as PWarn,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AdMock } from './ad-preview'
import { useErrorText } from './generator'
import { ProductPhotos, usePhotoImages } from './product-photos'
import { Button } from './ui/button'
import { Card, Input, Progress } from './ui/primitives'
import { Sheet } from './ui/sheet'
import { useT } from '@/i18n'
import { api, upload } from '@/lib/api'
import { DESIGN_STYLE, loadAdDesign } from '@/lib/ad-design'
import { useBrandAssets } from '@/lib/brand'
import { POSTER_TEMPLATES, renderPoster, STYLE_TEMPLATE, type PosterTemplate } from '@/lib/poster'
import { queryClient, useBusiness, useMe, useMeta, usePhotos, usePlans } from '@/lib/queries'
import { useCheckout } from '@/lib/checkout'
import { canMakeReel, reelFormat, renderReel } from '@/lib/reel'
import { refreshStudio, startPosters, startVideo, useStudio, waitForJobs, type StudioJob } from '@/lib/studio'
import type { AdData } from '@/lib/types'
import { cn } from '@/lib/utils'

function refreshAd(ad: AdData, r?: AdData) {
  if (r) queryClient.setQueryData(['ads', ad.id], r)
  queryClient.invalidateQueries({ queryKey: ['ads', ad.id] })
  queryClient.invalidateQueries({ queryKey: ['ads'], exact: true })
  queryClient.invalidateQueries({ queryKey: ['dashboard'] })
}

/** Shown when the ad has no place: Meta must keep a local shop's ad near the shop. */
function PlaceFix({ ad }: { ad: AdData }) {
  const { t } = useT()
  const errText = useErrorText()
  const [place, setPlace] = useState('')
  const save = useMutation({
    mutationFn: () => api.patch<AdData>(`ads/${ad.id}`, { location: place.trim() }),
    onSuccess: (r) => {
      queryClient.setQueryData(['ads', ad.id], r)
      queryClient.invalidateQueries({ queryKey: ['ads'], exact: true })
    },
  })
  return (
    <form className="rounded-2xl border border-warning/40 bg-warning-soft p-4" role="alert" onSubmit={(e) => { e.preventDefault(); if (place.trim().length >= 2) save.mutate() }}>
      <p className="flex items-center gap-2 font-bold text-fg"><PWarn weight="fill" className="h-5 w-5 shrink-0 text-warning" />{t('launch.placeTitle')}</p>
      <p className="mt-1 text-sm text-fg/80">{t('launch.placeSub')}</p>
      <div className="mt-3 flex gap-2">
        <Input aria-label={t('v2.ad.location')} value={place} maxLength={80} autoComplete="address-level2" placeholder={t('launch.placePh')} onChange={(e) => setPlace(e.target.value)} />
        <Button type="submit" loading={save.isPending} disabled={place.trim().length < 2}>{t('launch.placeSave')}</Button>
      </div>
      {save.isError && <p className="mt-2 text-sm font-medium text-danger">{errText(save.error)}</p>}
    </form>
  )
}

function Step({ n, done, title, sub, children, action }: { n: number; done: boolean; title: string; sub: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <li className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold', done ? 'bg-success text-white' : 'bg-surface-2 text-muted')}>
          {done ? <PCheck weight="bold" className="h-4 w-4" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-fg">{title}</p>
            {action}
          </div>
          <p className="text-sm text-muted">{sub}</p>
          {children && <div className="mt-3">{children}</div>}
        </div>
      </div>
    </li>
  )
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

/**
 * The ad's pictures. With AI Studio on: 3 posters and a short video designed by the AI from the owner's photos,
 * logo and business (made on the server). Otherwise, or if the AI fails: 3 posters and a reel drawn here.
 */
function useMakePictures(ad: AdData) {
  const { t } = useT()
  const errText = useErrorText()
  const { data: studio } = useStudio()
  const { data: biz } = useBusiness()
  const { data: photos } = usePhotos()
  const imgs = usePhotoImages(photos?.photos)
  const { logo, contact, style, palette, art } = useBrandAssets()
  const [progress, setProgress] = useState(0)
  const shop = biz?.fields.shop_name ?? ''
  // The plan's AI videos are used up: the phone makes the reel instead.
  const aiVideo = !!studio?.video && studio.videos.left > 0

  async function drawReel() {
    if (!imgs.length || !canMakeReel()) return
    const blob = await renderReel({ photos: imgs.slice(0, 4), headline: ad.poster_headline, product: ad.product, offer: ad.offer, cta: ad.poster_cta,
      shop, theme: 'navy', palette, logo }, (p) => setProgress(0.55 + p * 0.4))
    const form = new FormData()
    form.append('kind', 'video')
    form.append('file', blob, `reel.${reelFormat().ext}`)
    await upload(`ads/${ad.id}/creatives`, form)
  }

  async function byAi(withReel: boolean) {
    const design = loadAdDesign(ad.id)
    const jobs: StudioJob[] = await startPosters({ ad: ad.id, count: 3, chosen: true, language: ad.language, no_photo: !imgs.length,
      theme: design && DESIGN_STYLE[design] })
    if (withReel && aiVideo && imgs.length) {
      const v = await startVideo({ ad: ad.id, language: ad.language }).catch((e) => { toast.error(errText(e)); return null })
      if (v) jobs.push(v)
    }
    const done = await waitForJobs(jobs, (share) => setProgress(0.05 + share * 0.93))
    const ok = (kind: StudioJob['kind']) => done.some((j) => j.kind === kind && j.status === 'done')
    if (jobs.some((j) => j.kind === 'video') && !ok('video')) toast.error(t('aiStudio.videoFailed'))
    return ok('poster')
  }

  const make = useMutation({
    mutationFn: async (withReel: boolean) => {
      setProgress(0.02)
      for (const c of ad.creatives) await api.del(`ads/${ad.id}/creatives/${c.id}`)
      if (studio?.ai) {
        if (await byAi(withReel)) {
          if (withReel && !aiVideo) await drawReel()
          return setProgress(1)
        }
        toast.error(t('aiStudio.fellBack'))  // the AI could not make any poster: draw them here instead
        withReel = false
      }
      const first = loadAdDesign(ad.id) ?? STYLE_TEMPLATE[style] ?? 'royal'
      const templates: PosterTemplate[] = [first, ...POSTER_TEMPLATES.filter((x) => x !== first && x !== 'scrapbook')].slice(0, 3)
      for (let i = 0; i < templates.length; i++) {
        const blob = await renderPoster({
          template: templates[i], layout: ad.offer ? 'offer' : 'new', theme: 'navy', headline: ad.poster_headline, cta: ad.poster_cta,
          product: ad.product, offer: ad.offer, shop, photo: imgs[i % Math.max(1, imgs.length)] ?? null, logo, contact, art,
        })
        const form = new FormData()
        form.append('kind', 'image')
        form.append('file', blob, `poster-${i + 1}.png`)
        if (i === 0) form.append('chosen', '1')
        await upload(`ads/${ad.id}/creatives`, form)
        setProgress(0.1 + (i + 1) * 0.15)
      }
      if (withReel) await drawReel()
      setProgress(1)
    },
    onSettled: () => { refreshAd(ad); refreshStudio() },
  })
  return { make, progress, hasPhotos: imgs.length > 0, ai: !!studio?.ai, aiVideo, videos: studio?.videos, videoUnits: studio?.video_units ?? 0 }
}

/**
 * The ad's total against what is left of the owner's monthly ad limit. Over it, two fixes: fit the ad into what is
 * left (a lower daily amount), or raise the limit. Shown on the ad's budget and before launch.
 */
export function LimitFit({ total, days, onFit, backTo }: { total: number; days: number; onFit?: (daily: number) => void; backTo: string }) {
  const { t } = useT()
  const { data: m } = useMeta()
  const money = m?.connector?.money
  if (!money || !money.limit) return null
  const r = (n: number) => n.toLocaleString('en-IN')
  if (total <= money.left) return <p className="text-xs text-muted">{t('limitFit.within', { left: r(money.left), limit: r(money.limit) })}</p>
  const fit = Math.floor(money.left / Math.max(1, days) / 10) * 10
  return (
    <div className="space-y-3 rounded-2xl border border-danger/40 bg-danger-soft p-3.5" role="alert">
      <p className="flex items-start gap-2 text-sm font-semibold text-fg"><PWarn weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
        {money.left > 0 ? t('limitFit.over', { total: r(total), left: r(money.left), limit: r(money.limit) }) : t('limitFit.none', { limit: r(money.limit) })}</p>
      <p className="text-xs text-muted">{t('limitFit.why')}</p>
      <div className="flex flex-wrap gap-2">
        {onFit && fit >= MIN_DAILY && <Button size="sm" variant="secondary" onClick={() => onFit(fit)}>{t('limitFit.fit', { daily: r(fit), total: r(fit * days) })}</Button>}
        <Link to={`/app/meta?back=${encodeURIComponent(backTo)}#limit`} className="inline-flex h-9 cursor-pointer items-center rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-soft">
          {t('limitFit.raise', { need: r(Math.ceil((money.limit + total - money.left) / 500) * 500) })}</Link>
      </div>
    </div>
  )
}

const MIN_DAILY = 100

/**
 * Before launch: the chosen picture, who sees it, and what the owner pays. Two payments, shown together:
 * the Growth Pilot plan (to us, today, if they have no paid plan yet) and the ad money (Meta charges their own
 * ad account; it never comes to us). Over the monthly ad limit, launch waits for a fix.
 */
function ConfirmSheet({ ad, open, onOpenChange }: { ad: AdData; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, pick } = useT()
  const errText = useErrorText()
  const { data: m } = useMeta()
  const { data: me } = useMe()
  const { data: plans } = usePlans()
  const paying = me?.tier === 'growth' || me?.tier === 'pro'
  const options = (plans?.plans ?? []).filter((p) => p.kind === 'access' && p.billing !== 'once')
  const [code, setCode] = useState('')
  const plan = options.find((p) => p.code === code) ?? options.find((p) => p.is_default) ?? options[0]
  const trialDays = me?.tier === 'trial' && me.plan_ends_at ? Math.max(0, Math.ceil((new Date(me.plan_ends_at).getTime() - Date.now()) / 86_400_000)) : 0
  const chosen = ad.creatives.find((c) => c.chosen) ?? ad.creatives[0]
  const launch = useMutation({
    mutationFn: () => api.post<AdData>(`ads/${ad.id}/meta`, { action: 'launch', confirm: true }),
    onSuccess: (r) => {
      refreshAd(ad, r)
      toast.success(t('launch.sent'))
      onOpenChange(false)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const checkout = useCheckout(() => launch.mutate())
  const money = m?.connector?.money
  const over = !!money && money.limit > 0 && ad.total_budget > money.left
  const r = (n: number) => n.toLocaleString('en-IN')
  const total = r(ad.total_budget)
  const showPlan = !paying && !!plan
  const row = 'flex justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2'
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('launch.confirmTitle')} description={t('launch.confirmSub')}>
      {chosen && <AdMock ad={ad} url={chosen.url} video={chosen.kind === 'video'} className="max-w-[300px]" />}
      <dl className="mt-4 grid gap-2 text-sm">
        <div className={row}><dt className="text-muted">{t('launch.who')}</dt>
          <dd className="truncate font-semibold text-fg">{ad.location || '—'} · {ad.age_min}–{ad.age_max}</dd></div>
        <div className={row}><dt className="text-muted">{t('launch.billed')}</dt>
          <dd className="truncate font-semibold text-fg">{m?.ad_account?.name}</dd></div>
      </dl>

      {showPlan && (
        <section className="mt-5" aria-labelledby="launch-plan">
          <h3 id="launch-plan" className="font-bold text-fg">{t('launchPlan.title')}</h3>
          <p className="text-sm text-muted">{trialDays ? t('launchPlan.subTrial', { count: trialDays }) : t('launchPlan.sub')}</p>
          <div className="mt-3 grid grid-cols-1 gap-2" role="radiogroup">
            {options.map((p) => (
              <button key={p.code} type="button" role="radio" aria-checked={plan?.code === p.code} onClick={() => setCode(p.code)}
                className={cn('flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors',
                  plan?.code === p.code ? 'border-primary bg-primary-soft/50' : 'border-line hover:border-primary/40')}>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-fg">{pick(p.name)}</span>
                  <span className="block truncate text-xs text-muted">{pick(p.tagline)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-lg font-bold text-fg">₹{r(p.price_inr)}</span>
                  <span className="block text-xs text-muted">{t(p.billing === 'yearly' ? 'launchPlan.perYear' : 'launchPlan.perMonth')}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5 rounded-2xl border border-line p-4" aria-labelledby="launch-pay">
        <h3 id="launch-pay" className="font-bold text-fg">{t('launchPlan.payTitle')}</h3>
        <dl className="mt-2 grid gap-2 text-sm">
          {showPlan && (
            <div className="flex justify-between gap-3"><dt className="text-muted">{t('launchPlan.planRow', { plan: pick(plan.name) })}<span className="block text-xs">{t('launchPlan.planWho')}</span></dt>
              <dd className="shrink-0 font-semibold text-fg">₹{r(plan.price_inr)}</dd></div>
          )}
          <div className="flex justify-between gap-3"><dt className="text-muted">{t('launchPlan.adRow', { daily: r(ad.daily_budget), days: ad.days })}<span className="block text-xs">{t('launchPlan.adWho')}</span></dt>
            <dd className="shrink-0 font-semibold text-fg">₹{total}</dd></div>
          {showPlan && (
            <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="font-bold text-fg">{t('launchPlan.total')}</dt>
              <dd className="shrink-0 font-display text-lg font-bold text-fg">₹{r(plan.price_inr + ad.total_budget)}</dd></div>
          )}
        </dl>
        <p className="mt-2 text-xs text-muted">{t('launchPlan.gst', { gst: r(Math.round(ad.total_budget * 0.18)) })}{showPlan && ` ${t('launchPlan.twoPayments')}`}</p>
      </section>

      {over && <div className="mt-4"><LimitFit total={ad.total_budget} days={ad.days} backTo={`/app/ads/${ad.id}`} /></div>}
      <p className="mt-3 text-xs text-muted">{t('launch.legal')}</p>
      {showPlan ? (
        <>
          <Button size="xl" block className="mt-4" disabled={over} loading={checkout.busy || launch.isPending}
            onClick={() => checkout.buy(plan.code, pick(plan.name), t(plan.billing === 'yearly' ? 'plans.renewsYearly' : 'plans.renewsMonthly'))}>
            <PRocket weight="fill" className="h-5 w-5" />{t('launchPlan.payAndLaunch', { price: r(plan.price_inr) })}
          </Button>
          {trialDays > 0 && (
            <Button size="lg" block variant="ghost" className="mt-2" disabled={over} loading={launch.isPending && !checkout.busy} onClick={() => launch.mutate()}>
              {t('launchPlan.onTrial', { count: trialDays })}
            </Button>
          )}
        </>
      ) : (
        <Button size="xl" block className="mt-4" disabled={over} loading={launch.isPending} onClick={() => launch.mutate()}>
          <PRocket weight="fill" className="h-5 w-5" />{t('launch.go', { total })}
        </Button>
      )}
      {checkout.sheet}
    </Sheet>
  )
}

/**
 * Before launch: logo, product photos, the ad's pictures (posters + reel), Facebook, then Launch.
 * Without Facebook set up on the server, the step-by-step (guided) launch stays available.
 */
export function LaunchChecklist({ ad, onGuided, guidedBusy }: { ad: AdData; onGuided: () => void; guidedBusy: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const { data: biz } = useBusiness()
  const { data: photos } = usePhotos()
  const { data: m } = useMeta()
  const { make, progress, hasPhotos, ai, aiVideo, videos, videoUnits } = useMakePictures(ad)
  const [confirm, setConfirm] = useState(false)
  const [reel, setReel] = useState(true)
  const logoInput = useRef<HTMLInputElement>(null)
  const logo = useMutation({
    mutationFn: async (f: File) => api.post('business/logo', { data_url: await readAsDataUrl(f) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['business'] }),
    onError: (e) => toast.error(errText(e)),
  })

  const hasLogo = !!biz?.brand?.logo
  const nPhotos = photos?.photos.length ?? 0
  const hasPictures = ad.creatives.length > 0
  // Connected, account checked and the owner set their monthly limit (apps/marketing/connector.py).
  const metaReady = !!m?.connector?.can_run
  const canMeta = !!m?.configured
  const chosen = ad.creatives.find((c) => c.chosen)

  const choose = useMutation({
    mutationFn: (cid: number) => api.post(`ads/${ad.id}/creatives/${cid}`),
    onSuccess: () => refreshAd(ad),
  })

  return (
    <Card className="space-y-4 border-primary/30 p-5">
      <div>
        <h2 className="text-lg font-extrabold text-fg">{t('launch.title')}</h2>
        <p className="text-sm text-muted">{t('launch.sub')}</p>
      </div>
      <ol className="space-y-4">
        <Step n={1} done={hasLogo} title={t('launch.logo')} sub={hasLogo ? t('launch.logoDone') : t('launch.logoSub')}
          action={<>
            <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) logo.mutate(f) }} />
            <Button size="sm" variant={hasLogo ? 'ghost' : 'secondary'} loading={logo.isPending} onClick={() => logoInput.current?.click()}>
              {hasLogo ? <img src={biz?.brand?.logo} alt="" className="h-6 w-6 rounded object-contain" /> : <PLogo weight="bold" className="h-4 w-4" />}{hasLogo ? t('launch.change') : t('launch.addLogo')}
            </Button>
          </>} />
        <Step n={2} done={nPhotos > 0} title={t('launch.photos')} sub={nPhotos ? t('launch.photosDone', { count: nPhotos }) : t('launch.photosSub')}>
          <ProductPhotos compact />
        </Step>
        <Step n={3} done={hasPictures} title={t('launch.pictures')} sub={hasPictures ? t('launch.picturesDone') : t('launch.picturesSub')}>
          {make.isPending ? (
            <div className="space-y-2"><p className="flex items-center gap-2 text-sm font-semibold text-fg"><Loader2 className="h-4 w-4 animate-spin" />{t(ai ? 'aiStudio.making' : 'launch.making')}</p><Progress value={progress * 100} /></div>
          ) : (
            <>
              {hasPictures && (
                <div className="mb-3 grid grid-cols-4 gap-2">
                  {ad.creatives.map((c) => (
                    <button key={c.id} type="button" onClick={() => choose.mutate(c.id)} aria-pressed={c.chosen}
                      className={cn('relative aspect-[4/5] cursor-pointer overflow-hidden rounded-xl border-2 bg-surface-2', c.chosen ? 'border-primary' : 'border-line')}>
                      {c.kind === 'video' ? <video src={c.url} muted playsInline className="h-full w-full object-cover" /> : <img src={c.url} alt="" className="h-full w-full object-cover" />}
                      {c.kind === 'video' && <PVideo weight="fill" className="absolute bottom-1 left-1 h-4 w-4 text-white drop-shadow" />}
                      {c.chosen && <PCheck weight="fill" className="absolute right-1 top-1 h-5 w-5 text-primary drop-shadow" />}
                    </button>
                  ))}
                </div>
              )}
              {(aiVideo || canMakeReel()) && hasPhotos && (
                <label className="mb-2 flex cursor-pointer items-center gap-2 text-sm text-fg">
                  <input type="checkbox" checked={reel} onChange={(e) => setReel(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                  <span>{aiVideo ? `${t('aiStudio.withVideo', { n: videoUnits })}. ${t('aiStudio.videosLeft', videos!)}` : t('launch.withReel')}</span>
                </label>
              )}
              {ai && <p className="mb-2 flex items-center gap-1.5 text-xs text-muted"><PSparkle weight="fill" className="h-3.5 w-3.5 text-primary" />{t('aiStudio.note')}</p>}
              <Button size="sm" variant={hasPictures ? 'ghost' : 'primary'} onClick={() => make.mutate(reel)}>
                {hasPictures ? <PSync weight="bold" className="h-4 w-4" /> : <PImages weight="fill" className="h-4 w-4" />}{hasPictures ? t('launch.remake') : t('launch.make')}
              </Button>
              {!hasPhotos && <p className="mt-2 text-xs text-muted">{t('launch.noPhotosNote')}</p>}
              {make.isError && <p className="mt-2 text-sm text-danger">{errText(make.error)}</p>}
            </>
          )}
        </Step>
        {canMeta && (
          <Step n={4} done={metaReady} title={t('launch.facebook')} sub={metaReady ? `${m?.page?.name} · ${m?.ad_account?.name}` : m?.ready ? t('launch.facebookFinish') : t('launch.facebookSub')}
            action={<Link to={`/app/meta?back=/app/ads/${ad.id}`} className={cn('inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold',
              metaReady ? 'text-primary hover:bg-primary-soft' : 'bg-[#0866FF] text-white hover:bg-[#0759dd]')}>
              <PMeta weight="bold" className="h-4 w-4" />{metaReady ? t('launch.change') : m?.ready ? t('launch.finish') : t('launch.connect')}</Link>} />
        )}
      </ol>

      {!ad.location.trim() && <PlaceFix ad={ad} />}
      {canMeta ? (
        <Button size="xl" block disabled={!metaReady || !chosen || !ad.location.trim()} onClick={() => setConfirm(true)}>
          <PRocket weight="fill" className="h-5 w-5" />{t('launch.review', { total: ad.total_budget.toLocaleString('en-IN') })}
        </Button>
      ) : (
        <Button size="xl" block loading={guidedBusy} onClick={onGuided}><PRocket weight="fill" className="h-5 w-5" />{t('v2.ad.launch')}</Button>
      )}
      {canMeta && <button type="button" onClick={onGuided} className="block w-full cursor-pointer text-center text-sm font-semibold text-muted hover:text-primary">{t('launch.myself')}</button>}
      <p className="text-center text-xs text-muted">{t('v2.ad.budgetNote')}</p>
      <ConfirmSheet ad={ad} open={confirm} onOpenChange={setConfirm} />
    </Card>
  )
}

