import { Megaphone as PMegaphone, Plus as PPlus, Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { ChevronRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useProductChoices } from '@/components/daily'
import { AllowanceBar, isAllowanceError, OutOfAllowance, PlanLocked, refreshUsage } from '@/components/allowance'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { MicButton } from '@/components/mic-button'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, Chip, Field, Input, Skeleton, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useAds, useMe } from '@/lib/queries'
import type { AdData } from '@/lib/types'
import { adBadge } from '@/lib/ad-status'
import { MetaAccountAdsCard } from '@/components/ad-results'


/** "Make an ad": one line (what to sell), the product and an optional offer. The AI builds the rest. */
export function AdNew() {
  const { t, lang } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const products = useProductChoices()
  const [line, setLine] = useState('')
  const [product, setProduct] = useState('')
  const [offer, setOffer] = useState('')
  const { data: me } = useMe()
  const build = useMutation({
    mutationFn: () => api.post<AdData>('ads', { line, product: product || products[0] || '', offer, language: lang }),
    onSuccess: (ad) => {
      queryClient.invalidateQueries({ queryKey: ['ads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      refreshUsage()
      nav(`/app/ads/${ad.id}`, { replace: true })
    },
  })
  return (
    <div className="space-y-5">
      <PageHeader title={t('v2.ads.newTitle')} sub={t('v2.ads.newSub')} />
      {me && !me.has_plan ? <PlanLocked /> : <AllowanceBar only="ads" />}
      {isAllowanceError(build.error) && <OutOfAllowance kind="ad" />}
      {me?.has_plan && <Card className="space-y-5 p-5 sm:p-6">
        <Field label={t('v2.ads.lineLabel')} htmlFor="ad-line">
          <div className="relative">
            <Textarea id="ad-line" rows={3} value={line} maxLength={300} onChange={(e) => setLine(e.target.value)} placeholder={t('v2.ads.linePh')} className="pr-16 text-[17px]" />
            <MicButton value={line} onChange={(v) => setLine(v.slice(0, 300))} className="absolute bottom-3 right-3" />
          </div>
        </Field>
        {products.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.ads.product')}</legend>
            <div className="flex flex-wrap gap-2">
              {products.map((p) => <Chip key={p} selected={(product || products[0]) === p} onClick={() => setProduct(p)} className="min-h-10 py-1.5">{p}</Chip>)}
            </div>
          </fieldset>
        )}
        <Field label={t('v2.ads.offer')} htmlFor="ad-offer" hint={t('v2.ads.offerHint')}>
          <Input id="ad-offer" value={offer} maxLength={60} onChange={(e) => setOffer(e.target.value)} placeholder={t('v2.ads.offerPh')} />
        </Field>
        {build.isError && !isAllowanceError(build.error) && <p className="text-sm font-medium text-danger" role="alert">{errText(build.error)}</p>}
        <Button size="xl" block onClick={() => build.mutate()} disabled={build.isPending}>
          {build.isPending ? <><Loader2 className="h-5 w-5 animate-spin" /> {t('v2.ads.building')}</> : <><PSparkle weight="fill" className="h-5 w-5" /> {t('v2.ads.build')}</>}
        </Button>
        <p className="text-center text-xs text-muted">{t('v2.ads.buildNote')}</p>
      </Card>}
    </div>
  )
}

function AdRow({ ad }: { ad: AdData }) {
  const { t } = useT()
  return (
    <Link to={`/app/ads/${ad.id}`} className="group flex cursor-pointer items-center gap-3 py-3.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><PMegaphone weight="fill" className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-semibold text-fg">{ad.headline}</span>
          <Badge tone={adBadge(ad).tone}>{t(adBadge(ad).label)}</Badge>
        </span>
        <span className="block truncate text-sm text-muted">
          {t('v2.ads.budgetLine', { daily: ad.daily_budget.toLocaleString('en-IN'), days: ad.days })}
          {ad.link ? ` · ${t('v2.ads.clicks', { count: ad.link.clicks })}` : ''}
          {ad.leads ? ` · ${t('v2.ads.leads', { count: ad.leads })}` : ''}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}

/** v2 Ads: every AI-built ad, its status and results. */
export default function Ads() {
  const { t } = useT()
  const { data, isLoading, isError, refetch } = useAds()
  return (
    <div className="space-y-5">
      <PageHeader title={t('v2.ads.title')} sub={t('v2.ads.sub')} action={<ButtonLink to="/app/ads/new"><PPlus weight="bold" className="h-4 w-4" />{t('v2.ads.new')}</ButtonLink>} />
      <MetaAccountAdsCard />
      {isLoading ? <Skeleton className="h-60" /> : isError || !data ? <ErrorState onRetry={() => refetch()} /> : data.ads.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-muted">{t('v2.ads.empty')}</p>
          <ButtonLink to="/app/ads/new" size="lg" className="mt-4"><PSparkle weight="fill" className="h-5 w-5" />{t('v2.ads.new')}</ButtonLink>
        </Card>
      ) : (
        <Card className="px-4 py-1"><div className="divide-y divide-line">{data.ads.map((a) => <AdRow key={a.id} ad={a} />)}</div></Card>
      )}
    </div>
  )
}
