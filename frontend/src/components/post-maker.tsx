import { Camera as PCamera } from '@phosphor-icons/react'
import { Check, Copy, Download, ImagePlus, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { useBusiness } from '@/lib/queries'
import { headlineFrom, loadImage, priceFrom, renderPost, type PostStyle } from '@/lib/post-image'
import { cn, copyText } from '@/lib/utils'
import { Button } from './ui/button'
import { Field, IconTile, Input } from './ui/primitives'
import { Sheet } from './ui/sheet'

const STYLES: PostStyle[] = ['clean', 'frame', 'offer']
const COLORS = ['#5B3FD6', '#E8457A', '#1F9D55', '#16163F', '#E07A1F']

/** What photo to take, written by the AI for each post. */
export function PhotoTip({ text, className }: { text: string; className?: string }) {
  const { t } = useT()
  return (
    <div className={cn('flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft/50 p-3', className)}>
      <IconTile icon={PCamera} tone="brand" size="sm" />
      <p className="text-[14px] leading-snug text-fg">
        <span className="font-bold">{t('post.photoTip')}: </span>{text}
      </p>
    </div>
  )
}

/**
 * Turns the owner's own photo plus the AI caption into a ready Instagram post:
 * pick a photo, choose a style, check the big text and price, then share or download.
 */
export function PostMaker({ open, onOpenChange, caption, photoTip, initialFile }: { open: boolean; onOpenChange: (o: boolean) => void; caption: string; photoTip?: string; initialFile?: File }) {
  const { t } = useT()
  const { data: biz } = useBusiness()
  const fileRef = useRef<HTMLInputElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [style, setStyle] = useState<PostStyle>('clean')
  const [color, setColor] = useState(COLORS[0])
  const [headline, setHeadline] = useState(() => headlineFrom(caption))
  const [price, setPrice] = useState(() => priceFrom(caption))
  const [name, setName] = useState('')
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState('')
  const [copied, setCopied] = useState(false)

  // From "one photo -> a week of marketing": start with the photo they already chose.
  useEffect(() => {
    if (open && initialFile && !img) loadImage(initialFile).then(setImg).catch(() => undefined)
  }, [open, initialFile, img])

  useEffect(() => {
    if (biz && !name) setName(biz.fields.shop_name || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biz])

  // Redraw whenever the photo or a choice changes.
  useEffect(() => {
    if (!img) return
    let alive = true
    renderPost(img, { style, color, headline, price, name }).then((b) => {
      if (!alive) return
      setBlob(b)
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old)
        return URL.createObjectURL(b)
      })
    })
    return () => {
      alive = false
    }
  }, [img, style, color, headline, price, name])

  async function pickPhoto(file?: File) {
    if (!file) return
    try {
      setImg(await loadImage(file))
    } catch {
      toast.error(t('post.badPhoto'))
    }
  }

  async function copyCaption() {
    if (await copyText(caption)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    }
  }

  async function share() {
    if (!blob) return
    const file = new File([blob], 'growth-pilot-post.jpg', { type: 'image/jpeg' })
    // Instagram usually ignores shared text, so the caption also goes to the clipboard.
    await copyText(caption)
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: caption })
        return
      } catch {
        return // the owner closed the share sheet
      }
    }
    download()
  }

  function download() {
    if (!blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'growth-pilot-post.jpg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    toast.success(t('post.saved'))
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('post.title')} description={t('post.sub')}>
      <div className="space-y-4">
        {photoTip && <PhotoTip text={photoTip} />}

        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        {preview ? (
          <button type="button" onClick={() => fileRef.current?.click()} className="group relative block w-full overflow-hidden rounded-2xl border border-line" aria-label={t('post.change')}>
            <img src={preview} alt={t('post.previewAlt')} className="aspect-square w-full object-cover" />
            <span className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">{t('post.change')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/30 text-primary transition-colors hover:bg-primary-soft/60"
          >
            <ImagePlus className="h-10 w-10" />
            <span className="font-bold">{t('post.choosePhoto')}</span>
            <span className="text-sm text-muted">{t('post.choosePhotoSub')}</span>
          </button>
        )}

        {img && (
          <>
            <div>
              <p className="mb-2 text-sm font-semibold text-fg">{t('post.style')}</p>
              <div className="grid grid-cols-3 gap-2">
                {STYLES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStyle(s)}
                    className={cn('h-11 rounded-full border-2 text-sm font-semibold transition-colors', style === s ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}
                  >
                    {t(`post.styles.${s}`)}
                  </button>
                ))}
              </div>
              {style !== 'clean' && (
                <div className="mt-3 flex gap-2" role="radiogroup" aria-label={t('post.color')}>
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={color === c}
                      aria-label={c}
                      onClick={() => setColor(c)}
                      className={cn('grid h-10 w-10 place-items-center rounded-full ring-offset-2 ring-offset-surface transition-shadow', color === c && 'ring-2 ring-primary')}
                      style={{ background: c }}
                    >
                      {color === c && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Field label={t('post.headline')} htmlFor="post-headline">
              <Input id="post-headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={60} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('post.price')} htmlFor="post-price">
                <Input id="post-price" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={16} placeholder="₹899" />
              </Field>
              <Field label={t('post.name')} htmlFor="post-name">
                <Input id="post-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
              </Field>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button size="lg" variant="success" onClick={share} disabled={!blob}><Share2 className="h-5 w-5" /> {t('post.share')}</Button>
              <Button size="lg" variant="secondary" onClick={download} disabled={!blob}><Download className="h-5 w-5" /> {t('post.download')}</Button>
            </div>
          </>
        )}

        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('post.caption')}</p>
          <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-fg">{caption}</p>
          <Button size="sm" variant="ghost" className="mt-1 -ml-2" onClick={copyCaption}>
            {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
            {copied ? t('common.copied') : t('post.copyCaption')}
          </Button>
          <p className="text-xs text-muted">{t('post.captionHint')}</p>
        </div>
      </div>
    </Sheet>
  )
}
