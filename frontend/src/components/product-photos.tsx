import { ImageSquare as PImage, Plus as PPlus, X as PX } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useErrorText } from './generator'
import { useT } from '@/i18n'
import { api, upload } from '@/lib/api'
import { shrinkImage } from '@/lib/guest-media'
import { loadImageUrl } from '@/lib/poster'
import { queryClient, usePhotos } from '@/lib/queries'
import type { ProductPhotoData } from '@/lib/types'
import { cn } from '@/lib/utils'

/** Phone photos are big: send a 1600 px JPEG (good for ads, quick on mobile data). */
const shrink = (file: File) => shrinkImage(file, 1600)

/** The owner's product photos as images ready for the poster and reel makers. */
export function usePhotoImages(photos: ProductPhotoData[] | undefined) {
  const [imgs, setImgs] = useState<HTMLImageElement[]>([])
  const key = (photos ?? []).map((p) => p.url).join('|')
  useEffect(() => {
    let alive = true
    Promise.all((photos ?? []).map((p) => loadImageUrl(p.url).catch(() => null)))
      .then((list) => alive && setImgs(list.filter((x): x is HTMLImageElement => !!x)))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return imgs
}

/** Product photos kept on the server: used in posters, reels and ads sent to Facebook. */
export function ProductPhotos({ className, compact }: { className?: string; compact?: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const { data } = usePhotos()
  const input = useRef<HTMLInputElement>(null)
  const photos = data?.photos ?? []

  const add = useMutation({
    mutationFn: async (files: File[]) => {
      for (const f of files.slice(0, 12 - photos.length)) {
        if (!f.type.startsWith('image/')) continue
        const form = new FormData()
        form.append('image', await shrink(f), f.name.replace(/\.\w+$/, '') + '.jpg')
        await upload('photos', form)
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['photos'] }),
    onError: (e) => toast.error(errText(e)),
  })
  const del = useMutation({
    mutationFn: (id: number) => api.del(`photos/${id}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['photos'] }),
  })

  return (
    <div className={className}>
      <input ref={input} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) add.mutate(files) }} />
      <div className={cn('grid gap-2', compact ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-4')}>
        {photos.map((p) => (
          <div key={p.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-surface-2">
            <img src={p.url} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => del.mutate(p.id)} aria-label={t('photos.remove')}
              className="absolute right-1 top-1 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80">
              <PX weight="bold" className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {photos.length < 12 && (
          <button type="button" onClick={() => input.current?.click()} disabled={add.isPending}
            className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-primary/40 bg-primary-soft/40 text-primary transition-colors hover:bg-primary-soft disabled:cursor-wait">
            {add.isPending ? <Loader2 className="h-6 w-6 animate-spin" /> : (
              <span className="flex flex-col items-center gap-1 text-xs font-semibold">
                {photos.length ? <PPlus weight="bold" className="h-6 w-6" /> : <PImage weight="duotone" className="h-7 w-7" />}{t('photos.add')}
              </span>
            )}
          </button>
        )}
      </div>
      {!compact && <p className="mt-2 text-xs text-muted">{t('photos.hint')}</p>}
    </div>
  )
}
