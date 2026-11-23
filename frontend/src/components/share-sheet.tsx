import {
  DotsThreeOutline as PMore, DownloadSimple as PDownload, FacebookLogo as PFacebook, InstagramLogo as PInstagram, WhatsappLogo as PWhatsapp,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { downloadFile } from '@/lib/poster'
import { cn, copyText } from '@/lib/utils'

export interface ShareFile { blob: Blob; name: string }
type Target = 'instagram' | 'whatsapp' | 'facebook' | 'more'

const TARGETS: { key: Target; icon: typeof PInstagram; bg: string }[] = [
  { key: 'instagram', icon: PInstagram, bg: 'linear-gradient(135deg,#F58529 0%,#DD2A7B 45%,#8134AF 75%,#515BD4 100%)' },
  { key: 'whatsapp', icon: PWhatsapp, bg: '#25D366' },
  { key: 'facebook', icon: PFacebook, bg: '#1877F2' },
  { key: 'more', icon: PMore, bg: 'var(--fg)' },
]

/** Web pages cannot post into an app directly; the phone's share menu can, with the file attached. */
function canShareFile(f: File) {
  try {
    return !!navigator.canShare?.({ files: [f] })
  } catch {
    return false
  }
}

/**
 * One tap to post a poster or video: the caption is copied first (Instagram and Facebook do not take text
 * from other apps), then the phone's share menu opens with the file, where the owner picks Instagram
 * (Feed or Story), WhatsApp (chat or Status), Facebook or any app. On a computer the file downloads and
 * the site opens instead.
 */
export function ShareSheet({ file, caption, onShared, className, note = true }: { file: ShareFile | null; caption: string; onShared?: () => void; className?: string; note?: boolean }) {
  const { t } = useT()
  const [busy, setBusy] = useState<Target | null>(null)

  async function share(target: Target) {
    if (!file) return
    setBusy(target)
    try {
      if (caption) await copyText(caption)
      const f = new File([file.blob], file.name, { type: file.blob.type || 'image/png' })
      if (canShareFile(f)) {
        try {
          // WhatsApp and "more" take the caption with the file; Instagram and Facebook get it from the clipboard.
          await navigator.share(target === 'whatsapp' || target === 'more' ? { files: [f], text: caption } : { files: [f] })
        } catch {
          return // closed the share menu
        }
        toast.success(t(`shareSheet.done.${target}`))
      } else {
        downloadFile(f, f.name)
        const web = { instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', whatsapp: `https://wa.me/?text=${encodeURIComponent(caption)}`, more: '' }[target]
        if (web) window.open(web, '_blank', 'noopener')
        toast.success(t('shareSheet.desktop'))
      }
      onShared?.()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={cn('@container space-y-3', className)}>
      <p className="text-[13px] font-bold uppercase tracking-[0.1em] text-subtle">{t('shareSheet.title')}</p>
      <div className="grid grid-cols-2 gap-2 @[300px]:grid-cols-4">
        {TARGETS.map(({ key, icon: Icon, bg }) => (
          <button key={key} type="button" disabled={!file || busy !== null} onClick={() => share(key)}
            className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-1 py-2.5 transition-colors duration-200 hover:border-line-strong hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary">
            <span className={cn('grid h-11 w-11 place-items-center rounded-2xl text-white shadow-soft', key === 'more' && 'text-bg')} style={{ background: bg }}>
              <Icon weight="fill" className={cn('h-6 w-6', busy === key && 'animate-pulse')} />
            </span>
            <span className="max-w-full truncate text-[12px] font-semibold text-fg">{t(`shareSheet.to.${key}`)}</span>
          </button>
        ))}
      </div>
      <button type="button" disabled={!file} onClick={() => file && downloadFile(file.blob, file.name)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-line text-sm font-semibold text-fg transition-colors hover:bg-surface-2 disabled:opacity-50">
        <PDownload weight="bold" className="h-4 w-4" />{t('shareSheet.save')}
      </button>
      {note && <p className="text-[12.5px] leading-relaxed text-muted">{t('shareSheet.note')}</p>}
    </div>
  )
}
