import { CalendarCheck as PCalendar, ChartLineUp as PChart, Megaphone as PMegaphone } from '@phosphor-icons/react'
import { useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { ComingSoonTools, StudioHeader, StudioSection, ToolList } from '@/components/studios'
import { WriterTabs } from '@/components/writer-tabs'
import { useT } from '@/i18n'
import { useQuota, useResults } from '@/lib/queries'
import { ProgressTracker } from '@/components/opportunity'
import { WeekNumbersCard } from '@/components/journey'
import { CheckinCard, WeekList, useWeekPlan } from '@/components/week-plan'
import type { AiKind } from '@/lib/types'

/** The AI writers that belong to marketing. */
const KINDS: { kind: AiKind; optional?: boolean }[] = [
  { kind: 'offer' }, { kind: 'followup' }, { kind: 'profile', optional: true }, { kind: 'replies', optional: true },
  { kind: 'plan', optional: true }, { kind: 'complaint' },
]

/**
 * AI Marketing Studio: plan what to post and when, run campaigns and offers, and see what worked.
 * Planning tools open their own screen; messages are written right here.
 */
export default function Marketing() {
  const { t } = useT()
  const quota = useQuota()
  const results = useResults()
  const week = useWeekPlan()
  const [params, setParams] = useSearchParams()
  const selected = (KINDS.find((k) => k.kind === params.get('kind'))?.kind ?? 'offer') as AiKind
  const current = KINDS.find((k) => k.kind === selected)!
  // A weekly-plan task opens the tool it needs: jump to the writer (?kind=) or the numbers card (#numbers) once the page has settled.
  const location = useLocation()
  const writerRef = useRef<HTMLDivElement>(null)
  const jumped = useRef(false)
  const wantsJump = location.hash === '#numbers' || params.has('kind')
  useEffect(() => {
    if (jumped.current || !wantsJump || week.isLoading || results.isLoading) return
    const target = location.hash === '#numbers' ? document.getElementById('numbers') : writerRef.current
    if (!target) return
    const id = window.setTimeout(() => {
      jumped.current = true
      target.scrollIntoView({ block: 'start' })
    }, 150)
    return () => window.clearTimeout(id)
  }, [wantsJump, location.hash, week.isLoading, results.isLoading])

  return (
    <div className="space-y-8 pb-6">
      <StudioHeader studio="marketing" right={quota.data && (
        <span className="mt-1 shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{t('studio.left', { left: quota.data.generate.left })}</span>
      )} />

      {week.data && (
        <StudioSection title={t('wplan.weekTitle')} sub={t('wplan.weekSub')}>
          <WeekList plan={week.data} intro />
        </StudioSection>
      )}

      <CheckinCard />

      <StudioSection title={t('ds.sec.progress')} sub={t('opp.progress.sub')}>
        <div className="space-y-3">
          <div id="numbers" className="scroll-mt-24"><WeekNumbersCard always /></div>
          {results.data?.progress && <ProgressTracker progress={results.data.progress} />}
        </div>
      </StudioSection>

      <StudioSection title={t('studios.planTitle')} sub={t('studios.planSub')}>
        <ToolList studio="marketing" items={[
          { key: 'calendar', icon: PCalendar, color: '#1F9D55', to: '/app/content' },
          { key: 'campaign', icon: PMegaphone, color: '#2563EB', to: '/app/campaign' },
          { key: 'insights', icon: PChart, color: '#8B5CF6', to: '/app/month' },
        ]} />
      </StudioSection>

      <div ref={writerRef} className="scroll-mt-24">
      <StudioSection title={t('studios.writeTitle')} sub={t('studios.writeSubMarketing')}>
        <WriterTabs kinds={KINDS.map((k) => k.kind)} selected={selected} onSelect={(kind) => setParams({ kind }, { replace: true })} source="marketing" optional={current.optional} />
      </StudioSection>
      </div>

      <ComingSoonTools />
    </div>
  )
}
