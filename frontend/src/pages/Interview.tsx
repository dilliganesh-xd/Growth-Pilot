import { Lightbulb as PLightbulb } from '@phosphor-icons/react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, ListChecks, Pointer, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { changeLanguage, LanguageSwitcher, Logo, LogoMark, ThemeToggle } from '@/components/brand'
import { useErrorText } from '@/components/generator'
import { EASE, ErrorState, PageLoader } from '@/components/layout'
import { BeforeAfter, ChipCloud, GrowthChart } from '@/components/charts'
import { ScoreRing } from '@/components/score'
import { GlowRing } from '@/components/visual'
import { Button } from '@/components/ui/button'
import { Badge, ChoiceCard, IconTile, Input, Textarea } from '@/components/ui/primitives'
import { OPTION_META, QuestionArt } from '@/components/onboarding-art'
import { LanguageScreen, langPicked } from '@/components/journey'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { loadGuestAnswers, saveGuestAnswers } from '@/lib/onboarding'
import { queryClient, useMe } from '@/lib/queries'
import type { Lang, Question, Tr } from '@/lib/types'
import { cn } from '@/lib/utils'

interface InterviewData {
  questions: Question[]
  answers: Record<string, { values: string[]; text: string }>
  followup: { question: string; answer: string }
  completed: boolean
}
type Answer = { values: string[]; text: string }

/**
 * The assessment's 11 parts (personal details come at registration, so the questions start at part 2):
 * business information, category, stage, products & services, digital presence, challenges,
 * digital skill level, goals, learning interests, preferred language.
 */
const SECTIONS = ['business', 'category', 'stage', 'products', 'presence', 'challenges', 'skill', 'goals', 'interests'] as const
type Section = (typeof SECTIONS)[number]
const SECTION_OF: Record<string, Section> = {
  shop: 'business', city: 'business', segment: 'category', stage: 'stage', products: 'products', customers: 'products',
  channels: 'presence', enquiries: 'presence', posting: 'presence', google_profile: 'presence',
  order_value: 'products', monthly_customers: 'products',
  challenge: 'challenges', followup: 'challenges', offers: 'challenges', repeat: 'challenges',
  customer_list: 'challenges', reactivation: 'challenges', reviews: 'challenges',
  skill: 'skill', ai: 'skill', goal: 'goals', daily_time: 'goals', interests: 'interests',
}
/** A short "well done" screen only before these bigger parts, not between every part. */
const MILESTONE_BEFORE: Section[] = ['presence', 'skill', 'interests']
const TOTAL_PARTS = SECTIONS.length + 1


type Insight = 'ba' | 'helpers' | 'time'
type Interlude = { kind: 'note'; text: string } | { kind: 'milestone'; next: string } | { kind: 'insight'; which: Insight; minutes?: number } | null

/** Stimuler-style insight screens between chapters. Every number is real product fact or the owner's own answer. */
const INSIGHT_AFTER: Record<string, Insight> = { google_profile: 'ba', repeat: 'helpers', daily_time: 'time' }
const HELPER_KINDS = ['posts', 'replies', 'offer', 'followup', 'caption', 'reel', 'description', 'complaint', 'profile', 'plan'] as const

function InsightScreen({ which, minutes = 10 }: { which: Insight; minutes?: number }) {
  const { t, tl } = useT()
  if (which === 'ba') {
    return (
      <>
        <h1 className="text-[28px] leading-[1.15] text-pretty sm:text-[34px]">{t('ds.insight.baTitle')}</h1>
        <p className="mt-3 text-lg text-muted">{t('ds.insight.baSub')}</p>
        <div className="mt-8">
          <BeforeAfter
            beforeLabel={t('ds.insight.before')} afterLabel={t('ds.insight.after')}
            before={tl<string[]>('ds.insight.beforeItems')} after={tl<string[]>('ds.insight.afterItems')}
          />
        </div>
      </>
    )
  }
  if (which === 'helpers') {
    return (
      <div className="pt-6">
        <ChipCloud
          eyebrow={t('ds.insight.helpersEyebrow')} value={HELPER_KINDS.length} caption={t('ds.insight.helpersCaption')}
          chips={HELPER_KINDS.map((k) => t(`studio.kinds.${k}.t`))}
        />
      </div>
    )
  }
  // Hours a month at the owner's chosen minutes a day, cumulative by week.
  const perMonth = Math.round((minutes * 30) / 60 * 2) / 2
  const tags = tl<string[]>('ds.insight.timeTags')
  const points = [0, 1, 2, 3, 4].map((w) => ({
    value: Math.round((minutes * 7 * w) / 60 * 10) / 10,
    tag: w === 1 ? tags[1] : w === 4 ? tags[2] : undefined,
  }))
  return (
    <>
      <h1 className="text-[28px] leading-[1.15] text-pretty sm:text-[34px]">{t('ds.insight.timeTitle')}</h1>
      <div className="relative mt-8 overflow-hidden rounded-[28px] border border-primary/25 bg-surface p-5 shadow-pop">
        <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-[radial-gradient(closest-side,var(--bg-glow-1),transparent)]" aria-hidden />
        <GrowthChart
          className="relative pt-14"
          fan
          points={points}
          xLabels={tl<string[]>('ds.projLabels')}
          bubble={{ value: t('ds.insight.timeBubble', { h: perMonth }), label: t('ds.insight.timeSub', { m: minutes }) }}
        />
      </div>
      <p className="mt-5 text-[15px] text-muted">{t('ds.insight.timeNote')}</p>
    </>
  )
}

function slide(dir: number) {
  return {
    initial: { opacity: 0, x: dir * 48 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: dir * -48 },
    transition: { duration: 0.42, ease: EASE },
  }
}

/** Bottom action bar. Portalled to <body> so the sliding screen's transform can't unpin it. */
function BottomBar({ children }: { children: React.ReactNode }) {
  return createPortal(
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}
      className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pb-safe pt-6"
    >
      <div className="mx-auto max-w-xl px-4 pb-4">{children}</div>
    </motion.div>,
    document.body,
  )
}

function Analysing({ name }: { name: string }) {
  const { t, tl } = useT()
  const steps = tl<string[]>('interview.analysing')
  const [done, setDone] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setDone((d) => Math.min(d + 1, steps.length)), 800)
    return () => clearInterval(id)
  }, [steps.length])
  return (
    <motion.div {...slide(1)} className="mx-auto flex max-w-md flex-col items-center text-center">
      <GlowRing size={200} className="mt-6">
        <LogoMark className="h-16 w-16 animate-float" />
      </GlowRing>
      <h1 className="mt-8 text-[28px] text-balance">{t('interview.analysingTitle', { name })}</h1>
      <ul className="mt-7 w-full space-y-2.5 text-left">
        {steps.map((s, i) => (
          <li
            key={s}
            className={cn(
              'flex items-center gap-3 rounded-tile border px-4 py-3 text-[15px] font-semibold transition-all duration-500',
              i < done ? 'border-success/30 bg-success-soft text-fg' : i === done ? 'border-primary/40 bg-primary-soft text-fg' : 'border-line bg-surface text-subtle',
            )}
          >
            <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors', i < done ? 'bg-success text-white' : i === done ? 'bg-primary/20' : 'bg-surface-3')}>
              {i < done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i === done ? <span className="h-2 w-2 animate-pulse rounded-full bg-primary" /> : null}
            </span>
            {s}
          </li>
        ))}
      </ul>
    </motion.div>
  )
}

export default function Interview() {
  const { t, pick } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data: me, isLoading: meLoading } = useMe()
  // Questions come first, without an account: answers stay on the phone, the score shows, then the OTP saves them.
  const guest = !meLoading && !me
  const q = useQuery({
    queryKey: ['interview', guest ? 'guest' : 'me'],
    queryFn: async (): Promise<InterviewData> => {
      if (!guest) return api.get<InterviewData>('interview')
      const r = await api.get<{ questions: Question[] }>('onboarding/questions')
      return { questions: r.questions, answers: loadGuestAnswers(), followup: { question: '', answer: '' }, completed: false }
    },
    enabled: !meLoading,
    staleTime: Infinity,
  })

  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [cursor, setCursor] = useState<number | null>(null)
  const [dir, setDir] = useState(1)
  const [draft, setDraft] = useState<string[]>([])
  const [otherText, setOtherText] = useState('')
  const [phase, setPhase] = useState<'ask' | 'followup' | 'analysing'>('ask')
  const [interlude, setInterlude] = useState<Interlude>(null)
  // A guest picks their language on the first screen, before any question.
  const [langDone, setLangDone] = useState(langPicked)
  const [followupQ, setFollowupQ] = useState('')
  const [followupA, setFollowupA] = useState('')
  const [followupDone, setFollowupDone] = useState(false)
  const resumedToast = useRef(false)
  const advanceTimer = useRef<number>(0)

  const questions = useMemo(() => q.data?.questions ?? [], [q.data])
  const total = questions.length

  // Initialise from saved answers so owners can resume where they left off.
  useEffect(() => {
    if (!q.data || cursor !== null) return
    setAnswers(q.data.answers)
    const first = q.data.questions.findIndex((qq) => !q.data!.answers[qq.key])
    if (q.data.followup.question) {
      setFollowupQ(q.data.followup.question)
      setFollowupDone(!!q.data.followup.answer || q.data.completed)
    }
    if (first === -1 && guest) {
      // All answered on this phone already: show the score again.
      nav('/score', { replace: true })
      return
    }
    if (first === -1) {
      setCursor(q.data.questions.length)
      const needFollowup = !q.data.followup.answer && !q.data.completed
      setPhase(needFollowup ? 'followup' : 'ask')
      if (needFollowup && !q.data.followup.question) askFollowup.mutate()
    } else {
      setCursor(first)
      if (first > 0 && !resumedToast.current) {
        resumedToast.current = true
        toast(t('interview.resumed'))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, cursor, t])

  const current = cursor !== null && cursor < total ? questions[cursor] : null

  useEffect(() => {
    if (!current) return
    const existing = answers[current.key]
    setDraft(existing?.values ?? [])
    setOtherText(existing?.text ?? '')
    window.scrollTo({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.key])

  useEffect(() => () => clearTimeout(advanceTimer.current), [])

  const save = useMutation({
    mutationFn: async (v: { key: string } & Answer): Promise<{ reaction: Tr | null }> => {
      if (!guest) return api.post<{ reaction: Tr | null }>('interview/answer', v)
      saveGuestAnswers({ ...loadGuestAnswers(), [v.key]: { values: v.values, text: v.text } })
      const opts = questions.find((qq) => qq.key === v.key)?.options ?? []
      return { reaction: opts.find((o) => v.values.includes(o.value) && o.reaction)?.reaction ?? null }
    },
  })

  const askFollowup = useMutation({
    mutationFn: () => api.post<{ question: string }>('interview/followup'),
    onSuccess: (r) => setFollowupQ(r.question),
  })

  const complete = useMutation({
    mutationFn: () => api.post('interview/complete'),
    onSuccess: async (data) => {
      queryClient.setQueryData(['results'], data)
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      setTimeout(() => nav('/results?step=reveal', { replace: true }), 3400)
    },
    onError: (e) => {
      setPhase('ask')
      toast.error(errText(e))
    },
  })

  function nextIndex(after: number, nextAnswers: Record<string, Answer>) {
    for (let i = after + 1; i < total; i++) if (!nextAnswers[questions[i].key]) return i
    return total
  }

  async function submit(values: string[], text = '') {
    if (!current || cursor === null) return
    const payload = { key: current.key, values, text: values.includes('other') || current.kind === 'text' ? text : '' }
    try {
      const r = await save.mutateAsync(payload)
      const nextAnswers = { ...answers, [current.key]: { values, text: payload.text } }
      setAnswers(nextAnswers)
      if (current.key === 'language' && values[0]) changeLanguage(values[0] as Lang, !guest)
      if (current.key === 'challenge' && !followupQ && !guest) {
        // Ask the coach's follow-up right after the challenge question, in the background.
        askFollowup.mutate()
      }
      const nxt = nextIndex(cursor, nextAnswers)
      const nextQ = questions[nxt]
      setDir(1)
      const sectionOf = (k: string) => SECTION_OF[k] ?? 'goals'
      const insight = INSIGHT_AFTER[current.key]
      const nextSection = nextQ ? sectionOf(nextQ.key) : null
      if (r.reaction) setInterlude({ kind: 'note', text: pick(r.reaction) })
      else if (insight) setInterlude({ kind: 'insight', which: insight, minutes: current.key === 'daily_time' ? Number(values[0]) || 10 : undefined })
      else if (nextSection && nextSection !== sectionOf(current.key) && MILESTONE_BEFORE.includes(nextSection)) {
        setInterlude({ kind: 'milestone', next: t(`ds.sections.${nextSection}`) })
      }
      setCursor(nxt)
      if (nxt >= total) finishOrFollowup(nextAnswers)
    } catch (e) {
      toast.error(errText(e))
    }
  }

  function finishOrFollowup(nextAnswers: Record<string, Answer>) {
    if (questions.some((qq) => !nextAnswers[qq.key])) return
    // Guests: work out the score, show it, then ask for the OTP to save the report.
    if (guest) {
      setInterlude(null)
      setPhase('analysing')
      return void setTimeout(() => nav('/score', { replace: true }), 3400)
    }
    if (!followupDone) {
      setPhase('followup')
      if (!followupQ && !askFollowup.isPending) askFollowup.mutate()
    } else finish()
  }

  function finish() {
    setInterlude(null)
    setPhase('analysing')
    complete.mutate()
  }

  async function sendFollowup(skip: boolean) {
    if (!skip && followupA.trim()) await api.post('interview/followup/answer', { text: followupA.trim() }).catch(() => undefined)
    setFollowupDone(true)
    finish()
  }

  function back() {
    if (interlude) return setInterlude(null)
    if (cursor === null) return
    setDir(-1)
    if (phase === 'followup') {
      setPhase('ask')
      setCursor(total - 1)
      return
    }
    if (cursor > 0) setCursor(cursor - 1)
  }

  if (guest && !langDone) return <Shell><LanguageScreen onDone={() => setLangDone(true)} /></Shell>
  if (meLoading || q.isLoading || cursor === null) return <Shell><PageLoader /></Shell>
  if (q.isError) return <Shell><ErrorState onRetry={() => q.refetch()} /></Shell>
  if (q.data?.completed && phase !== 'analysing') return <Navigate to="/results" replace />

  const answeredCount = questions.filter((qq) => answers[qq.key]).length
  const multi = current?.kind === 'multi'
  const otherOpen = !!current && draft.includes('other') && current.allow_other_text
  const section = (current && SECTION_OF[current.key]) || 'goals'
  const text = current?.kind === 'text'
  const segments = SECTIONS.map((sk) => {
    if (phase === 'analysing' || phase === 'followup') return 1
    const qs = questions.filter((qq) => (SECTION_OF[qq.key] ?? 'goals') === sk)
    return qs.length ? qs.filter((qq) => answers[qq.key]).length / qs.length : 1
  })
  const screenKey = phase === 'analysing' ? 'analysing' : interlude ? `i-${interlude.kind}-${cursor}` : phase === 'followup' ? 'followup' : `q-${current?.key}`

  return (
    <Shell
      segments={segments}
      onBack={phase !== 'analysing' && (cursor > 0 || !!interlude || phase === 'followup') ? back : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'analysing' ? (
          <Analysing key={screenKey} name={me?.first_name || answers.shop?.text || ''} />
        ) : interlude?.kind === 'note' ? (
          <motion.div key={screenKey} {...slide(dir)} className="pt-6">
            <div className="relative overflow-hidden rounded-card border border-primary/30 bg-surface p-6 shadow-pop sm:p-8">
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl dark:bg-primary/25" aria-hidden />
              <IconTile icon={PLightbulb} tone="brand" size="lg" className="relative" />
              <p className="relative mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">{t('ds.coachNote')}</p>
              <p className="relative mt-2 font-display text-2xl font-semibold leading-snug text-fg text-pretty">{interlude.text}</p>
            </div>
            <BottomBar>
              <Button size="xl" block onClick={() => setInterlude(null)}>{t('common.continue')} <ArrowRight className="h-5 w-5" /></Button>
            </BottomBar>
          </motion.div>
        ) : interlude?.kind === 'insight' ? (
          <motion.div key={screenKey} {...slide(dir)} className="pb-40 pt-4">
            <InsightScreen which={interlude.which} minutes={interlude.minutes} />
            <BottomBar>
              <Button size="xl" block onClick={() => setInterlude(null)}>{t('common.continue')} <ArrowRight className="h-5 w-5" /></Button>
            </BottomBar>
          </motion.div>
        ) : interlude?.kind === 'milestone' ? (
          <motion.div key={screenKey} {...slide(dir)} className="flex flex-col items-center pt-10 text-center">
            <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}>
              <ScoreRing value={Math.round((answeredCount / total) * 100)} size={132} stroke={12} suffix="%" />
            </motion.div>
            <h1 className="mt-7 text-[30px]">{me?.first_name ? t('ds.milestoneTitle', { name: me.first_name }) : t('ds.milestoneTitleNoName')}</h1>
            <p className="mt-3 max-w-sm text-lg text-muted">{t('ds.milestoneBody', { done: answeredCount, total, next: interlude.next })}</p>
            <BottomBar>
              <Button size="xl" block onClick={() => setInterlude(null)}>{t('ds.keepGoing')} <ArrowRight className="h-5 w-5" /></Button>
            </BottomBar>
          </motion.div>
        ) : phase === 'followup' ? (
          <motion.div key={screenKey} {...slide(dir)} className="pb-40">
            <Badge tone="accent" className="px-3 py-1"><Sparkles className="h-3.5 w-3.5" /> {t('ds.followupEyebrow')}</Badge>
            {followupQ ? (
              <h1 className="mt-4 text-[26px] leading-[1.2] text-pretty sm:text-[32px]">{followupQ}</h1>
            ) : (
              <div className="mt-5 space-y-3"><div className="skeleton h-8 w-full rounded-xl" /><div className="skeleton h-8 w-2/3 rounded-xl" /></div>
            )}
            <form
              id="followup"
              className="mt-7"
              onSubmit={(e) => {
                e.preventDefault()
                sendFollowup(false)
              }}
            >
              <Textarea rows={4} autoFocus value={followupA} onChange={(e) => setFollowupA(e.target.value)} placeholder={t('interview.followupPlaceholder')} maxLength={300} disabled={!followupQ} />
            </form>
            <BottomBar>
              <div className="flex flex-col gap-2">
                <Button type="submit" form="followup" size="xl" block disabled={!followupA.trim()}>{t('ds.followupSend')} <ArrowRight className="h-5 w-5" /></Button>
                <button type="button" onClick={() => sendFollowup(true)} className="h-10 text-sm font-semibold text-muted hover:text-fg">{t('interview.followupSkip')}</button>
              </div>
            </BottomBar>
          </motion.div>
        ) : current ? (
          <motion.div key={screenKey} {...slide(dir)} className="pb-40">
            <QuestionArt qkey={current.key} className="mb-6" />
            <p className="label-mono text-primary" aria-live="polite">
              {t('interview.part', { n: SECTIONS.indexOf(section) + 2, total: TOTAL_PARTS })} · {t(`ds.sections.${section}`)}
            </p>
            <h1 className="mt-2.5 text-[26px] leading-[1.15] text-pretty sm:text-[32px]">{pick(current.text)}</h1>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[13px] font-medium text-muted">
              {multi ? <ListChecks className="h-4 w-4 text-primary" /> : <Pointer className="h-4 w-4 text-primary" />}
              {pick(current.hint) || (text ? t('interview.typeHere') : multi ? t('ds.pickMany') : t('ds.pickOne'))}
            </p>

            {text && (
              <form
                id="typed"
                className="mt-7"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (otherText.trim()) submit([], otherText.trim())
                }}
              >
                <Input autoFocus value={otherText} onChange={(e) => setOtherText(e.target.value)} placeholder={t(`interview.ph.${current.key}`, { defaultValue: t('interview.typeHere') })} maxLength={120} aria-label={pick(current.text)} />
                <BottomBar>
                  <Button type="submit" form="typed" size="xl" block disabled={!otherText.trim()} loading={save.isPending}>{t('common.continue')} <ArrowRight className="h-5 w-5" /></Button>
                </BottomBar>
              </form>
            )}

            <motion.div
              className="mt-7 space-y-2.5"
              role={multi ? 'group' : 'radiogroup'}
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045, delayChildren: 0.12 } } }}
            >
              {current.options.map((o, i) => {
                const selected = draft.includes(o.value)
                const meta = OPTION_META[current.key]?.[o.value]
                const icon = meta ? <meta.icon weight="fill" className="h-[22px] w-[22px]" /> : <span className="font-display text-[15px] font-bold">{String.fromCharCode(65 + i)}</span>
                return (
                  <motion.div key={o.value} variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } } }}>
                    <ChoiceCard
                      multi={multi}
                      selected={selected}
                      disabled={!o.is_open || save.isPending}
                      icon={icon}
                      accent={meta?.color}
                      hint={!o.is_open ? <Badge tone="sun">{t('common.soon')}</Badge> : undefined}
                      onClick={() => {
                        if (multi) {
                          setDraft((d) => (d.includes(o.value) ? d.filter((v) => v !== o.value) : [...d, o.value]))
                        } else if (o.value === 'other' && current.allow_other_text) {
                          setDraft(['other'])
                        } else {
                          setDraft([o.value])
                          // A short beat so the owner sees their choice land before the next screen.
                          clearTimeout(advanceTimer.current)
                          advanceTimer.current = window.setTimeout(() => submit([o.value]), 320)
                        }
                      }}
                    >
                      {pick(o.label)}
                    </ChoiceCard>
                  </motion.div>
                )
              })}
            </motion.div>
            {current.key === 'segment' && <p className="mt-4 text-sm text-muted">{t('interview.moreTypes')}</p>}
            {otherOpen && (
              <form
                id="other"
                className="mt-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!otherText.trim()) return
                  submit(multi ? draft : ['other'], otherText.trim())
                }}
              >
                <Input
                  autoFocus
                  // Bring the box above the bottom bar when it appears under a long option list.
                  ref={(el) => el?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                  value={otherText}
                  onChange={(e) => setOtherText(e.target.value)}
                  placeholder={t('interview.otherPlaceholder')}
                  maxLength={120}
                />
              </form>
            )}
            {(multi || otherOpen) && (
              <BottomBar>
                {otherOpen && !multi ? (
                  <Button type="submit" form="other" size="xl" block disabled={!otherText.trim()} loading={save.isPending}>{t('common.continue')} <ArrowRight className="h-5 w-5" /></Button>
                ) : (
                  <Button size="xl" block disabled={!draft.length || (otherOpen && !otherText.trim())} loading={save.isPending} onClick={() => submit(draft, otherText.trim())}>
                    {t('common.continue')} {draft.length > 0 && <span className="rounded-full bg-white/20 px-2 py-0.5 text-sm tabular">{draft.length}</span>}
                  </Button>
                )}
              </BottomBar>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Shell>
  )
}

/** Immersive frame: back, segmented chapter progress, language and theme. */
function Shell({ children, segments, onBack }: { children: React.ReactNode; segments?: number[]; onBack?: () => void }) {
  const { t } = useT()
  return (
    <div className="relative min-h-dvh bg-app">
      <header className="glass sticky top-0 z-30 pt-safe">
        <div className="mx-auto flex h-16 max-w-xl items-center gap-3 px-4">
          {onBack ? (
            <button onClick={onBack} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-2" aria-label={t('common.back')}>
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <Logo mark className="[&>span]:hidden sm:[&>span]:inline" />
          )}
          {segments ? (
            <div className="flex flex-1 gap-1.5" aria-hidden>
              {segments.map((fill, i) => (
                <div key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <motion.div className="h-full rounded-full bg-brand" initial={false} animate={{ width: `${fill * 100}%` }} transition={{ duration: 0.6, ease: EASE }} />
                </div>
              ))}
            </div>
          ) : <div className="flex-1" />}
          <LanguageSwitcher loggedIn compact />
          <ThemeToggle className="hidden sm:grid" />
        </div>
      </header>
      <main className="relative mx-auto max-w-xl px-4 pt-6 sm:pt-10">{children}</main>
    </div>
  )
}
