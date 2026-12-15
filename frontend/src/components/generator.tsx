import { useMutation } from '@tanstack/react-query'
import { Bookmark, Check, Copy, ImagePlus, MessageCircle, RefreshCw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { queryClient } from '@/lib/queries'
import type { AiKind, GenItem, Lang, Quota } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'
import { PhotoTip, PostMaker } from './post-maker'
import { Button } from './ui/button'
import { Badge, Field, Input, Skeleton } from './ui/primitives'
import { OutOfAllowance } from '@/components/allowance'

export function useErrorText() {
  const { t } = useT()
  return (e: unknown) => {
    if (e instanceof ApiError) {
      const known = t(`errors.${e.code}`, { defaultValue: '' })
      return known || e.message || t('errors.generic')
    }
    return t('errors.generic')
  }
}

const WRITE_KEY = 'gp.writeIn'
const WRITE_LANGS: { code: Lang; label: string }[] = [{ code: 'en', label: 'English' }, { code: 'ta', label: 'தமிழ்' }, { code: 'hi', label: 'हिन्दी' }]

/** The language AI should write in, remembered on this phone. Owners often learn in Tamil but post in English. */
export function useWriteLang() {
  const { lang } = useT()
  const [writeLang, setWriteLang] = useState<Lang>(() => {
    try {
      return (localStorage.getItem(WRITE_KEY) as Lang | null) ?? lang
    } catch {
      return lang
    }
  })
  function choose(l: Lang) {
    setWriteLang(l)
    try {
      localStorage.setItem(WRITE_KEY, l)
    } catch {
      // Not saved: the choice still applies for this visit.
    }
  }
  return [writeLang, choose] as const
}

export function WriteIn({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const { t } = useT()
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t('studio.writeIn')}>
      <span className="mr-1 text-sm font-medium text-muted">{t('studio.writeIn')}:</span>
      {WRITE_LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={value === l.code}
          onClick={() => onChange(l.code)}
          className={cn('h-9 rounded-full border px-3 text-sm font-semibold transition-colors', value === l.code ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}

export function DraftCard({ item, onCopy, image }: { item: GenItem; onCopy?: () => void; image?: File }) {
  const { t } = useT()
  const [copied, setCopied] = useState(false)
  const [making, setMaking] = useState(false)
  return (
    <div className="animate-fade-up rounded-2xl border border-line bg-surface-2/60 p-4">
      {item.label && <Badge tone="brand" className="mb-2">{item.label}</Badge>}
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-fg">{item.text}</p>
      {item.photo && <PhotoTip text={item.photo} className="mt-3" />}
      <div className="mt-3 flex flex-wrap gap-2">
        {(item.photo || image) && (
          <Button size="sm" onClick={() => setMaking(true)}>
            <ImagePlus className="h-4 w-4" /> {t('post.make')}
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            if (await copyText(item.text)) {
              setCopied(true)
              onCopy?.()
              setTimeout(() => setCopied(false), 1600)
            }
          }}
        >
          {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
          {copied ? t('common.copied') : t('studio.copy')}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => shareOnWhatsApp(item.text)}>
          <MessageCircle className="h-4 w-4 text-[#1F9D55]" />
          {t('studio.shareWa')}
        </Button>
      </div>
      {(item.photo || image) && <PostMaker open={making} onOpenChange={setMaking} caption={item.text} photoTip={item.photo} initialFile={image} />}
    </div>
  )
}

interface Props {
  kind: AiKind
  label?: string
  placeholder?: string
  buttonLabel?: string
  source: string
  optional?: boolean
  onSaved?: () => void
  onGenerated?: (items: GenItem[]) => void
  className?: string
  showSave?: boolean
  /** Prefilled "what is it about", e.g. a festival offer from this week's plan. */
  initialTopic?: string
}

export function Generator({ kind, label, placeholder, buttonLabel, source, optional, onSaved, onGenerated, className, showSave = true, initialTopic = '' }: Props) {
  const { t } = useT()
  const errText = useErrorText()
  const [writeLang, setWriteLang] = useWriteLang()
  const [topic, setTopic] = useState(initialTopic)
  const [items, setItems] = useState<GenItem[]>([])
  const [quota, setQuota] = useState<Quota | null>(null)
  const [saved, setSaved] = useState(false)
  const inputId = `gen-${kind}-${source}`

  const gen = useMutation({
    mutationFn: () => api.post<{ items: GenItem[]; quota: Quota }>('ai/generate', { kind, topic, language: writeLang }),
    onSuccess: (data) => {
      setItems(data.items)
      setQuota(data.quota)
      setSaved(false)
      onGenerated?.(data.items)
      queryClient.invalidateQueries({ queryKey: ['quota'] })
      queryClient.invalidateQueries({ queryKey: ['usage'] })
    },
  })

  const save = useMutation({
    mutationFn: () => api.post('content', { kind, items, source }),
    onSuccess: () => {
      setSaved(true)
      toast.success(t('studio.savedPlan'))
      queryClient.invalidateQueries({ queryKey: ['content'] })
      queryClient.invalidateQueries({ queryKey: ['home'] })
      onSaved?.()
    },
    onError: (e) => toast.error(errText(e)),
  })

  const limitHit = gen.error instanceof ApiError && gen.error.code === 'limit_reached'
  const needsTopic = !optional && !topic.trim()
  const hasBrackets = items.some((i) => /\[.+?\]/.test(i.text))

  return (
    <div className={cn('space-y-4', className)}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!needsTopic) gen.mutate()
        }}
      >
        <Field label={label || t('studio.inputLabel')} htmlFor={inputId}>
          <Input id={inputId} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={placeholder} maxLength={200} enterKeyHint="go" />
        </Field>
        <WriteIn value={writeLang} onChange={setWriteLang} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="success" loading={gen.isPending} disabled={needsTopic}>
            {items.length ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            {gen.isPending ? t('studio.creating') : items.length ? t('learn.createAgain') : buttonLabel || t('studio.create')}
          </Button>
          {quota && <span className="text-sm text-muted">{t('studio.left', { left: quota.left })}</span>}
        </div>
      </form>

      {gen.isError && gen.error instanceof ApiError && gen.error.code === 'allowance_used' ? <OutOfAllowance kind="creative" /> : gen.isError && (
        <div className="rounded-2xl border border-warning-soft bg-warning-soft p-4 text-sm text-warning" role="alert">
          {errText(gen.error)}{' '}
          {limitHit && <Link to="/plans" className="font-bold underline">{t('coach.upgrade')}</Link>}
        </div>
      )}

      {gen.isPending && !items.length && (
        <div className="space-y-3" aria-live="polite">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          {items.map((it, i) => <DraftCard key={`${i}-${it.label}`} item={it} />)}
          {hasBrackets && <p className="text-sm text-muted">{t('studio.editHint')}</p>}
          {showSave && (
            <Button block variant={saved ? 'soft' : 'outline'} loading={save.isPending} disabled={saved} onClick={() => save.mutate()}>
              {saved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {saved ? t('studio.savedPlan') : t('studio.savePlan')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
