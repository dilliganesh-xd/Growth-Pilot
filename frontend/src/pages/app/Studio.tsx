import { CalendarBlank as PCalendar, CalendarStar as PCalendarStar, FrameCorners as PFrame, IdentificationBadge as PBadge, Megaphone as PMegaphone, VideoCamera as PVideo } from '@phosphor-icons/react'
import { ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { StudioHeader, StudioSection, ToolList } from '@/components/studios'
import { WriterTabs } from '@/components/writer-tabs'
import { AllowanceBar, PlanLocked } from '@/components/allowance'
import { useT } from '@/i18n'
import { useCampaign, useQuota } from '@/lib/queries'
import type { AiKind } from '@/lib/types'

/** The AI writers that belong to creating content. */
const KINDS: AiKind[] = ['posts', 'caption', 'offer', 'followup', 'replies', 'reel', 'description']

/**
 * AI Creative Studio: make content any day, beyond the daily plan. Pictures and videos open their own
 * screen; words are written right here.
 */
export default function Studio() {
  const { t } = useT()
  const quota = useQuota()
  const camp = useCampaign()
  const festival = camp.data?.current?.festival ?? camp.data?.festival
  const [params, setParams] = useSearchParams()
  const selected = (KINDS.find((k) => k === params.get('kind')) ?? 'posts') as AiKind

  return (
    <div className="space-y-8 pb-6">
      <StudioHeader studio="creative" right={quota.data && (
        <span className="mt-1 shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{t('studio.left', { left: quota.data.generate.left })}</span>
      )} />
      <PlanLocked />
      <AllowanceBar />

      <StudioSection title={t('studios.makeTitle')} sub={t('studios.makeSub')}>
        <ToolList studio="creative" items={[
          { key: 'ad', icon: PMegaphone, color: '#5B3FD6', to: '/app/ads/new' },
          { key: 'posters', icon: PFrame, color: '#D6336C', to: '/app/studio/posters' },
          { key: 'videos', icon: PVideo, color: '#0E9384', to: '/app/studio/video' },
          { key: 'festival', icon: PCalendarStar, color: '#E07A1F', to: festival && festival.days >= 0 ? `/app/studio/pack?festival=${festival.id}` : '/app/packs' },
          { key: 'calendar', icon: PCalendar, color: '#2563EB', to: '/app/calendar' },
        ]} />
      </StudioSection>

      <StudioSection title={t('studios.writeTitle')} sub={t('studios.writeSubCreative')}>
        <WriterTabs kinds={KINDS} selected={selected} onSelect={(kind) => setParams({ kind }, { replace: true })} source="studio" />
      </StudioSection>

      <Link to="/app/me#brand" className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[14px] text-fg transition-colors hover:bg-surface-2">
        <PBadge weight="fill" className="h-5 w-5 shrink-0 text-success" />
        <span className="min-w-0 flex-1">{t('studios.brandLink')}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
      </Link>
    </div>
  )
}
