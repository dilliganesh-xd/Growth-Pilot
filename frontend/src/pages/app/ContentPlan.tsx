import { Sparkle as PSparkle } from '@phosphor-icons/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, Check, CheckCircle2, Copy, MessageCircle, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, PageHeader } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Badge, Card, IconTile, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useContent } from '@/lib/queries'
import type { ContentItem } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'

function Item({ item }: { item: ContentItem }) {
  const { t, lang } = useT()
  const qc = useQueryClient()
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const update = useMutation({
    mutationFn: (body: Partial<ContentItem>) => api.patch(`content/${item.id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['content'] })
      qc.invalidateQueries({ queryKey: ['home'] })
    },
  })
  const remove = useMutation({
    mutationFn: () => api.del(`content/${item.id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['content'] }),
  })
  const long = item.text.length > 180
  const date = item.planned_for ? new Date(item.planned_for).toLocaleDateString(lang === 'en' ? 'en-IN' : `${lang}-IN`, { weekday: 'short', day: 'numeric', month: 'short' }) : null

  return (
    <Card className={cn('p-4', item.done && 'opacity-70')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand">{t(`studio.kinds.${item.kind}.t`, { defaultValue: item.kind })}</Badge>
        {item.label && <Badge tone="muted">{item.label}</Badge>}
        {date && <span className="flex items-center gap-1 text-xs font-semibold text-muted"><CalendarDays className="h-3.5 w-3.5" />{date}</span>}
        {item.done && <Badge tone="leaf"><Check className="h-3 w-3" />{t('studio.used')}</Badge>}
      </div>
      <p className={cn('mt-3 whitespace-pre-line text-[15px] text-fg', !open && long && 'line-clamp-4')}>{item.text}</p>
      {long && (
        <button onClick={() => setOpen((o) => !o)} className="mt-1 text-sm font-semibold text-primary">{open ? t('common.showLess') : t('common.showMore')}</button>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          onClick={async () => {
            if (await copyText(item.text)) {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold text-fg hover:bg-surface-2"
        >
          {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />} {copied ? t('common.copied') : t('common.copy')}
        </button>
        <button onClick={() => shareOnWhatsApp(item.text)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold text-fg hover:bg-surface-2">
          <MessageCircle className="h-4 w-4 text-[#1F9D55]" /> {t('common.whatsapp')}
        </button>
        <button
          onClick={() => update.mutate({ done: !item.done })}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold text-fg hover:bg-surface-2"
        >
          {item.done ? <Undo2 className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-success" />} {item.done ? t('common.cancel') : t('studio.markUsed')}
        </button>
        <button onClick={() => remove.mutate()} className="ml-auto grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger" aria-label={t('studio.remove')}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </Card>
  )
}

export default function ContentPlan() {
  const { t } = useT()
  const { data, isLoading, isError, refetch } = useContent()
  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const todo = data.items.filter((i) => !i.done)
  const used = data.items.filter((i) => i.done)

  return (
    <div>
      <Link to="/app/studio" className="-ml-2 mb-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
        <ArrowLeft className="h-4 w-4" /> {t('studio.title')}
      </Link>
      <PageHeader title={t('studio.contentTitle')} sub={t('studio.contentSub')} />
      {data.items.length === 0 ? (
        <Card className="p-8 text-center">
          <IconTile icon={PSparkle} tone="brand" size="xl" className="mx-auto" />
          <p className="mt-3 text-muted">{t('studio.contentEmpty')}</p>
          <ButtonLink to="/app/studio" className="mt-5">{t('studio.create')}</ButtonLink>
        </Card>
      ) : (
        <div className="space-y-3">
          {todo.map((i) => <Item key={i.id} item={i} />)}
          {used.length > 0 && <h2 className="pt-4 text-sm font-bold uppercase tracking-wide text-muted">{t('studio.used')} · {used.length}</h2>}
          {used.map((i) => <Item key={i.id} item={i} />)}
        </div>
      )}
    </div>
  )
}
