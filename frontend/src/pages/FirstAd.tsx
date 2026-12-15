import { CheckCircle as PCheck, RocketLaunch as PRocket } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AdMock, DesignPicker, useAdDesigns } from '@/components/ad-preview'
import { useErrorText } from '@/components/generator'
import { FlowLayout, PageEnter } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { loadGuestDescribe, type AdPreview } from '@/lib/guest-describe'
import { loadGuestMedia } from '@/lib/guest-media'
import { loadImageUrl } from '@/lib/poster'
import { queryClient, useMe } from '@/lib/queries'
import type { AdData } from '@/lib/types'

/**
 * Right after "describe your business": the first ad, built in seconds. A guest saves it with their phone number
 * (and gets the free trial); an owner who is already signed in starts the trial and opens it.
 */
export default function FirstAd() {
  const { t } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { state } = useLocation() as { state: { ad?: AdData | AdPreview; guest?: boolean } | null }
  const { data: me } = useMe()
  const stored = loadGuestDescribe()
  const guest = !me && (state?.guest || !!stored)
  const ad = state?.ad ?? (guest ? stored?.ad : null) ?? null
  // The visitor's own logo and first product photo, still on the phone, go into the preview.
  const [imgs, setImgs] = useState<{ photo: HTMLImageElement | null; logo: HTMLImageElement | null }>({ photo: null, logo: null })
  useEffect(() => {
    if (!guest) return
    let alive = true
    loadGuestMedia().then(async (m) => {
      const load = (b: Blob | null | undefined) => (b ? loadImageUrl(URL.createObjectURL(b)).catch(() => null) : Promise.resolve(null))
      const [photo, logo] = await Promise.all([load(m.photos[0]), load(m.logo)])
      if (alive) setImgs({ photo, logo })
    })
    return () => {
      alive = false
    }
  }, [guest])
  const guestInfo = guest && stored ? { shop: stored.form.shop_name, category: stored.form.category, ...imgs } : undefined
  const designs = useAdDesigns(ad, { id: ad && 'id' in ad ? (ad as AdData).id : 'new', guest: guestInfo })

  const trial = useMutation({
    mutationFn: () => api.post('trial/start'),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      nav(ad && 'id' in ad ? `/app/ads/${ad.id}` : '/app', { replace: true })
    },
  })

  if (!ad) return <Navigate to={me ? (me.has_plan ? '/app' : '/plans') : '/describe'} replace />
  const saved = 'id' in ad
  const canTrial = !!me && !me.has_plan && !me.trial.used
  return (
    <FlowLayout>
      <PageEnter k="first-ad">
        <div className="mx-auto max-w-xl text-center">
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-success"><PCheck weight="fill" className="h-5 w-5" />{t('v2.firstAd.ready')}</p>
          <h1 className="mt-2 text-[30px] leading-tight tracking-[-0.03em] sm:text-[38px]">{t('v2.firstAd.title')}</h1>
          <p className="mx-auto mt-2 max-w-md text-muted">{guest ? t('v2.firstAd.guestSub') : t('v2.firstAd.sub')}</p>
        </div>
        <AdMock ad={ad} url={designs.url} designs={designs} className="mt-6" shopName={guestInfo?.shop} logoSrc={imgs.logo?.src} />
        <DesignPicker d={designs} className="mt-4" />
        <div className="mx-auto mt-6 max-w-md space-y-3">
          {trial.isError && <p className="text-center text-sm font-medium text-danger" role="alert">{errText(trial.error)}</p>}
          {guest ? (
            <>
              <Button size="xl" block onClick={() => nav('/start?from=ad')}><PRocket weight="fill" className="h-5 w-5" />{t('v2.firstAd.saveCta')}</Button>
              <Link to="/describe" className="block text-center text-sm font-semibold text-primary hover:underline">{t('v2.firstAd.edit')}</Link>
            </>
          ) : me?.has_plan && saved ? (
            <Button size="xl" block onClick={() => nav(`/app/ads/${ad.id}`, { replace: true })}><PRocket weight="fill" className="h-5 w-5" />{t('v2.firstAd.open')}</Button>
          ) : canTrial ? (
            <Button size="xl" block loading={trial.isPending} onClick={() => trial.mutate()}><PRocket weight="fill" className="h-5 w-5" />{t('v2.firstAd.cta')}</Button>
          ) : (
            <Button size="xl" block onClick={() => nav('/plans')}>{t('v2.firstAd.plans')}</Button>
          )}
          <p className="text-center text-sm text-muted">{t('v2.firstAd.note')}</p>
        </div>
      </PageEnter>
    </FlowLayout>
  )
}
