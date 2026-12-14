import { CheckCircle as PCheck, InstagramLogo as PInstagram, MapPin as PMap, WhatsappLogo as PWhatsapp } from '@phosphor-icons/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useErrorText } from '@/components/generator'
import { PageLoader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, Field, Input } from '@/components/ui/primitives'
import i18n, { useT } from '@/i18n'
import { api } from '@/lib/api'
import type { PublicPageData } from '@/lib/types'
import { tenDigits } from '@/lib/utils'

/** The business's public page (/p/<slug>): who they are, their offer, WhatsApp, and an enquiry form that becomes a lead. */
export default function PublicPage() {
  const { slug = '' } = useParams()
  const { t, pick } = useT()
  const errText = useErrorText()
  const { data, isLoading, isError } = useQuery({ queryKey: ['public-page', slug], queryFn: () => api.get<PublicPageData>(`p/${slug}`), retry: false })
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [need, setNeed] = useState('')
  const [website, setWebsite] = useState('')
  const send = useMutation({ mutationFn: () => api.post(`p/${slug}/enquiry`, { name, phone, need, website }) })

  // The page speaks the owner's language, unless the visitor already picked one.
  useEffect(() => {
    if (data?.language && !localStorage.getItem('i18nextLng')) i18n.changeLanguage(data.language)
  }, [data?.language])
  useEffect(() => {
    if (!data) return
    const before = document.title
    document.title = data.shop
    return () => {
      document.title = before
    }
  }, [data])

  if (isLoading) return <PageLoader />
  if (isError || !data) return <div className="grid min-h-dvh place-items-center bg-app p-6 text-center text-muted">{t('v2.public.notFound')}</div>

  const accent = data.colors.primary || 'var(--primary)'
  const ok = name.trim().length >= 2 && /^[6-9]\d{9}$/.test(phone)
  return (
    <div className="min-h-dvh bg-app">
      <div className="h-36" style={{ background: `linear-gradient(135deg, ${accent}, ${data.colors.secondary || accent})` }} />
      <main className="mx-auto -mt-16 max-w-lg space-y-4 px-4 pb-12">
        <Card className="p-6 text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center overflow-hidden rounded-full border-4 border-surface bg-surface-2 text-2xl font-bold shadow-card" style={{ color: accent }}>
            {data.logo ? <img src={data.logo} alt="" className="h-full w-full object-cover" /> : data.shop.slice(0, 1).toUpperCase()}
          </span>
          <h1 className="mt-3 text-[28px] leading-tight tracking-[-0.03em]">{data.shop}</h1>
          {(data.headline || data.tagline) && <p className="mt-1 font-semibold text-fg">{data.headline || data.tagline}</p>}
          <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted">
            {data.category && <span>{pick(data.category)}</span>}
            {data.city && <><span aria-hidden>·</span><PMap weight="fill" className="h-4 w-4" />{data.city}</>}
          </p>
          {data.offer && <p className="mx-auto mt-4 inline-block rounded-full px-4 py-1.5 text-sm font-bold text-white" style={{ background: accent }}>{data.offer}</p>}
          {data.about && <p className="mt-4 text-left text-[15px] leading-relaxed text-fg">{data.about}</p>}
          {data.products.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">{data.products.map((p) => <span key={p} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-medium text-fg">{p}</span>)}</div>
          )}
          <div className="mt-5 grid gap-2">
            <a href={data.whatsapp_url} target="_blank" rel="noopener" className="inline-flex h-13 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 text-base font-bold text-white transition-opacity hover:opacity-90">
              <PWhatsapp weight="fill" className="h-6 w-6" />{t('v2.public.chat')}
            </a>
            {data.instagram && (
              <a href={`https://instagram.com/${data.instagram}`} target="_blank" rel="noopener" className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line text-sm font-semibold text-fg hover:bg-surface-2">
                <PInstagram weight="fill" className="h-5 w-5" />@{data.instagram}
              </a>
            )}
          </div>
        </Card>

        <Card className="p-6">
          {send.isSuccess ? (
            <div className="py-4 text-center">
              <PCheck weight="fill" className="mx-auto h-14 w-14 text-success" />
              <p className="mt-3 font-semibold text-fg">{t('v2.public.sent')}</p>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) send.mutate() }}>
              <h2 className="text-lg font-extrabold text-fg">{t('v2.public.enquire')}</h2>
              <Field label={t('v2.public.name')} htmlFor="pp-n"><Input id="pp-n" autoComplete="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label={t('v2.public.phone')} htmlFor="pp-p">
                <Input id="pp-p" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" value={phone}
                  onChange={(e) => setPhone(tenDigits(e.target.value))} />
              </Field>
              <Field label={t('v2.public.need')} htmlFor="pp-q"><Input id="pp-q" value={need} maxLength={300} onChange={(e) => setNeed(e.target.value)} /></Field>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden />
              {send.isError && <p className="text-sm font-medium text-danger" role="alert">{errText(send.error)}</p>}
              <Button type="submit" size="lg" block disabled={!ok} loading={send.isPending}>{t('v2.public.send')}</Button>
            </form>
          )}
        </Card>
        <p className="text-center text-xs text-subtle">{t('v2.public.powered')}</p>
      </main>
    </div>
  )
}
