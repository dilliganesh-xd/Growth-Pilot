import { useMutation } from '@tanstack/react-query'
import { Bookmark, Check, ImagePlus, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Images as PImages } from '@phosphor-icons/react'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient } from '@/lib/queries'
import type { GenItem, Quota } from '@/lib/types'
import { DraftCard, useErrorText, useWriteLang, WriteIn } from './generator'
import { Button } from './ui/button'
import { Card, Field, IconTile, Input, Skeleton } from './ui/primitives'

/** Shrinks a phone photo (often 4-8 MB) to at most 1280 px JPEG, so it uploads fast on mobile data. */
function toSmallDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(img.naturalWidth * scale)
      c.height = Math.round(img.naturalHeight * scale)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

/** One product photo -> Instagram caption, WhatsApp reply, weekend offer and Reel idea, plus a ready post. */
export function PhotoWeek() {
  const { t } = useT()
  const errText = useErrorText()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [note, setNote] = useState('')
  const [writeLang, setWriteLang] = useWriteLang()
  const [items, setItems] = useState<GenItem[]>([])
  const [saved, setSaved] = useState(false)

  const make = useMutation({
    mutationFn: async () => {
      const image = await toSmallDataUrl(file!)
      return api.post<{ items: GenItem[]; quota: Quota }>('ai/photo', { image, note, language: writeLang })
    },
    onSuccess: (r) => {
      setItems(r.items)
      setSaved(false)
      queryClient.invalidateQueries({ queryKey: ['quota'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  const save = useMutation({
    mutationFn: () => api.post('content', { kind: 'caption', items, source: 'studio:photo' }),
    onSuccess: () => {
      setSaved(true)
      toast.success(t('studio.savedPlan'))
      queryClient.invalidateQueries({ queryKey: ['content'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  function pick(f?: File) {
    if (!f) return
    setFile(f)
    setItems([])
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old)
      return URL.createObjectURL(f)
    })
  }

  return (
    <Card className="relative overflow-hidden border-primary/25 p-5 sm:p-6">
      <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
      <div className="relative flex items-start gap-3">
        <IconTile icon={PImages} tone="brand" size="lg" />
        <div>
          <h2 className="text-lg font-bold">{t('photoWeek.title')}</h2>
          <p className="text-sm text-muted">{t('photoWeek.sub')}</p>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <div className="relative mt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/30 text-primary hover:bg-primary-soft/60"
          aria-label={file ? t('post.change') : t('post.choosePhoto')}
        >
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-8 w-8" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-fg">{file ? t('photoWeek.ready') : t('post.choosePhoto')}</p>
          <p className="text-sm text-muted">{t('photoWeek.tip')}</p>
        </div>
      </div>

      {file && (
        <div className="relative mt-4 space-y-3">
          <Field label={t('photoWeek.note')} htmlFor="photo-note">
            <Input id="photo-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('photoWeek.notePh')} maxLength={120} />
          </Field>
          <WriteIn value={writeLang} onChange={setWriteLang} />
          <Button variant="success" loading={make.isPending} onClick={() => make.mutate()}>
            <Sparkles className="h-4 w-4" /> {items.length ? t('learn.createAgain') : t('photoWeek.cta')}
          </Button>
        </div>
      )}

      {make.isPending && !items.length && <div className="relative mt-4 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}
      {items.length > 0 && file && (
        <div className="relative mt-4 space-y-3" aria-live="polite">
          {items.map((it, i) => <DraftCard key={`${i}-${it.label}`} item={it} image={i === 0 ? file : undefined} />)}
          <Button block variant={saved ? 'soft' : 'outline'} loading={save.isPending} disabled={saved} onClick={() => save.mutate()}>
            {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            {saved ? t('studio.savedPlan') : t('studio.savePlan')}
          </Button>
        </div>
      )}
    </Card>
  )
}
