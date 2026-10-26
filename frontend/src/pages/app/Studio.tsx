import { ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { Generator } from '@/components/generator'
import { PageHeader } from '@/components/layout'
import { PhotoWeek } from '@/components/photo-week'
import { Card, Skeleton, IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { AI_KIND_META } from '@/lib/icons'
import { useCampaign, useQuota, useResults } from '@/lib/queries'
import type { AiKind } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ToolsList } from '../Results'
import {
  CalendarStar as PCalendarStar, ChalkboardTeacher as PChalkboardTeacher, ChartLineUp as PChartLineUp, ClipboardText as PClipboardText,
  FrameCorners as PFrameCorners, Megaphone as PMegaphone, Package as PPackage,
} from '@phosphor-icons/react'
import type { AppIcon } from '@/components/ui/primitives'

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
  const { t, lang } = useT()
  const [params, setParams] = useSearchParams()
  const selected = (KINDS.find((k) => k.kind === params.get('kind'))?.kind ?? 'posts') as AiKind
  const current = KINDS.find((k) => k.kind === selected)!
  const quota = useQuota()
  const results = useResults()
  const camp = useCampaign()
  const festival = camp.data?.current?.festival ?? camp.data?.festival
  const tiles: { to: string; key: string; icon: AppIcon; color: string; params?: Record<string, string | number> }[] = [
    { to: '/app/campaign', key: 'campaign', icon: PMegaphone, color: 'var(--primary)' },
    { to: '/app/studio/posters', key: 'posters', icon: PFrameCorners, color: 'var(--pink)' },
    ...(festival && festival.days >= 0 ? [{ to: `/app/studio/pack?festival=${festival.id}`, key: 'pack', icon: PCalendarStar, color: 'var(--a-offers)', params: { f: festival.name[lang] || festival.name.en } }] : []),
    { to: '/app/month', key: 'month', icon: PChartLineUp, color: 'var(--accent)' },
    { to: '/app/packs', key: 'packs', icon: PPackage, color: 'var(--a-offers)' },
    { to: '/app/help', key: 'help', icon: PChalkboardTeacher, color: 'var(--a-repeat)' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('studio.title')}
        sub={t('studio.sub')}
        action={quota.data && <span className="mt-1 shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{t('studio.left', { left: quota.data.generate.left })}</span>}
      />

      <section>
        <h2 className="mb-3 font-bold">{t('studio.campaignTitle')}</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {tiles.map((x) => (
            <Link key={x.key} to={x.to} className="group">
              <Card className="h-full p-4 transition-[box-shadow,border-color] group-hover:border-primary/30 group-hover:shadow-pop">
                <IconTile icon={x.icon} color={x.color} size="md" />
                <p className="mt-3 font-bold leading-snug text-fg">{t(`studio.tiles.${x.key}.t`, x.params)}</p>
                <p className="text-xs text-muted">{t(`studio.tiles.${x.key}.d`)}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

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
