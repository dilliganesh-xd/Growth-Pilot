import {
  ArrowSquareOut as POpen, CheckCircle as PCheck, Copy as PCopy, DownloadSimple as PDownload,
  Stop as PStop, Trash as PTrash,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Check } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { LaunchChecklist, LimitFit } from '@/components/ad-launch'
import { MetaAdStatus } from '@/components/ad-results'
import { PlanLocked } from '@/components/allowance'
import { ApprovalCards } from '@/components/meta-connector'
import { AdMock, DesignPicker, useAdDesigns } from '@/components/ad-preview'
import { useErrorText } from '@/components/generator'
import { ErrorState } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge, Card, Chip, Field, Input, Skeleton, Textarea } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { downloadFile } from '@/lib/poster'
import { queryClient, useAd, useAds, useMe } from '@/lib/queries'
import type { AdData, AdLaunch, Gender } from '@/lib/types'
import { copyText } from '@/lib/utils'
import { adBadge } from '@/lib/ad-status'

const GENDERS: Gender[] = ['all', 'women', 'men']
const DAY_CHOICES = [3, 7, 14, 30]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-extrabold text-fg">{title}</h2>
      {children}
    </Card>
  )
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useT()
  const [done, setDone] = useState(false)
  return (
    <div className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-subtle">{label}</p>
        <p className="mt-0.5 whitespace-pre-line break-words text-sm text-fg">{value}</p>
      </div>
      <button type="button" aria-label={t('v2.ad.copy')} onClick={async () => { if (await copyText(value)) { setDone(true); setTimeout(() => setDone(false), 1500) } }}
        className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-2">
        {done ? <Check className="h-4 w-4 text-success" /> : <PCopy weight="bold" className="h-4 w-4" />}
      </button>
    </div>
  )
}

/** Guided launch: the steps in Meta Ads Manager, each field ready to copy, and "I've published it". */
function LaunchSheet({ ad, info, blob, open, onOpenChange }: { ad: AdData; info: AdLaunch | null; blob: Blob | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, tl } = useT()
  const errText = useErrorText()
  const steps = tl<{ t: string; b: string }[]>('v2.ad.steps')
  const interests = ad.interests.map((i) => t(`v2.ad.interestNames.${i}`)).join(', ')
  const who = `${ad.location || '—'} (+${ad.radius_km} km) · ${ad.age_min}–${ad.age_max} · ${t(`v2.ad.genders.${ad.gender}`)}`
  const all = [
    `${t('v2.ad.headline')}: ${ad.headline}`, `${t('v2.ad.text')}: ${ad.primary_text}`, `${t('v2.ad.whatsappText')}: ${ad.whatsapp_text}`,
    `${t('v2.ad.audience')}: ${who}`, `${t('v2.ad.interests')}: ${interests}`,
    `${t('v2.ad.budget')}: ₹${ad.daily_budget}/day × ${ad.days} = ₹${ad.total_budget}`,
  ].join('\n')
  const live = useMutation({
    mutationFn: () => api.post<AdData>(`ads/${ad.id}/status`, { status: 'launched' }),
    onSuccess: (r) => {
      queryClient.setQueryData(['ads', ad.id], r)
      queryClient.invalidateQueries({ queryKey: ['ads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(t('v2.ad.liveToast'))
      onOpenChange(false)
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('v2.ad.launchTitle')} description={t('v2.ad.launchSub')}>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
            <div className="min-w-0">
              <p className="font-bold text-fg">{s.t}</p>
              <p className="text-sm text-muted">{s.b}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <a href={info?.open_url ?? 'https://adsmanager.facebook.com/'} target="_blank" rel="noopener"
          className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1877F2] px-4 font-semibold text-white transition-opacity hover:opacity-90">
          <POpen weight="bold" className="h-5 w-5" />{t('v2.ad.openMeta')}
        </a>
        <Button size="lg" variant="secondary" disabled={!blob} onClick={() => blob && downloadFile(blob, 'ad-picture.png')}>
          <PDownload weight="bold" className="h-5 w-5" />{t('v2.ad.download')}
        </Button>
      </div>
      <div className="mt-4 space-y-2">
        <CopyRow label={t('v2.ad.headline')} value={ad.headline} />
        <CopyRow label={t('v2.ad.text')} value={ad.primary_text} />
        <CopyRow label={t('v2.ad.whatsappText')} value={ad.whatsapp_text} />
        <CopyRow label={t('v2.ad.audience')} value={`${who}\n${interests}`} />
        <CopyRow label={t('v2.ad.budget')} value={`₹${ad.daily_budget}/day × ${ad.days} = ₹${ad.total_budget}${ad.start_date ? ` · ${ad.start_date}` : ''}`} />
        {info?.link_url && <CopyRow label={t('v2.ad.link')} value={info.link_url} />}
        {info?.link_url && <p className="text-xs text-muted">{t('v2.ad.linkHint')}</p>}
      </div>
      <Button variant="ghost" block className="mt-2" onClick={async () => { if (await copyText(all)) toast.success(t('v2.ad.copied')) }}>
        <PCopy weight="bold" className="h-4 w-4" />{t('v2.ad.copyAll')}
      </Button>
      <Button size="xl" variant="success" block className="mt-3" loading={live.isPending} onClick={() => live.mutate()}>
        <PCheck weight="fill" className="h-5 w-5" />{t('v2.ad.markLive')}
      </Button>
      <p className="mt-3 text-center text-xs text-muted">{t('v2.ad.metaLater')}</p>
    </Sheet>
  )
}

/** One AI ad: preview as people will see it, words, audience, budget, launch and results. */
export default function AdDetail() {
  const { t } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const id = Number(useParams().id)
  const { data, isLoading, isError, refetch } = useAd(id)
  const { data: me } = useMe()
  const interestsAll = useAds().data?.interests ?? []
  const [ad, setAd] = useState<AdData | null>(null)
  const [platform, setPlatform] = useState<'facebook' | 'instagram'>('instagram')
  const [launch, setLaunch] = useState<AdLaunch | null>(null)
  const [sheet, setSheet] = useState(false)
  const [spent, setSpent] = useState('')
  const [chats, setChats] = useState('')
  useEffect(() => {
    if (data) {
      setAd(data)
      setSpent(data.spent?.toString() ?? '')
      setChats(data.messages?.toString() ?? '')
    }
  }, [data])
  const designs = useAdDesigns(ad, { id, only: !!data?.creatives.some((c) => c.chosen) })
  const set = <K extends keyof AdData>(k: K, v: AdData[K]) => setAd((a) => (a ? { ...a, [k]: v } : a))

  const done = (r: AdData) => {
    queryClient.setQueryData(['ads', id], r)
    queryClient.invalidateQueries({ queryKey: ['ads'], exact: true })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }
  const save = useMutation({
    mutationFn: () => {
      const a = ad!
      return api.patch<AdData>(`ads/${id}`, {
        headline: a.headline, primary_text: a.primary_text, poster_headline: a.poster_headline, poster_cta: a.poster_cta, offer: a.offer,
        whatsapp_text: a.whatsapp_text, location: a.location, radius_km: a.radius_km, age_min: a.age_min, age_max: a.age_max, gender: a.gender,
        interests: a.interests, platforms: a.platforms, daily_budget: a.daily_budget, days: a.days, start_date: a.start_date,
      })
    },
    onSuccess: (r) => {
      done(r)
      toast.success(t('v2.ad.saved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  const open = useMutation({
    mutationFn: async () => {
      if (dirty) await save.mutateAsync()
      return api.post<AdLaunch>(`ads/${id}/launch`)
    },
    onSuccess: (r) => {
      setLaunch(r)
      done(r.ad)
      setSheet(true)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const status = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<AdData>(`ads/${id}/status`, body),
    onSuccess: (r) => {
      done(r)
      toast.success(t('v2.ad.saved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  const del = useMutation({
    mutationFn: () => api.del(`ads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      nav('/app/ads', { replace: true })
    },
  })

  if (isLoading || (!ad && !isError)) return <div className="space-y-3"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-[520px]" /></div>
  if (isError || !data || !ad) return <ErrorState onRetry={() => refetch()} />
  const dirty = JSON.stringify({ ...ad, link: null }) !== JSON.stringify({ ...data, link: null })
  const perChat = ad.spent && ad.messages ? Math.round(ad.spent / ad.messages) : null

  return (
    <div className="space-y-5 pb-28">
      <div>
        <Link to="/app/ads" className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary"><ArrowLeft className="h-4 w-4" />{t('v2.ad.back')}</Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-[26px] leading-tight tracking-[-0.03em]">{data.headline}</h1>
          <Badge tone={adBadge(data).tone}>{t(adBadge(data).label)}</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-3 lg:sticky lg:top-24">
          <div className="flex justify-center gap-2" role="radiogroup">
            {(['instagram', 'facebook'] as const).map((p) => <Chip key={p} selected={platform === p} onClick={() => setPlatform(p)} className="min-h-9 py-1 text-sm">{t(`v2.ad.platforms.${p}`)}</Chip>)}
          </div>
          {/* The picture that will run: the chosen poster or reel once made, else a live preview of the words. */}
          {(() => {
            const chosen = data.creatives.find((c) => c.chosen)
            if (chosen) return <AdMock ad={ad} url={chosen.url} video={chosen.kind === 'video'} platform={platform} />
            return <><AdMock ad={ad} url={designs.url} designs={designs} platform={platform} /><DesignPicker d={designs} /></>
          })()}
        </div>

        <div className="min-w-0 space-y-4">
          <ApprovalCards adId={data.id} />
          {data.on_meta && data.status !== 'draft' ? (
            <MetaAdStatus ad={data} />
          ) : data.status === 'draft' && me && !me.has_plan ? (
            <PlanLocked title={t('v2.allow.lockedLaunch')} />
          ) : data.status === 'draft' ? (
            <LaunchChecklist ad={data} onGuided={() => open.mutate()} guidedBusy={open.isPending} />
          ) : (
            <Section title={t('v2.ad.results')}>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-surface-2 p-3"><p className="font-display text-2xl font-bold tabular">{data.link?.clicks ?? 0}</p><p className="text-xs text-muted">{t('v2.ad.linkClicks')}</p></div>
                <div className="rounded-xl bg-surface-2 p-3"><p className="font-display text-2xl font-bold tabular">{data.leads}</p><p className="text-xs text-muted">{t('v2.ad.leadsCount')}</p></div>
                <div className="rounded-xl bg-surface-2 p-3"><p className="font-display text-2xl font-bold tabular">{perChat ? `₹${perChat}` : '—'}</p><p className="text-xs text-muted">{t('v2.ad.perChatLabel')}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('v2.ad.spent')} htmlFor="ad-spent"><Input id="ad-spent" inputMode="numeric" value={spent} onChange={(e) => setSpent(e.target.value.replace(/\D/g, ''))} /></Field>
                <Field label={t('v2.ad.chats')} htmlFor="ad-chats"><Input id="ad-chats" inputMode="numeric" value={chats} onChange={(e) => setChats(e.target.value.replace(/\D/g, ''))} /></Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => status.mutate({ spent, messages: chats })} loading={status.isPending}>{t('v2.ad.saveResults')}</Button>
                {data.status === 'launched' && <Button variant="secondary" onClick={() => status.mutate({ status: 'ended' })}><PStop weight="fill" className="h-4 w-4" />{t('v2.ad.end')}</Button>}
                <Button variant="ghost" onClick={() => open.mutate()}>{t('v2.ad.again')}</Button>
              </div>
            </Section>
          )}

          {/* Once on Facebook the running ad cannot change from here: the fields are shown read-only. */}
          {data.on_meta && <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">{t('launch.locked')}</p>}
          <fieldset disabled={data.on_meta} className="min-w-0 space-y-4 disabled:opacity-70">
          <Section title={t('v2.ad.words')}>
            <Field label={t('v2.ad.headline')} htmlFor="ad-h"><Input id="ad-h" value={ad.headline} maxLength={80} onChange={(e) => set('headline', e.target.value)} /></Field>
            <Field label={t('v2.ad.text')} htmlFor="ad-t"><Textarea id="ad-t" rows={4} value={ad.primary_text} maxLength={600} onChange={(e) => set('primary_text', e.target.value)} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('v2.ad.posterHeadline')} htmlFor="ad-ph"><Input id="ad-ph" value={ad.poster_headline} maxLength={40} onChange={(e) => set('poster_headline', e.target.value)} /></Field>
              <Field label={t('v2.ad.posterCta')} htmlFor="ad-pc"><Input id="ad-pc" value={ad.poster_cta} maxLength={40} onChange={(e) => set('poster_cta', e.target.value)} /></Field>
            </div>
            <Field label={t('v2.ads.offer')} htmlFor="ad-o" hint={t('v2.ads.offerHint')}><Input id="ad-o" value={ad.offer} maxLength={60} onChange={(e) => set('offer', e.target.value)} /></Field>
            <Field label={t('v2.ad.whatsappText')} htmlFor="ad-w" hint={t('v2.ad.whatsappHint')}><Input id="ad-w" value={ad.whatsapp_text} maxLength={200} onChange={(e) => set('whatsapp_text', e.target.value)} /></Field>
          </Section>

          <Section title={t('v2.ad.audience')}>
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label={t('v2.ad.location')} htmlFor="ad-loc"><Input id="ad-loc" value={ad.location} maxLength={80} onChange={(e) => set('location', e.target.value)} /></Field>
              <Field label={t('v2.ad.radius')} htmlFor="ad-r"><Input id="ad-r" inputMode="numeric" className="w-24" value={ad.radius_km} onChange={(e) => set('radius_km', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('v2.ad.ageFrom')} htmlFor="ad-a1"><Input id="ad-a1" inputMode="numeric" value={ad.age_min} onChange={(e) => set('age_min', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
              <Field label={t('v2.ad.ageTo')} htmlFor="ad-a2"><Input id="ad-a2" inputMode="numeric" value={ad.age_max} onChange={(e) => set('age_max', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.ad.gender')}</legend>
              <div className="flex flex-wrap gap-2">{GENDERS.map((g) => <Chip key={g} selected={ad.gender === g} onClick={() => set('gender', g)} className="min-h-10 py-1.5">{t(`v2.ad.genders.${g}`)}</Chip>)}</div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.ad.interests')}</legend>
              <div className="flex flex-wrap gap-2">
                {interestsAll.map((i) => (
                  <Chip key={i} multi selected={ad.interests.includes(i)} className="min-h-10 py-1.5"
                    onClick={() => set('interests', ad.interests.includes(i) ? ad.interests.filter((x) => x !== i) : [...ad.interests, i].slice(0, 6))}>
                    {t(`v2.ad.interestNames.${i}`)}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.ad.where')}</legend>
              <div className="flex flex-wrap gap-2">
                {(['instagram', 'facebook'] as const).map((p) => (
                  <Chip key={p} multi selected={ad.platforms.includes(p)} className="min-h-10 py-1.5"
                    onClick={() => set('platforms', ad.platforms.includes(p) ? ad.platforms.filter((x) => x !== p) : [...ad.platforms, p])}>
                    {t(`v2.ad.platforms.${p}`)}
                  </Chip>
                ))}
              </div>
            </fieldset>
          </Section>

          <Section title={t('v2.ad.budget')}>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('v2.ad.perDay')} htmlFor="ad-b"><Input id="ad-b" inputMode="numeric" value={ad.daily_budget} onChange={(e) => set('daily_budget', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
              <Field label={t('v2.ad.start')} htmlFor="ad-s"><Input id="ad-s" type="date" value={ad.start_date ?? ''} onChange={(e) => set('start_date', e.target.value || null)} /></Field>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.ad.days')}</legend>
              <div className="flex flex-wrap gap-2">{DAY_CHOICES.map((d) => <Chip key={d} selected={ad.days === d} onClick={() => set('days', d)} className="min-h-10 py-1.5">{t('v2.ad.nDays', { count: d })}</Chip>)}</div>
            </fieldset>
            <p className="rounded-xl bg-surface-2 px-4 py-3 font-semibold text-fg">{t('v2.ad.total', { total: (ad.daily_budget * ad.days).toLocaleString('en-IN') })}</p>
            {data.status === 'draft' && <LimitFit total={ad.daily_budget * ad.days} days={ad.days} onFit={(d) => set('daily_budget', d)} backTo={`/app/ads/${data.id}`} />}
            <p className="text-xs text-muted">{t('v2.ad.budgetNote')}</p>
          </Section>
          </fieldset>

          <Button variant="ghost" onClick={() => { if (window.confirm(t('v2.ad.deleteConfirm'))) del.mutate() }}><PTrash weight="bold" className="h-4 w-4" />{t('v2.ad.delete')}</Button>
        </div>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-24 z-40 px-4 lg:bottom-6">
          <div className="mx-auto flex max-w-md items-center gap-3 rounded-full border border-line bg-surface p-2 pl-5 shadow-pop">
            <span className="flex-1 text-sm font-semibold text-fg">{t('v2.ad.unsaved')}</span>
            <Button onClick={() => save.mutate()} loading={save.isPending}>{t('v2.ad.save')}</Button>
          </div>
        </div>
      )}
      <LaunchSheet ad={ad} info={launch} blob={designs.blob} open={sheet} onOpenChange={setSheet} />
    </div>
  )
}
