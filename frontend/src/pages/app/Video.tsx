import { Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ShareSheet } from '@/components/share-sheet'
import { PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useBrandAssets } from '@/lib/brand'
import { queryClient, useBusiness } from '@/lib/queries'
import { canMakeReel, renderReel, reelFormat } from '@/lib/reel'
import { imageToBlob, refreshStudio, startVideo, urlToBlob, useStudio, waitForJobs } from '@/lib/studio'
import type { PosterWords, Quota } from '@/lib/types'
import { copyText } from '@/lib/utils'
import { Details, PhotoPicker, type OfferKey } from './Day'

/** Creative Studio: reels & short videos. Photos in, a 9:16 video out, made on the phone in the brand's colours. */
export default function Video() {
  const { t, lang } = useT()
  const errText = useErrorText()
  const { data: biz } = useBusiness()
  const { palette, logo } = useBrandAssets()
  const [photos, setPhotos] = useState<HTMLImageElement[]>([])
  // From the marketing calendar: the item's product and words, so the reel can be made without asking the AI.
  const [params] = useSearchParams()
  const preset: PosterWords | null = params.get('headline') ? { headline: params.get('headline')!, cta: params.get('cta') ?? '', caption: params.get('caption') ?? '' } : null
  const [product, setProduct] = useState(params.get('product') ?? '')
  const [offerKey, setOfferKey] = useState<OfferKey>('none')
  const [ownOffer, setOwnOffer] = useState('')
  const [words, setWords] = useState<PosterWords[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null)
  const [pct, setPct] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const offer = offerKey === 'own' ? ownOffer.trim() : offerKey === 'none' ? '' : t(`daily.do.offers.${offerKey}`)
  // AI Studio on: the AI makes the video on the server from the owner's photos (no words in it; the caption has them).
  const { data: studio } = useStudio()
  // When the plan's AI videos are used up, the phone makes the reel as before (free).
  const aiVideo = !!studio?.video && studio.videos.left > 0
  const ok = aiVideo || canMakeReel()

  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url)
  }, [clip])

  async function makeAi() {
    setPct(0.02)
    try {
      const blobs = await Promise.all(photos.slice(0, 3).map((p) => imageToBlob(p)))
      const [job] = await waitForJobs([await startVideo({ product: product.trim(), language: lang }, blobs)], (s) => setPct(Math.max(0.05, s)))
      if (job.status !== 'done') throw new Error(job.error)
      const blob = await urlToBlob(job.url)
      setClip({ blob, url: URL.createObjectURL(blob) })
      queryClient.invalidateQueries({ queryKey: ['quota'] })
    } catch (e) {
      toast.error(e instanceof Error && e.message ? (errText(e) || e.message) : t('aiStudio.videoFailed'))
    } finally {
      setPct(null)
      refreshStudio()
    }
  }

  async function record(w: PosterWords) {
    if (aiVideo) return makeAi()
    setPct(0)
    try {
      const blob = await renderReel({
        photos, headline: w.headline, cta: w.cta, product: product.trim(), offer, shop: biz?.fields.shop_name ?? '', theme: 'navy', palette, logo,
      }, setPct)
      setClip({ blob, url: URL.createObjectURL(blob) })
    } catch {
      toast.error(t('common.errorBody'))
    } finally {
      setPct(null)
    }
  }

  const write = useMutation({
    mutationFn: () => api.post<{ posters: PosterWords[]; quota: Quota }>('ai/posters', { product: product.trim(), offer, language: lang }),
    onSuccess: (r) => {
      setWords(r.posters)
      setIdx(0)
      queryClient.invalidateQueries({ queryKey: ['quota'] })
      record(r.posters[0])
    },
    onError: (e) => toast.error(errText(e)),
  })



  const recording = pct !== null
  const w = words?.[idx]

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title={t('studios.creative.items.videos.t')} sub={t('studios.video.sub')} />
      {aiVideo && <p className="flex items-center gap-2 rounded-2xl bg-primary-soft p-3 text-sm text-fg"><PSparkle weight="fill" className="h-4 w-4 shrink-0 text-primary" /><span>{t('aiStudio.videoNote', { n: studio?.video_units ?? 0 })} {t('aiStudio.videosLeft', studio!.videos)}</span></p>}
      {studio?.video && !aiVideo && <p className="rounded-2xl bg-surface-2 p-3 text-sm text-fg">{t('aiStudio.videosUsed', { limit: studio.videos.limit })}</p>}
      {!ok && <p className="rounded-2xl bg-warning-soft p-3 text-sm font-medium text-warning">{t('studios.video.noRecorder')}</p>}

      {!words ? (
        <Card className="space-y-5 p-5">
          <h2 className="flex items-center gap-3 text-lg font-bold"><IconTile icon={PSparkle} tone="brand" size="sm" />{t('daily.do.title', { what: t('daily.makes.video') })}</h2>
          <div>
            <p className="text-sm font-semibold text-fg">{t('daily.do.photos')}</p>
            <p className="mb-2 text-sm text-muted">{t('daily.do.photosVideo')}</p>
            <PhotoPicker photos={photos} max={4} onChange={setPhotos} />
          </div>
          <Details product={product} setProduct={setProduct} offerKey={offerKey} setOfferKey={setOfferKey} ownOffer={ownOffer} setOwnOffer={setOwnOffer} />
          <Button size="xl" block disabled={!ok || !photos.length || !product.trim() || (offerKey === 'own' && !ownOffer.trim())} loading={write.isPending}
            onClick={() => {
              if (preset) {
                setWords([preset])
                setIdx(0)
                record(preset)
              } else write.mutate()
            }}>
            {write.isPending ? t('daily.do.writing') : <><PSparkle weight="fill" className="h-5 w-5" /> {t('daily.do.make', { what: t('daily.makes.video') })}</>}
          </Button>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden p-3">
            {recording || !clip ? (
              <div className="mx-auto grid aspect-[9/16] max-h-[62vh] place-items-center rounded-2xl bg-surface-2">
                <div className="text-center">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                  <p className="mt-3 text-sm font-semibold text-fg">{aiVideo ? t('aiStudio.makingVideo') : t('daily.do.recording', { p: Math.round((pct ?? 0) * 100) })}</p>
                </div>
              </div>
            ) : (
              <video key={clip.url} src={clip.url} autoPlay loop muted playsInline controls className="mx-auto aspect-[9/16] max-h-[62vh] rounded-2xl bg-black" />
            )}
          </Card>
          {w && <p className="whitespace-pre-line rounded-2xl bg-surface-2 p-3 text-sm text-fg">{w.caption}</p>}
          <ShareSheet file={clip && !recording ? { blob: clip.blob, name: `video.${reelFormat().ext}` } : null} caption={w?.caption ?? ''} />
          <div>
            <Button size="lg" variant="secondary" block disabled={!w} onClick={async () => {
              if (w && await copyText(w.caption)) {
                setCopied(true)
                setTimeout(() => setCopied(false), 1600)
              }
            }}>{copied ? <Check className="h-5 w-5 text-success" /> : <Copy className="h-5 w-5" />} {copied ? t('common.copied') : t('daily.run.copyCaption')}</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={recording} onClick={() => {
              const next = (idx + 1) % words.length
              setIdx(next)
              record(words[next])
            }}><RefreshCw className="h-4 w-4" /> {t('daily.do.again')}</Button>
            <Button size="sm" variant="ghost" disabled={recording} onClick={() => { setWords(null); setClip(null) }}>{t('daily.do.edit')}</Button>
          </div>
        </>
      )}
    </div>
  )
}
