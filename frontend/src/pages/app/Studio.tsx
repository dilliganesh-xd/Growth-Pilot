import {
  CalendarRange, ChevronRight, ClipboardList, Clapperboard, FileText, Heart, IdCard, MessageCircleHeart, MessageSquareReply,
  PenLine, Tag, Type,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { Generator } from '@/components/generator'
import { PageHeader } from '@/components/layout'
import { Card, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useQuota, useResults } from '@/lib/queries'
import type { AiKind } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ToolsList } from '../Results'

const KINDS: { kind: AiKind; icon: typeof PenLine; optional?: boolean }[] = [
  { kind: 'posts', icon: PenLine },
  { kind: 'replies', icon: MessageSquareReply, optional: true },
  { kind: 'offer', icon: Tag },
  { kind: 'followup', icon: MessageCircleHeart },
  { kind: 'caption', icon: Type },
  { kind: 'reel', icon: Clapperboard },
  { kind: 'description', icon: FileText },
  { kind: 'complaint', icon: Heart },
  { kind: 'profile', icon: IdCard, optional: true },
  { kind: 'plan', icon: CalendarRange, optional: true },
]

export default function Studio() {
  const { t } = useT()
  const [params, setParams] = useSearchParams()
  const selected = (KINDS.find((k) => k.kind === params.get('kind'))?.kind ?? 'posts') as AiKind
  const current = KINDS.find((k) => k.kind === selected)!
  const quota = useQuota()
  const results = useResults()

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('studio.title')}
        sub={t('studio.sub')}
        action={quota.data && <span className="mt-1 shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{t('studio.left', { left: quota.data.generate.left })}</span>}
      />

      <section>
        <h2 className="mb-3 font-bold">{t('studio.pick')}</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5" role="radiogroup">
          {KINDS.map(({ kind, icon: Icon }) => {
            const on = kind === selected
            return (
              <button
                key={kind}
                role="radio"
                aria-checked={on}
                onClick={() => setParams({ kind }, { replace: true })}
                className={cn(
                  'flex flex-col items-start rounded-2xl border-2 p-3.5 text-left transition-colors',
                  on ? 'border-brand-600 bg-brand-50' : 'border-line bg-white hover:border-brand-200',
                )}
              >
                <Icon className={cn('h-5 w-5', on ? 'text-brand-600' : 'text-muted')} />
                <span className="mt-2 text-sm font-bold leading-tight text-ink">{t(`studio.kinds.${kind}.t`)}</span>
                <span className="mt-0.5 text-xs text-muted">{t(`studio.kinds.${kind}.d`)}</span>
              </button>
            )
          })}
        </div>
      </section>

      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><current.icon className="h-5 w-5 text-brand-600" />{t(`studio.kinds.${selected}.t`)}</h2>
        <Generator key={selected} kind={selected} source="studio" placeholder={t(`studio.kinds.${selected}.p`)} optional={current.optional} />
      </Card>

      <Link to="/app/content" className="flex items-center gap-3 rounded-card border border-line bg-white p-4 shadow-card hover:border-brand-200">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-leaf-50 text-leaf-600"><ClipboardList className="h-5 w-5" /></span>
        <div className="flex-1">
          <p className="font-bold text-ink">{t('studio.contentTitle')}</p>
          <p className="text-sm text-muted">{t('studio.contentSub')}</p>
        </div>
        <ChevronRight className="h-5 w-5 text-muted" />
      </Link>

      <section>
        <h2 className="mb-3 text-lg font-bold">{t('studio.toolsTitle')}</h2>
        {results.isLoading ? <Skeleton className="h-40" /> : results.data ? <ToolsList tools={results.data.tools} /> : null}
      </section>
    </div>
  )
}
