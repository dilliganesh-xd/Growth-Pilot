import { Check, Loader2, Lock, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { useCheckout } from '@/lib/checkout'
import { loadImageUrl } from '@/lib/poster'
import { queryClient, useBackgrounds, useMe } from '@/lib/queries'
import type { BackgroundJob } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useErrorText } from './generator'
import { Button } from './ui/button'

/** Colours for the style chips (the picture itself comes from the image engine). */
const SWATCH: Record<string, [string, string]> = {
  festive_lights: ['#5A0F2E', '#F5B83D'], wedding_floral: ['#FFF1DC', '#E8792B'], soft_studio: ['#F3EEFF', '#7C5CFF'],
  pastel_flowers: ['#FFF0F4', '#E8457A'], temple_gold: ['#7A1020', '#E9B949'], kolam_pongal: ['#FFF7E0', '#D9480F'],
  summer_bright: ['#FFF6C7', '#0FA3A3'], monsoon_green: ['#E4F6EA', '#1C7550'],
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Colour layout (free, always) or an AI background. Each new AI background uses one image from the
 * monthly allowance (20 on Growth, 75 on Pro); ones already made this visit can be picked again for free.
 */
export function BackgroundPicker({ onChange }: { onChange: (img: HTMLImageElement | null) => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const { data: me } = useMe()
  const growth = me?.tier === 'growth' || me?.tier === 'pro'
  const { data } = useBackgrounds(growth)
  const [made, setMade] = useState<Record<string, HTMLImageElement>>({})
  const [current, setCurrent] = useState<string>('')
  const [busy, setBusy] = useState('')
  const credits = useCheckout(() => {
    toast.success(t('bg.creditsAdded'))
    queryClient.invalidateQueries({ queryKey: ['backgrounds'] })
  })
  const q = data?.quota

  function choose(key: string, img: HTMLImageElement | null) {
    setCurrent(key)
    onChange(img)
  }

  async function make(style: string) {
    if (made[style]) return choose(style, made[style])
    setBusy(style)
    try {
      let job = await api.post<BackgroundJob>('ai/backgrounds', { style })
      for (let i = 0; job.status === 'queued' && i < 40; i++) {
        await wait(1500)
        job = await api.get<BackgroundJob>(`ai/backgrounds/${job.id}`)
      }
      queryClient.setQueryData(['backgrounds'], (old: typeof data) => (old ? { ...old, quota: job.quota } : old))
      queryClient.invalidateQueries({ queryKey: ['home'] })
      if (job.status !== 'done') throw new Error('image')
      const img = await loadImageUrl(job.url)
      setMade((m) => ({ ...m, [style]: img }))
      choose(style, img)
    } catch (e) {
      toast.error(e instanceof ApiError ? errText(e) : t('bg.failed'))
      queryClient.invalidateQueries({ queryKey: ['backgrounds'] })
    } finally {
      setBusy('')
    }
  }

  const styles = data?.styles ?? Object.keys(SWATCH)
  const usedUp = !!q && q.left <= 0
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={current === ''} onClick={() => choose('', null)}
          className={cn('inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold', current === '' ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>
          {current === '' && <Check className="h-4 w-4" />} {t('posters.colourLayout')}
        </button>
        {styles.map((k) => {
          const [a, b] = SWATCH[k] ?? ['#ddd', '#999']
          const ready = !!made[k]
          const disabled = !growth || !!busy || (usedUp && !ready)
          return (
            <button key={k} type="button" aria-pressed={current === k} disabled={disabled} onClick={() => make(k)}
              className={cn('inline-flex h-10 items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-sm font-semibold disabled:opacity-50',
                current === k ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>
              <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }}>
                {busy === k ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : !growth ? <Lock className="h-3.5 w-3.5 text-white" /> : ready ? <Check className="h-4 w-4 text-white" /> : <Sparkles className="h-3.5 w-3.5 text-white" />}
              </span>
              {t(`bg.styles.${k}`)}
            </button>
          )
        })}
      </div>
      <div className="mt-2 text-xs text-muted">
        {!growth ? t('bg.growthOnly') : !q ? null : usedUp ? (
          <span className="flex flex-wrap items-center gap-2">
            {t('bg.usedUp')}
            <Button size="sm" variant="soft" loading={credits.busy} onClick={() => credits.buy('images_20', t('bg.creditsName'), t('bg.creditsNote'))}>{t('bg.buy20')}</Button>
          </span>
        ) : (
          <span className={cn(q.warn && 'font-semibold text-warning')}>
            {q.warn ? t('bg.fewLeft', { n: q.left }) : t('bg.left', { n: q.left })} {t('bg.eachUses')}
          </span>
        )}
      </div>
      {credits.sheet}
    </div>
  )
}
