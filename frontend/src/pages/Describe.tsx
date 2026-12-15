import { ArrowLeft as PBack, Camera as PCamera, ImageSquare as PImage, Microphone as PMic, Plus as PPlus, Sparkle as PSparkle, Storefront as PLogo, X as PX } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { FlowLayout, PageEnter, PageLoader } from '@/components/layout'
import { canSpeak, MicButton } from '@/components/mic-button'
import { Button } from '@/components/ui/button'
import { Chip, Field, Input, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { loadGuestDescribe, saveGuestDescribe, type AdPreview, type GuestForm } from '@/lib/guest-describe'
import { loadGuestMedia, MAX_PHOTOS, setGuestMedia, shrinkImage, uploadGuestMedia, type GuestMedia } from '@/lib/guest-media'
import { queryClient, useMe } from '@/lib/queries'
import type { AdData, Me } from '@/lib/types'
import { cn, isMobile, tenDigits } from '@/lib/utils'
import { guessCity, guessProducts, guessType } from '@/lib/guess'

const CATEGORIES = ['boutique', 'salon', 'jewellery', 'cafe', 'restaurant', 'grocery', 'retail', 'electronics', 'furniture',
  'home_insta', 'fitness', 'classes', 'events', 'auto', 'travel', 'other'] as const

/** Preview URLs for blobs, freed when they change. */
function useBlobUrls(blobs: (Blob | null)[]) {
  const urls = useMemo(() => blobs.map((b) => (b ? URL.createObjectURL(b) : '')), [blobs])
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls])
  return urls
}

/** Step 2: the logo and real photos of what they sell. The ads are made from these. */
function MediaStep({ media, onChange }: { media: GuestMedia; onChange: (m: GuestMedia) => void }) {
  const { t } = useT()
  const logoInput = useRef<HTMLInputElement>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const blobs = useMemo(() => [media.logo, ...media.photos], [media])
  const [logoUrl, ...photoUrls] = useBlobUrls(blobs)

  async function addLogo(f?: File) {
    if (!f || !f.type.startsWith('image/')) return
    setBusy(true)
    try {
      onChange({ ...media, logo: await shrinkImage(f, 512, 'image/png') })
    } catch {
      toast.error(t('v2.media.badImage'))
    } finally {
      setBusy(false)
    }
  }
  async function addPhotos(files: File[]) {
    setBusy(true)
    try {
      const room = MAX_PHOTOS - media.photos.length
      const added = await Promise.all(files.filter((f) => f.type.startsWith('image/')).slice(0, room).map((f) => shrinkImage(f)))
      onChange({ ...media, photos: [...media.photos, ...added] })
    } catch {
      toast.error(t('v2.media.badImage'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { addLogo(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={photoInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos([...(e.target.files ?? [])]); e.target.value = '' }} />

      <section className="rounded-3xl border border-line bg-surface p-5">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => logoInput.current?.click()} aria-label={media.logo ? t('v2.media.changeLogo') : t('v2.media.addLogo')}
            className={cn('grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl transition-colors',
              media.logo ? 'border border-line bg-white' : 'border-2 border-dashed border-primary/40 bg-primary-soft/40 text-primary hover:bg-primary-soft')}>
            {logoUrl ? <img src={logoUrl} alt="" className="h-full w-full object-contain p-1.5" /> : <PLogo weight="duotone" className="h-9 w-9" />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-fg">{t('v2.media.logo')} <span className="font-normal text-muted">{t('v2.media.optional')}</span></p>
            <p className="text-sm text-muted">{t('v2.media.logoHint')}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => logoInput.current?.click()}>{media.logo ? t('v2.media.changeLogo') : t('v2.media.addLogo')}</Button>
              {media.logo && <Button size="sm" variant="ghost" onClick={() => onChange({ ...media, logo: null })}>{t('v2.media.remove')}</Button>}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-5">
        <p className="font-bold text-fg">{t('v2.media.photos')}</p>
        <p className="text-sm text-muted">{t('v2.media.photosHint')}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photoUrls.map((u, i) => (
            <div key={u} className="relative aspect-square overflow-hidden rounded-2xl border border-line bg-surface-2">
              <img src={u} alt="" className="h-full w-full object-cover" />
              <button type="button" aria-label={t('v2.media.remove')} onClick={() => onChange({ ...media, photos: media.photos.filter((_, j) => j !== i) })}
                className="absolute right-1.5 top-1.5 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80">
                <PX weight="bold" className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {media.photos.length < MAX_PHOTOS && (
            <button type="button" onClick={() => photoInput.current?.click()} disabled={busy}
              className="grid aspect-square cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/40 text-primary transition-colors hover:bg-primary-soft disabled:cursor-wait">
              {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : (
                <span className="flex flex-col items-center gap-1 px-2 text-center text-xs font-semibold">
                  {media.photos.length ? <PPlus weight="bold" className="h-6 w-6" /> : <PCamera weight="duotone" className="h-8 w-8" />}
                  {media.photos.length ? t('v2.media.addMore') : t('v2.media.addPhotos')}
                </span>
              )}
            </button>
          )}
        </div>
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {[t('v2.media.tip1'), t('v2.media.tip2')].map((x) => <li key={x} className="flex gap-1.5"><PImage weight="fill" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{x}</li>)}
        </ul>
      </section>
    </div>
  )
}

/**
 * v2 setup, before any phone number:
 *   step 1  one line about the business (typed or spoken), its type, name, products, city and WhatsApp
 *   step 2  the logo and real photos of what they sell, so the ads show their own products
 * Then the first ad is built from all of it.
 */
export default function Describe() {
  const { t, tl, lang } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data: me, isLoading } = useMe()
  const saved = loadGuestDescribe()?.form
  const [step, setStep] = useState<1 | 2>(1)
  const [line, setLine] = useState(saved?.line ?? '')
  const [category, setCategory] = useState<string>(saved?.category ?? '')
  const [businessType, setBusinessType] = useState(saved?.business_type ?? '')
  const [customers, setCustomers] = useState(saved?.customers ?? '')
  const [shop, setShop] = useState(saved?.shop_name ?? '')
  const [products, setProducts] = useState(saved?.products ?? '')
  const [city, setCity] = useState(saved?.city ?? '')
  const [whatsapp, setWhatsapp] = useState(tenDigits(saved?.whatsapp ?? ''))
  const [instagram, setInstagram] = useState(saved?.instagram ?? '')
  const [media, setMedia] = useState<GuestMedia>({ logo: null, photos: [] })
  // Fields the owner typed or picked themselves; the guesses from the line never touch those.
  const touched = useRef(new Set<string>(Object.entries(saved ?? {}).filter(([, v]) => !!v).map(([k]) => k)))
  const touch = (k: string) => touched.current.add(k)
  const [guessed, setGuessed] = useState(false)
  const [tried, setTried] = useState(false)  // the owner tapped Next: show what is missing

  // Fill the type, city and products from the one line, a moment after the owner stops typing.
  useEffect(() => {
    const id = window.setTimeout(() => {
      let any = false
      const fill = (key: string, value: string, setter: (v: string) => void) => {
        if (!value || touched.current.has(key)) return
        setter(value)
        any = true
      }
      fill('category', guessType(line), setCategory)
      fill('city', guessCity(line), setCity)
      fill('products', guessProducts(line), setProducts)
      if (any) setGuessed(true)
    }, 500)
    return () => window.clearTimeout(id)
  }, [line])

  useEffect(() => {
    loadGuestMedia().then((m) => setMedia({ ...m }))
  }, [])
  function changeMedia(m: GuestMedia) {
    setMedia(m)
    setGuestMedia(m)
  }

  // Demo build only: one tap fills a sample bakery with its logo and photos, then shows the photo step.
  const [filling, setFilling] = useState(false)
  const fillSample = import.meta.env.VITE_DEMO === '1' ? async () => {
    setFilling(true)
    try {
      const { SAMPLE_FORM: f, sampleMedia } = await import('@/demo/sample-shop')
      for (const k of ['category', 'shop_name', 'products', 'city']) touch(k)
      setLine(f.line)
      setCategory(f.category)
      setShop(f.shop_name)
      setProducts(f.products)
      setCity(f.city)
      setWhatsapp(f.whatsapp)
      setInstagram(f.instagram)
      changeMedia(await sampleMedia())
      setStep(2)
      window.scrollTo(0, 0)
    } finally {
      setFilling(false)
    }
  } : undefined

  const go = useMutation({
    mutationFn: async () => {
      const form: GuestForm = { line, category, shop_name: shop, products, city, whatsapp, instagram, language: lang,
        business_type: category === 'other' ? businessType.trim() : '', customers: customers.trim() }
      if (!me) {
        // Guest: build the ad without saving anything; logo and photos wait on the phone until sign-up.
        const ad = await api.post<AdPreview>('ads/preview', { ...form, product: products.split(',')[0]?.trim() ?? '' })
        saveGuestDescribe({ form, ad })
        return { ad, guest: true }
      }
      const r = await api.post<{ me: Me }>('describe', { ...form, whatsapp: whatsapp || me.phone })
      queryClient.setQueryData(['me'], r.me)
      await uploadGuestMedia()
      const ad = await api.post<AdData>('ads', { line, product: products.split(',')[0]?.trim() ?? '', language: lang })
      queryClient.invalidateQueries({ queryKey: ['business'] })
      queryClient.invalidateQueries({ queryKey: ['photos'] })
      return { ad, guest: false }
    },
    onSuccess: (r) => nav('/first-ad', { replace: !r.guest, state: r }),
  })

  if (isLoading) return <PageLoader />
  if (me?.interview_completed) return <Navigate to="/app" replace />

  const waBad = whatsapp.length > 0 && !isMobile(whatsapp)  // empty is fine: the sign-up number is used
  const missing = {
    line: line.trim().length < 8, category: !category, type: category === 'other' && businessType.trim().length < 3,
    shop: shop.trim().length < 2, city: city.trim().length < 2, wa: waBad,
  }
  const ok = !Object.values(missing).some(Boolean)
  const FIELD_ID: Record<keyof typeof missing, string> = { line: 'd-line', category: 'd-category', type: 'd-type', shop: 'd-shop', city: 'd-city', wa: 'd-wa' }
  function next() {
    if (ok) {
      setStep(2)
      window.scrollTo(0, 0)
      return
    }
    setTried(true)
    const first = (Object.keys(missing) as (keyof typeof missing)[]).find((k) => missing[k])
    const el = first && document.getElementById(FIELD_ID[first])
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.focus({ preventScroll: true })
  }
  const err = (k: keyof typeof missing, text: string) => (tried && missing[k] ? text : undefined)
  const hasPhoto = media.photos.length > 0
  return (
    <FlowLayout>
      <PageEnter k={`describe-${step}`}>
        <div className="mx-auto max-w-xl">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((n) => <span key={n} className={cn('h-1.5 flex-1 rounded-full', n <= step ? 'bg-primary' : 'bg-line')} />)}
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.1em] text-primary">
            <PSparkle weight="fill" className="h-4 w-4" />{t('v2.describe.stepOf', { n: step, total: 3 })}
          </p>

          {step === 1 ? (
            <>
              <h1 className="mt-2 text-[30px] leading-tight tracking-[-0.03em] sm:text-[38px]">{t('v2.describe.title')}</h1>
              <p className="mt-2 text-muted">{t('v2.describe.sub')}</p>
              {fillSample && (
                <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-primary/50 bg-primary-soft/40 p-4">
                  <p className="min-w-0 flex-1 text-sm text-fg"><b>{t('demo.sampleTag')}</b> {t('demo.sampleNote')}</p>
                  <Button size="sm" onClick={fillSample} disabled={filling}>
                    {filling ? <Loader2 className="h-4 w-4 animate-spin" /> : <PSparkle weight="fill" className="h-4 w-4" />}{t('demo.useSample')}
                  </Button>
                </div>
              )}
              <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); next() }}>
                <Field label={t('v2.describe.lineLabel')} htmlFor="d-line" error={err('line', t('v2.describe.needLine'))} hint={canSpeak() ? <span className="inline-flex items-center gap-1"><PMic weight="fill" className="h-3.5 w-3.5 text-primary" />{t('mic.hint')}</span> : undefined}>
                  <div className="relative">
                    <Textarea id="d-line" rows={3} value={line} maxLength={300} onChange={(e) => setLine(e.target.value)} placeholder={t('v2.describe.linePh')} className="pr-16 text-[17px]" />
                    <MicButton value={line} onChange={(v) => setLine(v.slice(0, 300))} className="absolute bottom-3 right-3" />
                  </div>
                </Field>
                <div className="-mt-2 flex flex-wrap gap-2">
                  {tl<string[]>('v2.describe.examples').map((ex) => (
                    <button key={ex} type="button" onClick={() => setLine(ex)} className="cursor-pointer rounded-full border border-dashed border-line-strong px-3 py-1.5 text-left text-[13px] text-muted transition-colors hover:border-primary hover:text-primary">{ex}</button>
                  ))}
                </div>
                {guessed && (
                  <p className="-mt-2 flex items-center gap-1.5 rounded-xl bg-primary-soft/60 px-3 py-2 text-[13px] text-fg" role="status">
                    <PSparkle weight="fill" className="h-4 w-4 shrink-0 text-primary" />{t('v2.describe.guessed')}
                  </p>
                )}
                <fieldset id="d-category" tabIndex={-1} className="scroll-mt-24 outline-none">
                  <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.describe.category')}</legend>
                  <div className="flex flex-wrap gap-2" role="radiogroup">
                    {CATEGORIES.map((c) => <Chip key={c} selected={category === c} onClick={() => { touch('category'); setCategory(c) }}>{t(`v2.categories.${c}`)}</Chip>)}
                  </div>
                  {err('category', t('v2.describe.needCategory')) && <p className="mt-2 text-sm font-medium text-danger" role="alert">{t('v2.describe.needCategory')}</p>}
                </fieldset>
                {category === 'other' && (
                  <Field label={t('v2.describe.otherType')} htmlFor="d-type" error={err('type', t('v2.describe.needType'))}>
                    <Input id="d-type" value={businessType} maxLength={80} autoFocus onChange={(e) => setBusinessType(e.target.value)} placeholder={t('v2.describe.otherTypePh')} />
                  </Field>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('v2.describe.shop')} htmlFor="d-shop" error={err('shop', t('v2.describe.needShop'))}>
                    <Input id="d-shop" value={shop} maxLength={120} onChange={(e) => { touch('shop_name'); setShop(e.target.value) }} placeholder={t('v2.describe.shopPh')} />
                  </Field>
                  <Field label={t('v2.describe.city')} htmlFor="d-city" hint={t('v2.describe.cityHint')} error={err('city', t('v2.describe.needCity'))}>
                    <Input id="d-city" value={city} maxLength={80} autoComplete="address-level2" onChange={(e) => { touch('city'); setCity(e.target.value) }} />
                  </Field>
                </div>
                <Field label={t('v2.describe.products')} htmlFor="d-products">
                  <Input id="d-products" value={products} maxLength={200} onChange={(e) => { touch('products'); setProducts(e.target.value) }} placeholder={t('v2.describe.productsPh')} />
                </Field>
                <Field label={t('v2.describe.customers')} htmlFor="d-customers" hint={t('v2.describe.customersHint')}>
                  <Input id="d-customers" value={customers} maxLength={200} onChange={(e) => setCustomers(e.target.value)} placeholder={t('v2.describe.customersPh')} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('v2.describe.whatsapp')} htmlFor="d-wa" hint={me ? t('v2.describe.whatsappHint') : t('v2.describe.whatsappHintGuest')}
                    error={waBad ? t('v2.describe.whatsappBad') : undefined}>
                    <div className="flex gap-2">
                      <span className="grid shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 px-3 font-display text-base font-bold text-fg">+91</span>
                      <Input id="d-wa" type="tel" inputMode="numeric" autoComplete="tel-national" value={whatsapp} placeholder={me?.phone ?? '98765 43210'}
                        aria-invalid={waBad || undefined} onChange={(e) => setWhatsapp(tenDigits(e.target.value))} />
                    </div>
                  </Field>
                  <Field label={t('v2.describe.instagram')} htmlFor="d-ig">
                    <Input id="d-ig" value={instagram} maxLength={40} placeholder="@" onChange={(e) => setInstagram(e.target.value)} />
                  </Field>
                </div>
                {tried && !ok && <p className="text-center text-sm font-medium text-danger" role="alert">{t('v2.describe.fixAbove')}</p>}
                <Button type="submit" size="xl" block>{t('v2.describe.next')}</Button>
              </form>
            </>
          ) : (
            <>
              <h1 className="mt-2 text-[30px] leading-tight tracking-[-0.03em] sm:text-[38px]">{t('v2.media.title')}</h1>
              <p className="mt-2 text-muted">{t('v2.media.sub')}</p>
              <div className="mt-6"><MediaStep media={media} onChange={changeMedia} /></div>
              {go.isError && <p className="mt-4 text-sm font-medium text-danger" role="alert">{errText(go.error)}</p>}
              <Button size="xl" block className="mt-6" disabled={!hasPhoto || go.isPending} onClick={() => go.mutate()}>
                {go.isPending ? <><Loader2 className="h-5 w-5 animate-spin" /> {t('v2.describe.building')}</> : <><PSparkle weight="fill" className="h-5 w-5" /> {t('v2.media.build')}</>}
              </Button>
              {!hasPhoto && <p className="mt-2 text-center text-sm text-muted">{t('v2.media.needPhoto')}</p>}
              <div className="mt-3 flex items-center justify-between gap-2">
                <Button variant="ghost" size="sm" onClick={() => setStep(1)}><PBack weight="bold" className="h-4 w-4" />{t('v2.media.back')}</Button>
                {!me && <p className="text-right text-sm text-muted">{t('v2.describe.noNumber')}</p>}
              </div>
            </>
          )}
        </div>
      </PageEnter>
    </FlowLayout>
  )
}
