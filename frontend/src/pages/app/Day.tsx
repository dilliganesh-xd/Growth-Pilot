import { Confetti as PConfetti, Lock as PLock, Play as PPlay, Question as PQuestion, Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Copy, ImagePlus, Loader2, RefreshCw, Share2, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  BottomBar, CHANNEL_COLOR, CHANNEL_ICONS, DayRail, MAKE_ICONS, ModuleChip, STEP_ICONS, StreakChip, useProductChoices, useTaskLabel, useTaskShort, type RailItem,
} from '@/components/daily'
import { ShareSheet } from '@/components/share-sheet'
import { PostedPrompt } from '@/components/journey'
import { RoutineStrip } from '@/components/week-plan'
import { useProductPhoto } from '@/lib/product-photo'
import { useErrorText } from '@/components/generator'
import { ErrorState } from '@/components/layout'
import { LessonVideo } from '@/components/lesson-media'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Field, IconTile, Input, Skeleton, Textarea } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { loadMade, madeKey, saveMade, type MadeFile } from '@/lib/made-store'
import { POSTER_STYLES, renderPoster, type PosterStyle } from '@/lib/poster'
import { useBrandAssets } from '@/lib/brand'
import { loadImage } from '@/lib/post-image'
import { queryClient, useDailyDay } from '@/lib/queries'
import { canMakeReel, renderReel, reelFormat } from '@/lib/reel'
import type { DailyDayData, DailyTask, DailyWords, Quota } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'

const OFFERS = ['none', 'off10', 'delivery', 'own'] as const
export type OfferKey = (typeof OFFERS)[number]
type View = { kind: 'learn' } | { kind: 'task'; n: number; step: 'do' | 'run' } | { kind: 'summary' }

/** Every answer from the day's API updates this screen, the Today screen and the plan. */
function applyDay(n: number, d: DailyDayData) {
  queryClient.setQueryData(['daily', n], d)
  queryClient.invalidateQueries({ queryKey: ['daily'], exact: true })
}

const taskUrl = (day: number, n: number, what: string) => `daily/${day}/tasks/${n}/${what}`

// --- Learn (once a day) -------------------------------------------------------------------

function VideoBox({ url, title }: { url: string; title: string }) {
  const { t } = useT()
  if (url) return <LessonVideo url={url} title={title} />
  return (
    <div className="relative grid aspect-video place-items-center overflow-hidden rounded-card text-white shadow-card"
      style={{ background: 'linear-gradient(135deg, var(--primary), color-mix(in oklab, var(--primary) 50%, #E8457A))' }}>
      <div className="text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/20 ring-8 ring-white/10">
          <PPlay weight="fill" className="h-7 w-7 translate-x-0.5" />
        </span>
        <p className="mt-3 font-bold">{t('daily.learn.videoSoon')}</p>
        <p className="text-sm text-white/80">{t('daily.learn.videoSoonSub')}</p>
      </div>
    </div>
  )
}

function Faqs({ data }: { data: DailyDayData }) {
  const { t, tl } = useT()
  const keys = [...new Set(data.task_list.flatMap((x) => [x.make, x.channel]))]
  const items = keys.flatMap((k) => {
    const v = tl<{ q: string; a: string }[]>(`daily.faqs.${k}`)
    return Array.isArray(v) ? v : []
  })
  if (!items.length) return null
  const seen = new Set<string>()
  return (
    <Card className="p-5">
      <h2 className="font-bold">{t('daily.learn.faq')}</h2>
      <div className="mt-2 divide-y divide-line">
        {items.filter((f) => !seen.has(f.q) && seen.add(f.q)).map((f) => (
          <details key={f.q} className="group py-1">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-[15.5px] font-semibold text-fg [&::-webkit-details-marker]:hidden">
              {f.q}<ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <p className="pb-3 text-[15px] text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </Card>
  )
}

/** One quick question about the lesson. Right or wrong, the answer shows straight away: it teaches. */
function CheckCard({ data, answer, onAnswer }: { data: DailyDayData; answer: number | null; onAnswer: (i: number) => void }) {
  const { t, pick, pickList } = useT()
  const check = data.check!
  const shown = answer ?? (data.learned ? check.answer : null)
  const right = shown !== null && shown === check.answer
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary"><PQuestion weight="fill" className="h-4 w-4" />{t('daily.learn.check')}</p>
      <p className="mt-2 text-[17px] font-bold leading-snug text-fg">{pick(check.question)}</p>
      <div className="mt-3 space-y-2" role="radiogroup" aria-label={pick(check.question)}>
        {pickList(check.options).map((o, i) => {
          const isAnswer = shown !== null && i === check.answer
          const isWrongPick = shown !== null && i === shown && !right
          return (
            <button key={o} type="button" role="radio" aria-checked={shown === i} disabled={shown !== null} onClick={() => onAnswer(i)}
              className={cn('flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left text-[15.5px] font-semibold transition-colors disabled:cursor-default',
                isAnswer ? 'border-success bg-success-soft text-fg' : isWrongPick ? 'border-danger/60 bg-danger-soft text-fg' : 'border-line bg-surface text-fg hover:border-primary/40')}>
              <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold',
                isAnswer ? 'border-success bg-success text-white' : isWrongPick ? 'border-danger bg-danger text-white' : 'border-line-strong text-muted')}>
                {isAnswer ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : isWrongPick ? <X className="h-3.5 w-3.5" strokeWidth={3} /> : String.fromCharCode(65 + i)}
              </span>
              <span>{o}</span>
            </button>
          )
        })}
      </div>
      {answer !== null && (
        <p className={cn('mt-3 text-sm font-semibold', right ? 'text-success' : 'text-fg')} role="status">
          {right ? t('daily.learn.right') : t('daily.learn.wrong')}
        </p>
      )}
    </Card>
  )
}

function LearnView({ data, onNext }: { data: DailyDayData; onNext: () => void }) {
  const { t, pick, pickList } = useT()
  const errText = useErrorText()
  const [answer, setAnswer] = useState<number | null>(null)
  const needsAnswer = !!data.check && !data.learned && answer === null
  const learned = useMutation({
    mutationFn: () => api.post<DailyDayData>(`daily/${data.day}/learned`, answer === null ? {} : { answer }),
    onSuccess: (d) => {
      applyDay(data.day, d)
      onNext()
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-muted"><Clock className="h-4 w-4" />{t('daily.learn.minutes', { n: data.learn_minutes })}</p>
      <VideoBox url={pick(data.video_url)} title={pick(data.title)} />
      <Card className="p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">{t('daily.learn.idea')}</p>
        <p className="mt-2 text-[17px] leading-relaxed text-fg">{pick(data.idea)}</p>
      </Card>
      <Card className="p-5">
        <h2 className="font-bold">{t('daily.learn.points')}</h2>
        <ol className="mt-3 space-y-3">
          {pickList(data.points).map((p, i) => (
            <li key={p} className="flex items-start gap-3 text-[16px] text-fg">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary">{i + 1}</span>
              <span className="pt-0.5">{p}</span>
            </li>
          ))}
        </ol>
      </Card>
      {data.check && <CheckCard data={data} answer={answer} onAnswer={setAnswer} />}
      <Faqs data={data} />
      <BottomBar>
        <Button size="xl" block loading={learned.isPending} disabled={needsAnswer} onClick={() => (data.learned ? onNext() : learned.mutate())}>
          {data.learned ? t('daily.continueTask', { n: Math.max(1, data.task_list.findIndex((x) => x.stage !== 'done') + 1) }) : t('daily.learn.cta')} <ArrowRight className="h-5 w-5" />
        </Button>
        {needsAnswer && <p className="mt-1.5 text-center text-xs text-muted">{t('daily.learn.answerFirst')}</p>}
      </BottomBar>
    </div>
  )
}

// --- A task: its name and Do -> Run ------------------------------------------------------------

/** Which task this is, on days with more than one. The bar above says Do or Run. */
function TaskHeader({ data, task }: { data: DailyDayData; task: DailyTask }) {
  const { t } = useT()
  const label = useTaskLabel()
  const Icon = CHANNEL_ICONS[task.channel]
  return (
    <div className="flex items-center gap-3">
      <IconTile icon={Icon} color={CHANNEL_COLOR[task.channel]} size="md" />
      <div className="min-w-0 flex-1">
        {data.tasks_total > 1 && <p className="text-xs font-bold uppercase tracking-wide text-primary">{t('daily.taskOf', { n: data.task_list.indexOf(task) + 1, total: data.tasks_total })}</p>}
        <p className="text-[17px] font-bold leading-tight text-fg">{label(task)}</p>
      </div>
      <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-surface-2 px-2.5 text-xs font-bold text-muted"><Clock className="h-3.5 w-3.5" />{t('daily.min', { n: task.minutes })}</span>
    </div>
  )
}

/** Days with several tasks: pick the task; Do and Run in the bar apply to it. */
function TaskSwitch({ data, current, onPick }: { data: DailyDayData; current?: number; onPick: (n: number) => void }) {
  const { t } = useT()
  const short = useTaskShort()
  const cols = data.task_list.length > 2 ? 2 : data.task_list.length
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="tablist" aria-label={t('daily.tasksTitle')}>
      {data.task_list.map((x, i) => {
        const on = x.n === current
        const Icon = MAKE_ICONS[x.make]
        return (
          <button key={x.n} type="button" role="tab" aria-selected={on} disabled={!data.learned} onClick={() => onPick(x.n)}
            className={cn('inline-flex h-10 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
              on ? 'border-primary bg-primary-soft text-primary' : x.stage === 'done' ? 'border-success/30 bg-success-soft text-success' : 'border-line bg-surface text-muted hover:border-primary/40')}>
            {x.stage === 'done' ? <Check className="h-4 w-4 shrink-0" strokeWidth={3} /> : <Icon weight="fill" className="h-4 w-4 shrink-0" />}
            <span className="truncate">{i + 1} · {short(x)}</span>
          </button>
        )
      })}
    </div>
  )
}

export function PhotoPicker({ photos, max, onChange }: { photos: HTMLImageElement[]; max: number; onChange: (p: HTMLImageElement[]) => void }) {
  const { t } = useT()
  const ref = useRef<HTMLInputElement>(null)
  async function add(files: FileList | null) {
    const list = Array.from(files ?? []).slice(0, max - photos.length)
    try {
      const imgs = await Promise.all(list.map(loadImage))
      onChange([...photos, ...imgs].slice(0, max))
    } catch {
      toast.error(t('post.badPhoto'))
    }
  }
  return (
    <div className="grid grid-cols-4 gap-2">
      <input ref={ref} type="file" accept="image/*" multiple={max > 1} className="hidden" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      {photos.map((p, i) => (
        <div key={p.src} className="relative aspect-square overflow-hidden rounded-2xl border border-line">
          <img src={p.src} alt="" className="h-full w-full object-cover" />
          <button type="button" onClick={() => onChange(photos.filter((_, j) => j !== i))} aria-label={t('daily.do.removePhoto')}
            className="absolute right-1 top-1 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-black/60 text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
      {photos.length < max && (
        <button type="button" onClick={() => ref.current?.click()}
          className={cn('flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/30 text-primary transition-colors hover:bg-primary-soft/60',
            photos.length === 0 && 'col-span-2 aspect-auto')}>
          <ImagePlus className="h-6 w-6" />
          <span className="text-xs font-bold">{t('daily.do.addPhoto')}</span>
        </button>
      )}
    </div>
  )
}

/** Product and offer: the same two questions for every task. */
export function Details({ product, setProduct, offerKey, setOfferKey, ownOffer, setOwnOffer }: {
  product: string; setProduct: (v: string) => void; offerKey: OfferKey; setOfferKey: (k: OfferKey) => void; ownOffer: string; setOwnOffer: (v: string) => void
}) {
  const { t } = useT()
  const products = useProductChoices()
  useEffect(() => {
    if (!product && products[0]) setProduct(products[0])
  }, [products, product, setProduct])
  return (
    <>
      <Field label={t('daily.do.product')} htmlFor="day-product">
        <Input id="day-product" value={product} maxLength={80} onChange={(e) => setProduct(e.target.value)} placeholder={t('daily.do.productPh')} />
      </Field>
      {products.length > 1 && (
        <div className="-mt-3 flex flex-wrap gap-2">
          {products.map((p) => (
            <button key={p} type="button" onClick={() => setProduct(p)}
              className={cn('h-9 cursor-pointer rounded-full border px-3 text-sm font-semibold', product === p ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>{p}</button>
          ))}
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-semibold text-fg">{t('daily.do.offer')}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('daily.do.offer')}>
          {OFFERS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={offerKey === k} onClick={() => setOfferKey(k)}
              className={cn('h-10 cursor-pointer rounded-full border px-3.5 text-sm font-semibold', offerKey === k ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>
              {k === 'own' ? t('daily.do.offerOwn') : t(`daily.do.offers.${k}`)}
            </button>
          ))}
        </div>
        {offerKey === 'own' && <Input className="mt-2" value={ownOffer} maxLength={40} onChange={(e) => setOwnOffer(e.target.value)} placeholder={t('daily.do.offerOwnPh')} aria-label={t('daily.do.offerOwn')} />}
      </div>
    </>
  )
}

/** Do: make the poster, video or message for this task. */
function DoView({ data, task, onMade }: { data: DailyDayData; task: DailyTask; onMade: (f: MadeFile | null) => void }) {
  const { t, lang } = useT()
  const errText = useErrorText()
  const message = task.make === 'message'
  const video = task.make === 'video' && canMakeReel()
  const what = t(`daily.makes.${message ? 'message' : video ? 'video' : 'poster'}`)
  const [photos, setPhotos] = useState<HTMLImageElement[]>([])
  // The brand-kit product photo starts every poster and video; the owner can remove or add more.
  const { img: kitPhoto } = useProductPhoto()
  const seeded = useRef(false)
  useEffect(() => {
    if (kitPhoto && !seeded.current) {
      seeded.current = true
      setPhotos((p) => (p.length ? p : [kitPhoto]))
    }
  }, [kitPhoto])
  const [product, setProduct] = useState('')
  const [offerKey, setOfferKey] = useState<OfferKey>(task.layout === 'offer' ? 'off10' : 'none')
  const [ownOffer, setOwnOffer] = useState('')
  const [options, setOptions] = useState<DailyWords[] | null>(null)
  const [pickIdx, setPickIdx] = useState(0)
  const [blobs, setBlobs] = useState<Blob[]>([])
  const [urls, setUrls] = useState<string[]>([])
  const [clip, setClip] = useState<{ blob: Blob; url: string; key: string } | null>(null)
  const [pct, setPct] = useState<number | null>(null)
  const { palette, logo, style: brandStyle, colors, contact } = useBrandAssets()
  const [style, setStyle] = useState<PosterStyle>(brandStyle)

  const offer = offerKey === 'own' ? ownOffer.trim() : offerKey === 'none' ? '' : t(`daily.do.offers.${offerKey}`)
  const chosen = options?.[pickIdx]
  const wordsKey = (o: DailyWords) => `${o.headline}${o.cta}`

  // Posters: the word options redraw in the chosen brand-kit style whenever the words, photo or style change.
  useEffect(() => {
    if (!options || video || message) return
    let alive = true
    Promise.all(options.map((o) => renderPoster({
      layout: task.layout || 'new', theme: 'navy', style, colors, contact, headline: o.headline, cta: o.cta, product: product.trim(),
      offer, shop: data.shop, photo: photos[0] ?? null, palette, logo,
    }))).then((b) => {
      if (!alive) return
      setBlobs(b)
      setUrls((old) => {
        old.forEach((u) => URL.revokeObjectURL(u))
        return b.map((x) => URL.createObjectURL(x))
      })
    }).catch(() => undefined)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, photos, style])

  async function record(o: DailyWords) {
    setPct(0)
    try {
      const blob = await renderReel({ photos, headline: o.headline, cta: o.cta, product: product.trim(), offer, shop: data.shop, theme: 'navy', palette, logo }, setPct)
      setClip((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { blob, url: URL.createObjectURL(blob), key: wordsKey(o) }
      })
    } catch {
      toast.error(t('common.errorBody'))
    } finally {
      setPct(null)
    }
  }

  const write = useMutation({
    mutationFn: () => api.post<{ options: DailyWords[]; quota: Quota }>(taskUrl(data.day, task.n, 'words'), { product: product.trim(), offer, language: lang }),
    onSuccess: (r) => {
      // Three designs of the same words still help for a poster; three copies of one message do not.
      setOptions(message ? r.options.filter((o, i, all) => all.findIndex((x) => x.caption === o.caption) === i) : r.options)
      setPickIdx(0)
      if (video) record(r.options[0])
    },
    onError: (e) => toast.error(errText(e)),
  })

  const edit = (patch: Partial<DailyWords>) => setOptions((os) => os!.map((o, i) => (i === pickIdx ? { ...o, ...patch } : o)))

  const use = useMutation({
    mutationFn: async () => {
      let file: MadeFile | null = null
      if (video) file = { blob: clip!.blob, kind: 'video', name: `day-${data.day}-${task.n}.${reelFormat().ext}` }
      else if (!message) file = { blob: blobs[pickIdx], kind: 'poster', name: `day-${data.day}-${task.n}.png` }
      if (file) await saveMade(madeKey(data.day, task.n), file)
      const d = await api.post<DailyDayData>(taskUrl(data.day, task.n, 'made'), { ...chosen })
      return { d, file }
    },
    onSuccess: ({ d, file }) => {
      applyDay(data.day, d)
      onMade(file)
    },
    onError: (e) => toast.error(errText(e)),
  })

  const recording = pct !== null
  const ready = message ? !!chosen?.caption.trim()
    : video ? !!clip && !recording && !!chosen && clip.key === wordsKey(chosen)
      : blobs.length > 0 && blobs.length === (options?.length ?? 0)

  if (!options) {
    return (
      <div className="space-y-4">
        {task.make === 'video' && !video && <p className="rounded-2xl bg-warning-soft p-3 text-sm font-medium text-warning">{t('daily.do.noVideo')}</p>}
        <Card className="space-y-5 p-5">
          <h2 className="flex items-center gap-3 text-lg font-bold">
            <IconTile icon={PSparkle} tone="brand" size="sm" />{message ? t('daily.do.messageTitle') : t('daily.do.title', { what })}
          </h2>
          {!message && (
            <div>
              <p className="text-sm font-semibold text-fg">{t('daily.do.photos')}</p>
              <p className="mb-2 text-sm text-muted">{t(video ? 'daily.do.photosVideo' : 'daily.do.photosPoster')}</p>
              <PhotoPicker photos={photos} max={video ? 4 : 1} onChange={setPhotos} />
            </div>
          )}
          <Details product={product} setProduct={setProduct} offerKey={offerKey} setOfferKey={setOfferKey} ownOffer={ownOffer} setOwnOffer={setOwnOffer} />
        </Card>
        <BottomBar>
          <Button size="xl" block loading={write.isPending} disabled={!product.trim() || (video && photos.length === 0) || (offerKey === 'own' && !ownOffer.trim())} onClick={() => write.mutate()}>
            {write.isPending ? t('daily.do.writing') : <><PSparkle weight="fill" className="h-5 w-5" /> {message ? t('daily.do.writeMessage') : t('daily.do.make', { what })}</>}
          </Button>
        </BottomBar>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {message ? (
        options.length > 1 && <div>
          <p className="mb-2 text-sm font-bold text-fg">{t('daily.do.pickMessage')}</p>
          <div className="space-y-2" role="radiogroup" aria-label={t('daily.do.pickMessage')}>
            {options.map((o, i) => (
              <button key={i} type="button" role="radio" aria-checked={pickIdx === i} onClick={() => setPickIdx(i)}
                className={cn('flex w-full cursor-pointer items-start gap-3 rounded-2xl border-2 bg-surface p-4 text-left text-[15px] text-fg shadow-card',
                  pickIdx === i ? 'border-primary' : 'border-line hover:border-primary/40')}>
                <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', pickIdx === i ? 'border-primary bg-primary text-white' : 'border-line-strong')}>
                  {pickIdx === i && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="whitespace-pre-line">{o.caption}</span>
              </button>
            ))}
          </div>
        </div>
      ) : video ? (
        <Card className="overflow-hidden p-3">
          {recording || !clip ? (
            <div className="mx-auto grid aspect-[9/16] max-h-[62vh] place-items-center rounded-2xl bg-surface-2">
              <div className="text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                <p className="mt-3 text-sm font-semibold text-fg">{t('daily.do.recording', { p: Math.round((pct ?? 0) * 100) })}</p>
              </div>
            </div>
          ) : (
            <video key={clip.url} src={clip.url} autoPlay loop muted playsInline controls className="mx-auto aspect-[9/16] max-h-[62vh] rounded-2xl bg-black" />
          )}
        </Card>
      ) : (
        <div>
          <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" role="radiogroup" aria-label={t('kit.style')}>
            {POSTER_STYLES.map((st) => (
              <button key={st} type="button" role="radio" aria-checked={style === st} onClick={() => setStyle(st)}
                className={cn('h-10 shrink-0 cursor-pointer rounded-full border px-4 text-sm font-bold transition-colors',
                  style === st ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-fg hover:border-primary/40')}>
                {t(`kit.styles.${st}`)}
              </button>
            ))}
          </div>
          <p className="mb-2 text-sm font-bold text-fg">{t('daily.do.pick')}</p>
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0">
            {options.map((_, i) => (
              <button key={i} type="button" onClick={() => setPickIdx(i)} aria-pressed={pickIdx === i}
                className={cn('relative w-[72vw] max-w-[280px] shrink-0 cursor-pointer snap-center overflow-hidden rounded-2xl border-2 bg-surface-2 transition-shadow sm:w-auto sm:max-w-none',
                  pickIdx === i ? 'border-primary ring-4 ring-primary/20' : 'border-transparent')}>
                {urls[i] ? <img src={urls[i]} alt={`${t('daily.do.pick')} ${i + 1}`} className="aspect-[4/5] w-full object-cover" />
                  : <span className="grid aspect-[4/5] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted" /></span>}
                {pickIdx === i && <span className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-primary text-white shadow-pop"><Check className="h-5 w-5" strokeWidth={3} /></span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {chosen && (
        <Card className="space-y-4 p-5">
          {!message && (
            <Field label={t('daily.do.headline')} htmlFor="day-headline">
              <Input id="day-headline" value={chosen.headline} maxLength={40} onChange={(e) => edit({ headline: e.target.value })} />
            </Field>
          )}
          <Field label={message ? t('daily.do.message') : t('daily.do.caption')} htmlFor="day-caption">
            <Textarea id="day-caption" rows={message ? 5 : 4} value={chosen.caption} maxLength={600} onChange={(e) => edit({ caption: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {video && clip && clip.key !== wordsKey(chosen) && !recording && (
              <Button size="sm" variant="soft" onClick={() => record(chosen)}><RefreshCw className="h-4 w-4" /> {t('daily.do.make', { what })}</Button>
            )}
            <Button size="sm" variant="ghost" disabled={recording || write.isPending} onClick={() => {
              if (video) {
                const next = (pickIdx + 1) % options.length
                setPickIdx(next)
                record(options[next])
              } else write.mutate()
            }}>
              <RefreshCw className="h-4 w-4" /> {t('daily.do.again')}
            </Button>
            <Button size="sm" variant="ghost" disabled={recording} onClick={() => { setOptions(null); setBlobs([]); setClip(null) }}>{t('daily.do.edit')}</Button>
          </div>
        </Card>
      )}

      <BottomBar>
        <Button size="xl" block disabled={!ready} loading={use.isPending} onClick={() => use.mutate()}>
          {message ? t('daily.do.useMessage') : t('daily.do.use')} <ArrowRight className="h-5 w-5" />
        </Button>
      </BottomBar>
    </div>
  )
}

// --- Run: post or send it, then tick it off ------------------------------------------------------

function DoneCard({ data }: { data: DailyDayData }) {
  const { t, pick } = useT()
  const next = data.next
  return (
    <Card className="border-success/30 bg-success-soft/50 p-6 text-center">
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-success text-white shadow-[0_10px_30px_-10px_var(--success)]">
        <PConfetti weight="fill" className="h-10 w-10" />
      </motion.div>
      <h2 className="mt-4 text-2xl font-extrabold">{t('daily.done.title', { n: data.day })}</h2>
      <p className="mt-1 text-muted">{t('daily.done.body')}</p>
      <StreakChip streak={data.streak} className="mt-4" />
      {next?.status === 'open' && (
        <ButtonLink to={`/app/day/${next.day}`} size="lg" block className="mt-5">{t('daily.done.nextNow', { n: next.day })} <ArrowRight className="h-5 w-5" /></ButtonLink>
      )}
      {next?.status === 'tomorrow' && (
        <p className="mt-4 flex items-center justify-center gap-2 font-semibold text-fg"><Sun className="h-4 w-4 shrink-0 text-warning" />{t('daily.tomorrow', { n: next.day, title: pick(next.title) })}</p>
      )}
      {next?.plan_locked && <ButtonLink to="/plans" size="lg" block className="mt-5">{t('daily.upgradeCta')}</ButtonLink>}
      <ButtonLink to="/app" variant="ghost" block className="mt-2">{t('daily.done.backToday')}</ButtonLink>
    </Card>
  )
}

function useTick(data: DailyDayData, task: DailyTask, onTicked: (d: DailyDayData) => void) {
  const errText = useErrorText()
  return useMutation({
    mutationFn: () => api.post<DailyDayData>(taskUrl(data.day, task.n, 'posted')),
    onSuccess: (d) => {
      applyDay(data.day, d)
      onTicked(d)
    },
    onError: (e) => toast.error(errText(e)),
  })
}

function StepsCard({ k, send = false, use = false }: { k: string; send?: boolean; use?: boolean }) {
  const { t, tl } = useT()
  return (
    <Card className="p-5">
      <h2 className="font-bold">{t(use ? 'daily.run.howUse' : send ? 'daily.run.howSend' : 'daily.run.how')}</h2>
      <ol className="mt-3 space-y-3">
        {tl<string[]>(`daily.run.steps.${k}`).map((s, i) => (
          <li key={s} className="flex items-start gap-3 text-[15.5px] text-fg">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary">{i + 1}</span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const { t } = useT()
  const [copied, setCopied] = useState(false)
  return (
    <Button variant="secondary" className="min-w-0 px-3" disabled={!text} onClick={async () => {
      if (await copyText(text)) {
        setCopied(true)
        setTimeout(() => setCopied(false), 1600)
      }
    }}>
      {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : label}
    </Button>
  )
}

/** Run for a message: open WhatsApp with the message ready, then tick "I sent it". */
function MessageRun({ data, task, onTicked }: { data: DailyDayData; task: DailyTask; onTicked: (d: DailyDayData) => void }) {
  const { t } = useT()
  const text = task.made?.caption ?? ''
  const tick = useTick(data, task, onTicked)
  const [opened, setOpened] = useState(false)
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <p className="whitespace-pre-line rounded-2xl bg-[#E7F8EE] p-4 text-[15.5px] text-[#11301F] dark:bg-success-soft dark:text-fg">{text}</p>
        {opened && task.stage !== 'done' && <PostedPrompt sent loading={tick.isPending} onYes={() => tick.mutate()} />}
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => setTimeout(() => setOpened(true), 600)}
          className="flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1F9D55] text-base font-semibold text-white hover:bg-[#178347]">
          <Share2 className="h-5 w-5" /> {t('daily.run.openWhatsapp')}
        </a>
        <div className="grid">
          <CopyButton text={text} label={t('daily.run.copyMessage')} />
        </div>
      </Card>
      <StepsCard k="message" send />
      {task.stage !== 'done' && (
        <BottomBar>
          <Button size="xl" block variant="success" loading={tick.isPending} onClick={() => tick.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('daily.run.sent')}
          </Button>
          <p className="mt-1.5 text-center text-xs text-muted">{t('daily.run.sentSub')}</p>
        </BottomBar>
      )}
    </div>
  )
}

/** Run for a poster or video: share it, follow 3 steps, then tick "I posted it". */
function PostRun({ data, task, made, onRemake, onTicked }: { data: DailyDayData; task: DailyTask; made: MadeFile | null; onRemake: () => void; onTicked: (d: DailyDayData) => void }) {
  const { t } = useT()
  const [file, setFile] = useState<MadeFile | null>(made)
  const [looked, setLooked] = useState(!!made)
  const [url, setUrl] = useState('')
  const caption = task.made?.caption ?? ''
  const tick = useTick(data, task, onTicked)
  const [shared, setShared] = useState(false)

  useEffect(() => {
    if (file) return
    loadMade(madeKey(data.day, task.n)).then((f) => {
      setFile(f)
      setLooked(true)
    })
  }, [data.day, task.n, file])

  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file.blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])



  const what = t(`daily.makes.${file?.kind ?? task.make}`)
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        {file && url ? (
          file.kind === 'video'
            ? <video src={url} controls playsInline loop className="mx-auto aspect-[9/16] max-h-[56vh] rounded-2xl bg-black" />
            : <img src={url} alt={task.made?.headline ?? ''} className="mx-auto aspect-[4/5] w-full max-w-[320px] rounded-2xl border border-line object-cover" />
        ) : looked ? (
          <div className="rounded-2xl bg-surface-2 p-5 text-center">
            <p className="font-semibold text-fg">{t('daily.run.missing', { what })}</p>
            <Button variant="soft" className="mt-3" onClick={onRemake}><RefreshCw className="h-4 w-4" /> {t('daily.run.remake')}</Button>
          </div>
        ) : <Skeleton className="mx-auto aspect-[4/5] w-full max-w-[320px]" />}

        {shared && task.stage !== 'done' && <PostedPrompt loading={tick.isPending} onYes={() => tick.mutate()} />}
        <ShareSheet file={file ? { blob: file.blob, name: file.name } : null} caption={caption} onShared={() => setShared(true)} />
        {caption && (
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="whitespace-pre-line text-sm text-fg">{caption}</p>
            <div className="mt-2"><CopyButton text={caption} label={t('daily.run.copyCaption')} /></div>
          </div>
        )}
      </Card>
      <StepsCard k={task.channel} />
      {task.stage !== 'done' && (
        <BottomBar>
          <Button size="xl" block variant="success" loading={tick.isPending} onClick={() => tick.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('daily.run.posted')}
          </Button>
          <p className="mt-1.5 text-center text-xs text-muted">{t('daily.run.postedSub')}</p>
        </BottomBar>
      )}
    </div>
  )
}

// --- Text tasks: AI writes it, the owner picks and edits, then uses it ---------------------------

/** "What is it about?" with one-tap products from the profile. */
function AboutField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useT()
  const products = useProductChoices()
  return (
    <>
      <Field label={t('daily.do.about')} htmlFor="day-about" hint={t('daily.do.aboutHint')}>
        <Input id="day-about" value={value} maxLength={80} onChange={(e) => onChange(e.target.value)} placeholder={t('daily.do.productPh')} />
      </Field>
      {products.length > 0 && (
        <div className="-mt-3 flex flex-wrap gap-2">
          {products.map((p) => (
            <button key={p} type="button" onClick={() => onChange(p)}
              className={cn('h-9 cursor-pointer rounded-full border px-3 text-sm font-semibold', value === p ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>{p}</button>
          ))}
        </div>
      )}
    </>
  )
}

function TextDoView({ data, task, onMade }: { data: DailyDayData; task: DailyTask; onMade: () => void }) {
  const { t, lang } = useT()
  const errText = useErrorText()
  const [about, setAbout] = useState('')
  const [offerKey, setOfferKey] = useState<OfferKey>('off10')
  const [ownOffer, setOwnOffer] = useState('')
  const [options, setOptions] = useState<DailyWords[] | null>(null)
  const [pickIdx, setPickIdx] = useState(0)
  const withOffer = task.ai_kind === 'offer'
  const offer = !withOffer ? '' : offerKey === 'own' ? ownOffer.trim() : offerKey === 'none' ? '' : t(`daily.do.offers.${offerKey}`)
  const chosen = options?.[pickIdx]

  const write = useMutation({
    mutationFn: () => api.post<{ options: DailyWords[]; quota: Quota }>(taskUrl(data.day, task.n, 'words'), { product: about.trim(), offer, language: lang }),
    onSuccess: (r) => {
      setOptions(r.options.filter((o, i, all) => o.caption.trim() && all.findIndex((x) => x.caption === o.caption) === i))
      setPickIdx(0)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const use = useMutation({
    mutationFn: () => api.post<DailyDayData>(taskUrl(data.day, task.n, 'made'), { ...chosen, kind: 'text' }),
    onSuccess: (d) => {
      applyDay(data.day, d)
      onMade()
    },
    onError: (e) => toast.error(errText(e)),
  })
  const edit = (caption: string) => setOptions((os) => os!.map((o, i) => (i === pickIdx ? { ...o, caption } : o)))

  if (!options) {
    return (
      <div className="space-y-4">
        <Card className="space-y-5 p-5">
          <h2 className="flex items-center gap-3 text-lg font-bold"><IconTile icon={PSparkle} tone="brand" size="sm" />{t('daily.do.textTitle', { what: t(`daily.textKind.${task.ai_kind || 'caption'}`) })}</h2>
          <p className="-mt-2 text-[15px] text-muted">{t(`daily.textWhy.${task.ai_kind || 'caption'}`)}</p>
          {withOffer
            ? <Details product={about} setProduct={setAbout} offerKey={offerKey} setOfferKey={setOfferKey} ownOffer={ownOffer} setOwnOffer={setOwnOffer} />
            : <AboutField value={about} onChange={setAbout} />}
        </Card>
        <BottomBar>
          <Button size="xl" block loading={write.isPending} disabled={offerKey === 'own' && withOffer && !ownOffer.trim()} onClick={() => write.mutate()}>
            {write.isPending ? t('daily.do.writing') : <><PSparkle weight="fill" className="h-5 w-5" /> {t('daily.do.writeText')}</>}
          </Button>
        </BottomBar>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {options.length > 1 && (
        <div>
          <p className="mb-2 text-sm font-bold text-fg">{t('daily.do.pickText')}</p>
          <div className="space-y-2" role="radiogroup" aria-label={t('daily.do.pickText')}>
            {options.map((o, i) => (
              <button key={i} type="button" role="radio" aria-checked={pickIdx === i} onClick={() => setPickIdx(i)}
                className={cn('flex w-full cursor-pointer items-start gap-3 rounded-2xl border-2 bg-surface p-4 text-left shadow-card',
                  pickIdx === i ? 'border-primary' : 'border-line hover:border-primary/40')}>
                <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', pickIdx === i ? 'border-primary bg-primary text-white' : 'border-line-strong')}>
                  {pickIdx === i && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  {o.headline && <span className="block text-sm font-bold text-primary">{o.headline}</span>}
                  <span className="line-clamp-4 whitespace-pre-line text-[15px] text-fg">{o.caption}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {chosen && (
        <Card className="space-y-4 p-5">
          <Field label={t('daily.do.textLabel')} htmlFor="day-text" hint={t('daily.do.textHint')}>
            <Textarea id="day-text" rows={8} value={chosen.caption} maxLength={2000} onChange={(e) => edit(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={write.isPending} onClick={() => write.mutate()}><RefreshCw className="h-4 w-4" /> {t('daily.do.again')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setOptions(null)}>{t('daily.do.edit')}</Button>
          </div>
        </Card>
      )}
      <BottomBar>
        <Button size="xl" block disabled={!chosen?.caption.trim()} loading={use.isPending} onClick={() => use.mutate()}>
          {t('daily.do.use')} <ArrowRight className="h-5 w-5" />
        </Button>
      </BottomBar>
    </div>
  )
}

/** Run for a text: copy it, put it where it belongs (steps per place), then tick "I did it". */
function TextRun({ data, task, onTicked }: { data: DailyDayData; task: DailyTask; onTicked: (d: DailyDayData) => void }) {
  const { t } = useT()
  const text = task.made?.caption ?? ''
  const tick = useTick(data, task, onTicked)
  const whatsapp = task.channel === 'whatsapp'
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <p className="max-h-[40vh] overflow-y-auto whitespace-pre-line rounded-2xl bg-surface-2 p-4 text-[15.5px] text-fg">{text}</p>
        {whatsapp && (
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
            className="flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1F9D55] text-base font-semibold text-white hover:bg-[#178347]">
            <Share2 className="h-5 w-5" /> {t('daily.run.openWhatsapp')}
          </a>
        )}
        <div className="grid"><CopyButton text={text} label={t('daily.run.copyText')} /></div>
      </Card>
      <StepsCard k={task.channel} use />
      {task.stage !== 'done' && (
        <BottomBar>
          <Button size="xl" block variant="success" loading={tick.isPending} onClick={() => tick.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('daily.run.didIt')}
          </Button>
          <p className="mt-1.5 text-center text-xs text-muted">{t('daily.run.didItSub')}</p>
        </BottomBar>
      )}
    </div>
  )
}

// --- Numbers: this week's enquiries and orders (Do and Run in one) ------------------------------

function NumbersView({ data, task, onTicked }: { data: DailyDayData; task: DailyTask; onTicked: (d: DailyDayData) => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const [enquiries, setEnquiries] = useState(task.made?.enquiries?.toString() ?? '')
  const [orders, setOrders] = useState(task.made?.orders?.toString() ?? '')
  // Optional numbers for the results tracker (repeat buyers, old customers back, sales in rupees).
  const [more, setMore] = useState<Record<string, string>>({ repeat_customers: '', reactivated: '', revenue: '' })
  const save = useMutation({
    mutationFn: async () => {
      const extra = Object.fromEntries(Object.entries(more).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]))
      await api.post<DailyDayData>(taskUrl(data.day, task.n, 'made'), { enquiries: Number(enquiries), orders: Number(orders), ...extra })
      return api.post<DailyDayData>(taskUrl(data.day, task.n, 'posted'))
    },
    onSuccess: (d) => {
      applyDay(data.day, d)
      onTicked(d)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const ok = (v: string) => v !== '' && Number(v) >= 0
  return (
    <div className="space-y-4">
      <Card className="space-y-5 p-5">
        <h2 className="flex items-center gap-3 text-lg font-bold"><IconTile icon={MAKE_ICONS.numbers} tone="brand" size="sm" />{t('daily.numbers.title')}</h2>
        <p className="-mt-2 text-[15px] text-muted">{t('daily.numbers.sub')}</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('daily.numbers.enquiries')} htmlFor="num-enq">
            <Input id="num-enq" type="number" inputMode="numeric" min={0} value={enquiries} onChange={(e) => setEnquiries(e.target.value)} placeholder="0" />
          </Field>
          <Field label={t('daily.numbers.orders')} htmlFor="num-ord">
            <Input id="num-ord" type="number" inputMode="numeric" min={0} value={orders} onChange={(e) => setOrders(e.target.value)} placeholder="0" />
          </Field>
        </div>
        <p className="text-sm text-muted">{t('daily.numbers.hint')}</p>
        {task.stage !== 'done' && (
          <details className="rounded-2xl bg-surface-2 p-3.5">
            <summary className="cursor-pointer text-sm font-semibold text-fg">{t('opp.numbers.more')}</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {(['repeat_customers', 'reactivated', 'revenue'] as const).map((k) => (
                <Field key={k} label={t(`opp.numbers.${k === 'repeat_customers' ? 'repeat' : k}`)} htmlFor={`num-${k}`}>
                  <Input id={`num-${k}`} type="number" inputMode="numeric" min={0} value={more[k]} placeholder="0"
                    onChange={(e) => setMore((m) => ({ ...m, [k]: e.target.value }))} />
                </Field>
              ))}
            </div>
          </details>
        )}
      </Card>
      {task.stage !== 'done' ? (
        <BottomBar>
          <Button size="xl" block variant="success" disabled={!ok(enquiries) || !ok(orders)} loading={save.isPending} onClick={() => save.mutate()}>
            <CheckCircle2 className="h-5 w-5" /> {t('daily.numbers.save')}
          </Button>
        </BottomBar>
      ) : <p className="flex items-center gap-2 font-semibold text-success"><CheckCircle2 className="h-5 w-5" />{t('daily.numbers.saved')}</p>}
    </div>
  )
}

/** The day is done: the celebration, then every task to open again and re-share. */
function SummaryView({ data, onOpen }: { data: DailyDayData; onOpen: (n: number) => void }) {
  const label = useTaskLabel()
  return (
    <div className="space-y-4">
      <DoneCard data={data} />
      <Card className="divide-y divide-line">
        {data.task_list.map((task) => {
          const Icon = MAKE_ICONS[task.make]
          return (
            <button key={task.n} type="button" onClick={() => onOpen(task.n)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-5 py-3 text-left hover:bg-surface-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>
              <span className="flex-1 font-semibold text-fg">{label(task)}</span>
              <Icon weight="fill" className="h-5 w-5 text-muted" />
              <ChevronRight className="h-5 w-5 text-muted" />
            </button>
          )
        })}
      </Card>
    </div>
  )
}

// --- The day screen ---------------------------------------------------------------------------

export default function Day() {
  const n = Number(useParams().n)
  return <DayScreen key={n} n={n} />
}

function DayScreen({ n }: { n: number }) {
  const { t, pick } = useT()
  const { data, isLoading, isError, refetch } = useDailyDay(n)
  const [view, setView] = useState<View | null>(null)
  const [made, setMade] = useState<Record<number, MadeFile | null>>({})

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-10 w-3/4" /><Skeleton className="h-12" /><Skeleton className="aspect-video" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const firstOpen = data.task_list.find((x) => x.stage !== 'done')
  const auto: View = !data.learned ? { kind: 'learn' }
    : firstOpen ? { kind: 'task', n: firstOpen.n, step: firstOpen.stage === 'run' ? 'run' : 'do' }
      : { kind: 'summary' }
  const v = view ?? auto
  const go = (next: View | null) => {
    setView(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const openTask = (num: number) => {
    const task = data.task_list.find((x) => x.n === num)!
    go({ kind: 'task', n: num, step: task.stage === 'do' ? 'do' : 'run' })
  }
  const closed = data.status === 'locked' || data.status === 'tomorrow'

  // The bar is always Learn -> Do -> Run. Do and Run show the task on screen (or the next one to do).
  const task = v.kind === 'task' ? data.task_list.find((x) => x.n === v.n) : undefined
  const cur = task ?? firstOpen ?? data.task_list[0]
  const rail: RailItem[] = [
    { key: 'learn', label: t('daily.steps.learn'), icon: STEP_ICONS.learn, done: data.learned, reachable: true },
    { key: 'do', label: t('daily.steps.do'), icon: STEP_ICONS.do, done: data.learned && !!cur && cur.stage !== 'do', reachable: data.learned },
    { key: 'run', label: t('daily.steps.run'), icon: STEP_ICONS.run, done: !!cur && cur.stage === 'done', reachable: data.learned && !!cur && cur.stage !== 'do' },
  ]
  const active = v.kind === 'learn' ? 'learn' : v.kind === 'task' ? v.step : undefined
  const pickStep = (k: string) => {
    if (k === 'learn') go({ kind: 'learn' })
    else if (cur) go({ kind: 'task', n: cur.n, step: k === 'run' ? 'run' : 'do' })
  }

  const ticked = (d: DailyDayData) => {
    if (!d.just_done && task && d.task_list.some((x) => x.stage !== 'done')) toast.success(t('daily.taskDoneToast', { n: d.task_list.findIndex((x) => x.n === task.n) + 1 }))
    go(null) // the next open task, or the summary when the day is done
  }

  return (
    <div className={cn('space-y-5', !closed && 'pb-32')}>
      <div className="flex items-center justify-between">
        <Link to="/app/plan" className="-ml-2 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
          <ArrowLeft className="h-4 w-4" /> {t('nav.plan')}
        </Link>
        <span className="text-sm font-semibold text-muted">{t('daily.dayOf', { n: data.day, total: data.day > data.plan_days ? data.total : data.plan_days })}</span>
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <ModuleChip module={data.module} review={data.review} />
          <span className="inline-flex h-7 items-center gap-1 rounded-full bg-surface-2 px-2.5 text-xs font-bold text-muted"><Clock className="h-3.5 w-3.5" />{t('daily.aboutMin', { n: data.minutes })}</span>
        </div>
        <h1 className="text-[26px] leading-tight tracking-[-0.03em] sm:text-[32px]">{pick(data.title)}</h1>
        {!data.review && <RoutineStrip module={data.module?.number} />}
      </div>

      {closed ? (
        <Card className="p-6 text-center">
          <IconTile icon={data.status === 'tomorrow' ? undefined : PLock} tone={data.status === 'tomorrow' ? 'sun' : 'muted'} size="xl" className="mx-auto">
            {data.status === 'tomorrow' && <Sun className="h-7 w-7" />}
          </IconTile>
          <p className="mt-3 font-semibold text-muted">
            {data.plan_locked ? t('daily.planLocked') : data.status === 'tomorrow' ? t('daily.tomorrow', { n: data.day, title: pick(data.title) }) : t('daily.lockedDay')}
          </p>
          {data.plan_locked
            ? <ButtonLink to="/plans" className="mt-4">{t('daily.upgradeCta')}</ButtonLink>
            : <ButtonLink to="/app" variant="secondary" className="mt-4">{t('daily.done.backToday')}</ButtonLink>}
        </Card>
      ) : (
        <>
          <DayRail items={rail} active={active} onPick={pickStep} />
          {data.tasks_total > 1 && <TaskSwitch data={data} current={task?.n} onPick={openTask} />}
          <div key={`${v.kind}-${task?.n ?? ''}-${v.kind === 'task' ? v.step : ''}`} className="animate-fade-up space-y-4">
            {v.kind === 'learn' && <LearnView data={data} onNext={() => go(null)} />}
            {v.kind === 'summary' && <SummaryView data={data} onOpen={openTask} />}
            {v.kind === 'task' && task && (
              <>
                <TaskHeader data={data} task={task} />
                {task.make === 'numbers' ? (
                  <NumbersView data={data} task={task} onTicked={ticked} />
                ) : v.step === 'do' && task.make === 'text' ? (
                  <TextDoView data={data} task={task} onMade={() => go({ kind: 'task', n: task.n, step: 'run' })} />
                ) : v.step === 'do' ? (
                  <DoView data={data} task={task} onMade={(f) => { setMade((m) => ({ ...m, [task.n]: f })); go({ kind: 'task', n: task.n, step: 'run' }) }} />
                ) : task.make === 'message' ? (
                  <MessageRun data={data} task={task} onTicked={ticked} />
                ) : task.make === 'text' ? (
                  <TextRun data={data} task={task} onTicked={ticked} />
                ) : (
                  <PostRun data={data} task={task} made={made[task.n] ?? null} onRemake={() => go({ kind: 'task', n: task.n, step: 'do' })} onTicked={ticked} />
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
