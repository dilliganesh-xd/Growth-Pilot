import { Palette as PPalette, Sparkle as PSparkle, Target as PTarget } from '@phosphor-icons/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, Check, ImagePlus, Loader2, Trash2, Wand2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useBrandAssets } from '@/lib/brand'
import { POSTER_STYLES, renderPoster, type PosterStyle } from '@/lib/poster'
import { clearProductPhoto, saveProductPhoto, useProductPhoto } from '@/lib/product-photo'
import { useBusiness, useDaily } from '@/lib/queries'
import { GOAL_ICONS, useProductChoices } from './daily'
import { useErrorText } from './generator'
import { Button } from './ui/button'
import { Card, Field, IconTile, Input, Skeleton } from './ui/primitives'
import { cn } from '@/lib/utils'


function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

/** A simple logo from the shop name: initials on a circle in the brand colours. */
async function makeLogo(shop: string, primary: string, secondary: string) {
  const size = 512
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const display = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'
  const words = shop.trim().split(/\s+/).filter(Boolean)
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'S').slice(0, 2)).toUpperCase()
  await document.fonts.load(`800 200px ${display}`, initials).catch(() => undefined)
  ctx.fillStyle = primary
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = secondary
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2 - 34, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${initials.length > 1 ? 190 : 230}px ${display}`
  ctx.fillText(initials, size / 2, size / 2 + 12, size - 140)
  return c.toDataURL('image/png')
}

interface KitForm { primary: string; secondary: string; tagline: string; theme: PosterStyle | ''; phone: string; email: string; instagram: string }

const phoneOk = (v: string) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''))
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

/** The 4 styles drawn with the owner's own colours, logo and contact: tap one. */
function StylePicker({ form, value, onChange }: { form: KitForm; value: string; onChange: (s: PosterStyle) => void }) {
  const { t } = useT()
  const { data: biz } = useBusiness()
  const { logo, art } = useBrandAssets()
  const { img: photo } = useProductPhoto()
  const products = useProductChoices()
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [drawing, setDrawing] = useState(false)
  const shop = biz?.fields.shop_name ?? ''
  useEffect(() => {
    let alive = true
    setDrawing(true)
    const timer = setTimeout(() => {
      Promise.all(POSTER_STYLES.map((style) => renderPoster({
        layout: 'new', theme: 'navy', style, colors: { primary: form.primary || '#5B3FD6', secondary: form.secondary || '#F5B83D' },
        contact: { phone: form.phone.replace(/\D/g, '').slice(-10), instagram: form.instagram.replace(/^@/, '') }, logo,
        headline: t('kit.sampleHeadline'), cta: form.tagline || t('me.brand.ctaSample'), product: products[0] ?? shop, offer: '', shop, photo, art,
      }))).then((blobs) => {
        if (!alive) return
        setDrawing(false)
        setUrls((old) => {
          Object.values(old).forEach((u) => URL.revokeObjectURL(u))
          return Object.fromEntries(POSTER_STYLES.map((s, i) => [s, URL.createObjectURL(blobs[i])]))
        })
      }).catch(() => undefined)
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [form.primary, form.secondary, form.tagline, form.phone, form.instagram, logo, shop, products, t, photo, art])
  return (
    <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t('kit.style')}>
      {POSTER_STYLES.map((s) => (
        <button key={s} type="button" role="radio" aria-checked={value === s} onClick={() => onChange(s)}
          className={cn('relative cursor-pointer overflow-hidden rounded-2xl border-2 bg-surface-2 text-left transition-shadow',
            value === s ? 'border-primary ring-4 ring-primary/20' : 'border-line hover:border-primary/40')}>
          {urls[s] ? <img src={urls[s]} alt={t(`kit.styles.${s}`)} className={cn('aspect-[4/5] w-full object-cover transition-opacity', drawing && 'opacity-60')} /> : <Skeleton className="aspect-[4/5] w-full rounded-none" />}
          {drawing && urls[s] && <span className="absolute inset-x-0 top-1/3 mx-auto flex w-max items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white"><Loader2 className="h-3.5 w-3.5 animate-spin" />{t('kit.photo.making')}</span>}
          <span className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-bold text-fg">
            {t(`kit.styles.${s}`)}
            {value === s && <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}
          </span>
        </button>
      ))}
    </div>
  )
}

/**
 * The brand kit: logo, two colours, a poster style, mobile, email and Instagram.
 * Every poster and video uses it. The same form sets it up before the first poster and edits it on Profile.
 */
export function BrandKitForm({ submitLabel, onSaved }: { submitLabel?: string; onSaved?: () => void }) {
  const { t } = useT()
  const qc = useQueryClient()
  const errText = useErrorText()
  const { data: biz } = useBusiness()
  const brand = biz?.brand
  const fileRef = useRef<HTMLInputElement>(null)
  const photoRef = useRef<HTMLInputElement>(null)
  const { src: productPhoto } = useProductPhoto()
  const [photoBusy, setPhotoBusy] = useState(false)
  const [edit, setEdit] = useState<KitForm | null>(null)
  const form: KitForm = edit ?? {
    primary: brand?.primary ?? '', secondary: brand?.secondary ?? '', tagline: brand?.tagline ?? '', theme: brand?.theme || 'elegant',
    phone: brand?.phone || brand?.account_phone || '', email: brand?.email ?? '', instagram: brand?.instagram ?? '',
  }
  const set = (patch: Partial<KitForm>) => setEdit({ ...form, ...patch })
  const refresh = () => qc.invalidateQueries({ queryKey: ['business'] })

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) throw new Error('bad')
      return api.post('business/logo', { data_url: await readAsDataUrl(file) })
    },
    onSuccess: refresh,
    onError: () => toast.error(t('me.brand.badLogo')),
  })
  const generate = useMutation({
    mutationFn: async () => api.post('business/logo', { data_url: await makeLogo(biz?.fields.shop_name || 'Shop', form.primary || '#5B3FD6', form.secondary || '#F5B83D') }),
    onSuccess: refresh,
    onError: (e) => toast.error(errText(e)),
  })
  const remove = useMutation({ mutationFn: () => api.del('business/logo'), onSuccess: refresh })
  const save = useMutation({
    mutationFn: () => api.patch('business', {
      brand_primary: form.primary, brand_secondary: form.secondary, brand_tagline: form.tagline, brand_theme: form.theme,
      contact_phone: form.phone, contact_email: form.email, instagram_handle: form.instagram,
    }),
    onSuccess: async () => {
      await refresh()
      setEdit(null)
      toast.success(t('common.saved'))
      onSaved?.()
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (!biz || !brand) return <Skeleton className="h-96" />
  const checks = [
    { key: 'logo', ok: !!brand.logo },
    { key: 'photo', ok: !!productPhoto },
    { key: 'style', ok: !!form.theme },
    { key: 'contact', ok: phoneOk(form.phone) && emailOk(form.email) },
  ]
  const missing = checks.filter((c) => !c.ok)

  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-2">
        {checks.map((c) => (
          <li key={c.key} className={cn('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold', c.ok ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted')}>
            {c.ok ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span className="h-2 w-2 rounded-full bg-line-strong" />}{t(`kit.checklist.${c.key}`)}
          </li>
        ))}
      </ol>

      <section>
        <p className="mb-2 text-sm font-semibold text-fg">{t('kit.logo')}</p>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-white">
            {brand.logo ? <img src={brand.logo} alt={t('kit.logo')} className="h-full w-full object-contain p-1.5" /> : <ImagePlus className="h-6 w-6 text-subtle" />}
          </span>
          <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => fileRef.current?.click()}>{brand.logo ? t('me.brand.change') : t('me.brand.upload')}</Button>
          {!brand.logo && <Button variant="soft" size="sm" loading={generate.isPending} onClick={() => generate.mutate()}><Wand2 className="h-4 w-4" /> {t('kit.makeLogo')}</Button>}
          {brand.logo && <Button variant="ghost" size="sm" onClick={() => remove.mutate()} aria-label={t('me.brand.remove')}><Trash2 className="h-4 w-4" /></Button>}
        </div>
        <p className="mt-1.5 text-xs text-muted">{t('me.brand.logoHint')}</p>
      </section>


      <section>
        <p className="text-sm font-semibold text-fg">{t('kit.photo.title')}</p>
        <p className="mb-2 text-[13px] text-muted">{t('kit.photo.sub')}</p>
        <input ref={photoRef} type="file" accept="image/*" className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            setPhotoBusy(true)
            const ok = await saveProductPhoto(f)
            setPhotoBusy(false)
            if (!ok) toast.error(t('post.badPhoto'))
          }} />
        {productPhoto ? (
          <div className="flex items-center gap-3 rounded-2xl border border-line p-2.5">
            <img src={productPhoto} alt={t('kit.photo.title')} className="h-20 w-16 shrink-0 rounded-xl object-cover" />
            <p className="min-w-0 flex-1 text-[13px] text-muted">{t('kit.photo.done')}</p>
            <Button variant="secondary" size="sm" loading={photoBusy} onClick={() => photoRef.current?.click()}>{t('kit.photo.change')}</Button>
            <Button variant="ghost" size="sm" onClick={() => clearProductPhoto()} aria-label={t('kit.photo.remove')}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ) : (
          <button type="button" onClick={() => photoRef.current?.click()} disabled={photoBusy}
            className="flex w-full cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/40 p-4 text-left transition-colors hover:bg-primary-soft">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-white">
              {photoBusy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
            </span>
            <span className="min-w-0">
              <span className="block font-bold text-fg">{t('kit.photo.add')}</span>
              <span className="mt-0.5 block text-[13px] text-muted">{t('kit.photo.tip')}</span>
            </span>
          </button>
        )}
      </section>

      <section>
        <p className="mb-2 text-sm font-semibold text-fg">{t('kit.style')}</p>
        <StylePicker form={form} value={form.theme} onChange={(s) => set({ theme: s })} />
      </section>

      <section className="space-y-4">
        <p className="text-sm font-semibold text-fg">{t('kit.contact')}</p>
        <Field label={t('kit.phone')} htmlFor="kit-phone" error={form.phone && !phoneOk(form.phone) ? t('kit.badPhone') : undefined}>
          <Input id="kit-phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} maxLength={16} placeholder={t('kit.phonePh')} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label={t('kit.email')} htmlFor="kit-email" error={form.email && !emailOk(form.email) ? t('kit.badEmail') : undefined}>
          <Input id="kit-email" type="email" inputMode="email" autoComplete="email" value={form.email} maxLength={120} placeholder={t('kit.emailPh')} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label={t('kit.instagram')} htmlFor="kit-ig">
          <Input id="kit-ig" value={form.instagram} maxLength={60} placeholder={t('kit.instagramPh')} onChange={(e) => set({ instagram: e.target.value })} />
        </Field>
        <Field label={t('me.brand.tagline')} htmlFor="kit-tagline">
          <Input id="kit-tagline" value={form.tagline} maxLength={60} placeholder={t('me.brand.taglinePh')} onChange={(e) => set({ tagline: e.target.value })} />
        </Field>
      </section>

      <div>
        <Button size="lg" block disabled={missing.length > 0} loading={save.isPending} onClick={() => save.mutate()}>
          {submitLabel ?? t('kit.save')}
        </Button>
        {missing.length > 0 && (
          <p className="mt-2 text-center text-sm text-muted">{t('kit.needed', { list: missing.map((m) => t(`kit.checklist.${m.key}`)).join(', ') })}</p>
        )}
      </div>
    </div>
  )
}

/** Before any poster or video: the brand kit must be complete. Shows the set-up first, then the maker. */
export function BrandKitGate({ children }: { children: ReactNode }) {
  const { t } = useT()
  const { data: biz, isLoading } = useBusiness()
  if (isLoading) return <Skeleton className="h-96" />
  if (!biz || biz.brand?.complete) return <>{children}</>
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-xl font-extrabold"><IconTile icon={PSparkle} tone="brand" size="md" />{t('kit.gateTitle')}</h2>
      <p className="mb-5 mt-2 text-[15px] text-muted">{t('kit.gateSub')}</p>
      <BrandKitForm submitLabel={t('kit.saveGo')} />
    </Card>
  )
}

/** Profile: the brand kit, always editable. */
export function BrandCard() {
  const { t } = useT()
  return (
    <Card id="brand" className="scroll-mt-24 p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold"><IconTile icon={PPalette} tone="leaf" size="sm" />{t('me.brand.title')}</h2>
      <p className="mb-5 mt-1 text-sm text-muted">{t('me.brand.sub')}</p>
      <BrandKitForm />
    </Card>
  )
}

/** Goals (central business profile): the plan goal set in the assessment, and a way to change it. */
export function GoalCard() {
  const { t, pick } = useT()
  const { data } = useDaily()
  const goal = data?.goal
  if (!goal) return null
  const Icon = GOAL_ICONS[goal.icon] ?? PTarget
  return (
    <Card className="flex items-center gap-4 p-5">
      <IconTile icon={Icon} tone="brand" size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('me.goals')}</p>
        <p className="font-bold text-fg">{pick(goal.title)}</p>
        <p className="text-sm text-muted">{t('daily.goal', { target: goal.target, unit: pick(goal.unit) })}</p>
      </div>
      <Link to="/goal" className="shrink-0 cursor-pointer text-sm font-bold text-primary hover:underline">{t('daily.changeGoal')}</Link>
    </Card>
  )
}
