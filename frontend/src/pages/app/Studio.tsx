import { ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { Generator } from '@/components/generator'
import { PageHeader } from '@/components/layout'
import { PhotoWeek } from '@/components/photo-week'
import { Card, Skeleton, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { AI_KIND_META } from '@/lib/icons'
import { useQuota, useResults } from '@/lib/queries'
import type { AiKind } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ToolsList } from '../Results'
import { ClipboardText as PClipboardText } from '@phosphor-icons/react'

const KINDS: { kind: AiKind; optional?: boolean }[] = [
  { kind: 'posts' },
  { kind: 'replies', optional: true },
  { kind: 'offer' },
  { kind: 'followup' },
  { kind: 'caption' },
  { kind: 'reel' },
  { kind: 'description' },
  { kind: 'complaint' },
  { kind: 'profile', optional: true },
  { kind: 'plan', optional: true },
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
        action={quota.data && <span className="mt-1 shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{t('studio.left', { left: quota.data.generate.left })}</span>}
      />

      <PhotoWeek />

      <section>
        <h2 className="mb-3 font-bold">{t('studio.pick')}</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5" role="radiogroup">
          {KINDS.map(({ kind }) => {
            const on = kind === selected
            return (
              <button
                key={kind}
                role="radio"
                aria-checked={on}
                onClick={() => setParams({ kind }, { replace: true })}
                className={cn(
                  'flex flex-col items-start rounded-tile border bg-surface p-3.5 text-left transition-[border-color,box-shadow] duration-200',
                  on ? 'border-fg shadow-[0_0_0_1px_var(--fg)]' : 'border-line hover:border-line-strong',
                )}
              >
                <IconTile icon={AI_KIND_META[kind].icon} color={AI_KIND_META[kind].color} size="md" />
                <span className="mt-3 text-sm font-semibold leading-tight text-fg">{t(`studio.kinds.${kind}.t`)}</span>
                <span className="mt-0.5 text-xs text-muted">{t(`studio.kinds.${kind}.d`)}</span>
              </button>
            )
          })}
        </div>
      </section>

      <Card className="p-5 sm:p-6">
        <h2 className="mb-4 flex items-center gap-3 text-lg"><IconTile icon={AI_KIND_META[selected].icon} color={AI_KIND_META[selected].color} size="sm" />{t(`studio.kinds.${selected}.t`)}</h2>
        <Generator key={selected} kind={selected} source="studio" placeholder={t(`studio.kinds.${selected}.p`)} optional={current.optional} />
      </Card>

      <Link to="/app/content" className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card hover:border-primary/30">
        <IconTile icon={PClipboardText} tone="leaf" size="md" />
        <div className="flex-1">
          <p className="font-bold text-fg">{t('studio.contentTitle')}</p>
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
