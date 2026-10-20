import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, ExternalLink, Lock, Megaphone, MessageSquareText,
  Settings2, ShoppingBag, Sparkles, Target,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { AreaBars, ScoreLabel, ScoreRing } from '@/components/score'
import { ShareScoreButton } from '@/components/share-score'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Card, Eyebrow } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { track, useResults } from '@/lib/queries'
import type { Results as R } from '@/lib/types'
import { cn } from '@/lib/utils'

const STEPS = ['profile', 'score', 'focus', 'ai', 'tools', 'plan', 'next'] as const
type Step = (typeof STEPS)[number]

function Profile({ data }: { data: R }) {
  const { t, pick } = useT()
  const p = data.profile
  const rows: [string, string | null | undefined][] = [
    [t('results.fields.business'), pick(p.segment)],
    [t('results.fields.location'), p.city],
    [t('results.fields.products'), p.products],
    [t('results.fields.customers'), p.customers],
    [t('results.fields.channels'), p.channels],
    [t('results.fields.strength'), p.strength ? t(`areas.${p.strength}`) : ''],
    [t('results.fields.weakness'), p.weakness ? t(`areas.${p.weakness}`) : ''],
    [t('results.fields.opportunity'), pick(p.opportunity)],
  ]
  return (
    <Card className="p-6 sm:p-8">
      <Eyebrow>{t('results.profileEyebrow')}</Eyebrow>
      <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t('results.profileTitle', { name: p.name })}</h1>
      <dl className="mt-6 divide-y divide-line">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(110px,40%)_1fr] gap-4 py-3.5">
            <dt className="text-sm font-semibold text-muted">{k}</dt>
            <dd className="font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function ScoreStep({ data }: { data: R }) {
  const { t } = useT()
  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{t('results.scoreTitle')}</h1>
      <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <ScoreRing value={data.score.overall} size={148} stroke={14} label={t('results.outOf')} />
        <div className="text-center sm:text-left">
          <ScoreLabel label={data.score.label} />
          <p className="mt-3 text-muted">{t('results.scoreNote')}</p>
          <div className="mt-4"><ShareScoreButton score={data.score} name={data.profile.name} /></div>
        </div>
      </div>
      <AreaBars areas={data.score.areas} className="mt-8" />
    </Card>
  )
}

function Focus({ data }: { data: R }) {
  const { t, pick } = useT()
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{t('results.focusTitle')}</h1>
        <p className="mt-2 text-muted">{t('results.focusSub')}</p>
      </div>
      <ol className="space-y-3">
        {data.focus.map((f, i) => (
          <li key={f.key}>
            <Card className="flex gap-4 p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
              <div>
                <h2 className="text-lg font-bold">{pick(f.title)}</h2>
                <p className="mt-1 text-muted">{pick(f.body)}</p>
                <Badge tone="muted" className="mt-2">{t(`areas.${f.area}`)}</Badge>
              </div>
            </Card>
          </li>
        ))}
      </ol>
      {data.avoid_ads && (
        <div className="flex gap-3 rounded-card border border-sun-100 bg-sun-50 p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sun-700" />
          <div>
            <p className="font-bold text-sun-700">{t('results.avoidTitle')}</p>
            <p className="mt-1 text-sun-700/90">{t('results.avoidBody')}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function AiStep() {
  const { t, tl } = useT()
  const icons = [Megaphone, ShoppingBag, Settings2, MessageSquareText]
  const groups = tl<{ t: string; items: string[] }[]>('results.aiGroups')
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{t('results.aiTitle')}</h1>
        <p className="mt-2 text-muted">{t('results.aiSub')}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {groups.map((g, i) => {
          const Icon = icons[i]
          return (
            <Card key={g.t} className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
                <h2 className="text-lg font-bold">{g.t}</h2>
              </div>
              <ul className="mt-3 space-y-1.5">
                {g.items.map((it) => (
                  <li key={it} className="flex items-center gap-2 text-body"><Check className="h-4 w-4 text-leaf-600" />{it}</li>
                ))}
              </ul>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

export function ToolsList({ tools }: { tools: R['tools'] }) {
  const { t, pick } = useT()
  return (
    <div className="space-y-3">
      {tools.map((tool) => (
        <Card key={tool.name} className={cn('p-5', tool.status === 'later' && 'border-sun-100 bg-sun-50/40')}>
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-lg font-bold">{tool.name}</h3>
            <Badge tone={tool.status === 'later' ? 'sun' : 'leaf'}>{tool.status === 'later' ? t('results.later') : t('results.startNow')}</Badge>
          </div>
          <p className="mt-1 text-sm"><span className="font-semibold text-brand-700">{t('results.bestFor')}</span> <span className="text-body">{pick(tool.best_for)}</span></p>
          <p className="mt-1 text-muted">{pick(tool.description)}</p>
          {tool.url && tool.status !== 'later' && (
            <a href={tool.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex h-9 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
              {tool.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </Card>
      ))}
    </div>
  )
}

function ToolsStep({ data }: { data: R }) {
  const { t } = useT()
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{t('results.toolsTitle')}</h1>
        <p className="mt-2 text-muted">{t('results.toolsSub')}</p>
      </div>
      <ToolsList tools={data.tools} />
    </div>
  )
}

function PlanStep({ data }: { data: R }) {
  const { t, pick } = useT()
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{t('results.planTitle')}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {data.plan.weeks.map((w) => (
          <Card key={w.number} className="p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-leaf-600">{t('common.week', { n: w.number })}</p>
            <p className="mt-1 font-bold leading-snug text-ink">{pick(w.title)}</p>
          </Card>
        ))}
      </div>
      <div>
        <h2 className="mb-3 text-lg font-bold">{t('results.planLessons')}</h2>
        <Card className="divide-y divide-line">
          {data.plan.lessons.map((l) => (
            <div key={l.slug} className="flex items-center gap-3 px-5 py-3.5">
              <span className="w-6 text-sm font-bold text-subtle">{l.order}</span>
              <span className="flex-1 font-semibold text-ink">{pick(l.title)}</span>
              {l.locked ? (
                <Badge tone="brand"><Lock className="h-3 w-3" />{t(`tiers.${l.min_tier}`)}</Badge>
              ) : (
                <Badge tone="leaf">{t('common.free')}</Badge>
              )}
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

function NextStep({ data }: { data: R }) {
  const { t, tl, pick } = useT()
  const free = data.arm === 'free_first'
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-2xl bg-leaf-50 px-4 py-3 font-semibold text-leaf-700">
        <CheckCircle2 className="h-5 w-5 shrink-0" /> {t('results.nextDone')}
      </div>
      <Card className="overflow-hidden border-2 border-brand-600 p-0">
        <div className="p-6 sm:p-8">
          <Eyebrow>{free ? t('results.freeEyebrow') : t('results.nextEyebrow')}</Eyebrow>
          <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t('results.challengeTitle')}</h1>
          <p className="mt-2 text-muted">{t('results.challengeBody')}</p>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {tl<string[]>('results.challengeGets').map((g) => (
              <li key={g} className="flex items-center gap-2 font-medium text-ink"><Sparkles className="h-4 w-4 text-leaf-600" />{g}</li>
            ))}
          </ul>
        </div>
        <ol className="divide-y divide-line border-t border-line bg-canvas/60">
          {data.challenge_days.map((d) => (
            <li key={d.day} className="flex items-center gap-3 px-6 py-3">
              <span className="w-16 shrink-0 rounded-full bg-brand-50 py-1 text-center text-xs font-bold text-brand-700">{t('common.day', { n: d.day })}</span>
              <span className="font-medium text-ink">{pick(d.title)}</span>
            </li>
          ))}
        </ol>
      </Card>
      <p className="text-center text-sm text-muted">{t('results.tenMin')}</p>
    </div>
  )
}

export default function Results() {
  const { t } = useT()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data, isLoading, isError, refetch } = useResults()
  const step = (STEPS.includes(params.get('step') as Step) ? params.get('step') : 'profile') as Step
  const idx = STEPS.indexOf(step)
  const activePill = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    track('results_step', { step })
    activePill.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [step])

  if (isLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (isError || !data) return <FlowLayout><ErrorState onRetry={() => refetch()} /></FlowLayout>

  const go = (i: number) => setParams({ step: STEPS[Math.max(0, Math.min(STEPS.length - 1, i))] })
  const isLast = idx === STEPS.length - 1
  const free = data.arm === 'free_first'

  return (
    <FlowLayout progress={((idx + 1) / STEPS.length) * 100}>
      <nav className="scrollbar-none -mx-4 mb-6 flex gap-1.5 overflow-x-auto px-4 sm:justify-center" aria-label="Results steps">
        {STEPS.map((s, i) => (
          <button
            key={s}
            ref={i === idx ? activePill : undefined}
            onClick={() => go(i)}
            aria-current={i === idx ? 'step' : undefined}
            className={cn(
              'h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold transition-colors',
              i === idx ? 'bg-brand-600 text-white' : i < idx ? 'bg-leaf-50 text-leaf-700' : 'text-muted hover:bg-white',
            )}
          >
            {t(`results.steps.${s}`)}
          </button>
        ))}
      </nav>

      <div key={step} className="animate-fade-up pb-28">
        {step === 'profile' && <Profile data={data} />}
        {step === 'score' && <ScoreStep data={data} />}
        {step === 'focus' && <Focus data={data} />}
        {step === 'ai' && <AiStep />}
        {step === 'tools' && <ToolsStep data={data} />}
        {step === 'plan' && <PlanStep data={data} />}
        {step === 'next' && <NextStep data={data} />}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line/70 bg-white/90 pb-safe backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          {idx > 0 && (
            <Button variant="secondary" size="lg" className="shrink-0" onClick={() => go(idx - 1)} aria-label={t('common.back')}>
              <ArrowLeft className="h-5 w-5" /> <span className="hidden sm:inline">{t('common.back')}</span>
            </Button>
          )}
          {!isLast ? (
            <Button size="lg" block onClick={() => go(idx + 1)}>
              {STEPS[idx + 1] === 'next' ? t('results.steps.next') : `${t('common.next')}: ${t(`results.steps.${STEPS[idx + 1]}`)}`}
              <ArrowRight className="h-5 w-5" />
            </Button>
          ) : free ? (
            <ButtonLink to="/app/challenge" size="lg" variant="success" block>
              <Target className="h-5 w-5" /> {t('results.ctaFree')}
            </ButtonLink>
          ) : (
            <div className="flex w-full flex-col gap-1.5">
              <ButtonLink to="/plans" size="lg" block>{t('results.ctaPaywall')} <ArrowRight className="h-5 w-5" /></ButtonLink>
              <button onClick={() => nav('/app')} className="h-9 text-sm font-semibold text-muted hover:text-brand-700">{t('results.notNow')}</button>
            </div>
          )}
        </div>
      </div>
    </FlowLayout>
  )
}
