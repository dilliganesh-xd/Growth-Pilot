import { Share2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useT } from '@/i18n'
import { track } from '@/lib/queries'
import type { Score } from '@/lib/types'
import { shareOnWhatsApp } from '@/lib/utils'
import { LogoMark } from './brand'
import { Button } from './ui/button'

/** Renders a branded score card off-screen and shares it as an image (falls back to a WhatsApp text). */
export function ShareScoreButton({ score, name, variant = 'secondary' }: { score: Score; name: string; variant?: 'secondary' | 'whatsapp' | 'outline' }) {
  const { t } = useT()
  const ref = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  const url = window.location.origin
  const text = `${t('share.text', { score: score.overall })} ${url}`

  async function share() {
    setBusy(true)
    track('share_score', { score: score.overall })
    try {
      const { toBlob } = await import('html-to-image')
      const blob = ref.current ? await toBlob(ref.current, { pixelRatio: 2, cacheBust: true }) : null
      const file = blob ? new File([blob], 'growth-pilot-score.png', { type: 'image/png' }) : null
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text })
        return
      }
      shareOnWhatsApp(text)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') shareOnWhatsApp(text)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant={variant} onClick={share} loading={busy}>
        <Share2 className="h-4 w-4" />
        {t('results.shareScore')}
      </Button>
      <div className="pointer-events-none fixed -left-[9999px] top-0" aria-hidden>
        <div ref={ref} className="w-[360px] overflow-hidden rounded-[28px] bg-surface font-sans" style={{ background: 'linear-gradient(160deg,#E4E4F6 0%,#FBF7FD 45%,#FFE9DC 100%)' }}>
          <div className="p-7">
            <div className="flex items-center gap-2">
              <LogoMark className="h-7 w-7" />
              <span className="font-display text-lg font-bold tracking-[-0.05em] text-fg">Growth<span className="logo-word ml-[0.16em]">Pilot</span></span>
            </div>
            <p className="mt-6 text-sm font-semibold text-muted">{name}</p>
            <p className="text-xl font-extrabold text-fg">{t('share.cardTitle')}</p>
            <div className="mt-4 flex items-end gap-2">
              <span className="font-display text-7xl font-semibold leading-none tracking-[-0.05em] text-primary">{score.overall}</span>
              <span className="mb-2 text-lg font-bold text-muted">/100</span>
            </div>
            <span className="mt-3 inline-flex rounded-full bg-success-soft px-3 py-1 text-sm font-bold text-success">{t(`scoreLabel.${score.label}`)}</span>
            <div className="mt-6 rounded-2xl bg-primary px-4 py-3 text-center text-sm font-bold text-white">{t('share.cardCta')}</div>
          </div>
        </div>
      </div>
    </>
  )
}
