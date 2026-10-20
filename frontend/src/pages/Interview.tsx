import { useMutation, useQuery } from '@tanstack/react-query'
import { Check, Pencil, SendHorizonal } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge, Chip, Input } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useMe } from '@/lib/queries'
import type { Question, Tr } from '@/lib/types'
import { cn } from '@/lib/utils'

interface InterviewData {
  questions: Question[]
  answers: Record<string, { values: string[]; text: string }>
  followup: { question: string; answer: string }
  completed: boolean
}
type Answer = { values: string[]; text: string }

function CoachBubble({ children, typing }: { children?: React.ReactNode; typing?: boolean }) {
  return (
    <div className="flex animate-fade-up items-end gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white" aria-hidden>IG</span>
      <div className="max-w-[85%] rounded-3xl rounded-bl-md border border-line/70 bg-white px-4 py-3 text-[16px] font-medium text-ink shadow-card">
        {typing ? (
          <span className="flex h-6 items-center gap-1" aria-label="typing">
            {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-typing rounded-full bg-brand-300" style={{ animationDelay: `${i * 0.15}s` }} />)}
          </span>
        ) : children}
      </div>
    </div>
  )
}

function UserBubble({ children, onEdit, editLabel }: { children: React.ReactNode; onEdit?: () => void; editLabel: string }) {
  return (
    <div className="group flex animate-fade-up items-center justify-end gap-2">
      {onEdit && (
        <button onClick={onEdit} className="grid h-9 w-9 place-items-center rounded-full text-subtle opacity-70 hover:bg-white hover:text-brand-600 group-hover:opacity-100" aria-label={editLabel}>
          <Pencil className="h-4 w-4" />
        </button>
      )}
      <div className="max-w-[80%] rounded-3xl rounded-br-md bg-brand-600 px-4 py-3 text-[16px] font-semibold text-white shadow-raised">{children}</div>
    </div>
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
    <div className="mx-auto max-w-md animate-pop rounded-card border border-line bg-white p-7 shadow-pop">
      <h2 className="text-2xl font-extrabold">{t('interview.analysingTitle', { name })}</h2>
      <ul className="mt-6 space-y-4">
        {steps.map((s, i) => (
          <li key={s} className={cn('flex items-center gap-3 text-[16px] font-semibold transition-colors', i < done ? 'text-ink' : i === done ? 'text-body' : 'text-subtle')}>
            <span className={cn('grid h-7 w-7 place-items-center rounded-full border-2 transition-colors', i < done ? 'border-leaf-600 bg-leaf-600 text-white' : i === done ? 'border-brand-500' : 'border-line')}>
              {i < done ? <Check className="h-4 w-4" strokeWidth={3} /> : i === done ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand-500" /> : null}
            </span>
            {s}
          </li>
        ))}
      </ul>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-brand-50">
        <div className="h-full rounded-full bg-gradient-to-r from-leaf-500 to-brand-600 transition-[width] duration-700" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
    </div>
  )
}

export default function Interview() {
  const { t, pick } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const { data: me } = useMe()
  const q = useQuery({ queryKey: ['interview'], queryFn: () => api.get<InterviewData>('interview'), staleTime: Infinity })

  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [reactions, setReactions] = useState<Record<string, Tr>>({})
  const [cursor, setCursor] = useState<number | null>(null)
  const [typing, setTyping] = useState(true)
  const [draft, setDraft] = useState<string[]>([])
  const [otherText, setOtherText] = useState('')
  const [phase, setPhase] = useState<'ask' | 'followup' | 'analysing'>('ask')
  const [followupQ, setFollowupQ] = useState('')
  const [followupA, setFollowupA] = useState('')
  const [followupDone, setFollowupDone] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const resumedToast = useRef(false)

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
    setTyping(true)
    const existing = answers[current.key]
    setDraft(existing?.values ?? [])
    setOtherText(existing?.text ?? '')
    const id = setTimeout(() => setTyping(false), 650)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.key])

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [cursor, typing, phase, followupQ, draft.includes('other')])

  const save = useMutation({
    mutationFn: (v: { key: string } & Answer) => api.post<{ reaction: Tr | null }>('interview/answer', v),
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
      setTimeout(() => nav('/results', { replace: true }), 3400)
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
    if (!current) return
    const payload = { key: current.key, values, text: values.includes('other') ? text : '' }
    try {
      const r = await save.mutateAsync(payload)
      const nextAnswers = { ...answers, [current.key]: { values, text: payload.text } }
      setAnswers(nextAnswers)
      if (r.reaction) setReactions((m) => ({ ...m, [current.key]: r.reaction! }))
      else setReactions((m) => {
        const copy = { ...m }
        delete copy[current.key]
        return copy
      })
      const nxt = nextIndex(cursor!, nextAnswers)
      setCursor(nxt)
      if (current.key === 'challenge' && !followupQ) {
        // Ask the coach's follow-up right after the challenge question, in the background.
        askFollowup.mutate()
      }
      if (nxt >= total) finishOrFollowup(nextAnswers)
    } catch (e) {
      toast.error(errText(e))
    }
  }

  function finishOrFollowup(nextAnswers: Record<string, Answer>) {
    if (questions.some((qq) => !nextAnswers[qq.key])) return
    if (!followupDone) {
      setPhase('followup')
      if (!followupQ && !askFollowup.isPending) askFollowup.mutate()
    } else finish()
  }

  function finish() {
    setPhase('analysing')
    complete.mutate()
  }

  async function sendFollowup(skip: boolean) {
    if (!skip && followupA.trim()) await api.post('interview/followup/answer', { text: followupA.trim() }).catch(() => undefined)
    setFollowupDone(true)
    finish()
  }

  if (q.isLoading || cursor === null) return <FlowLayout><PageLoader /></FlowLayout>
  if (q.isError) return <FlowLayout><ErrorState onRetry={() => q.refetch()} /></FlowLayout>
  if (q.data?.completed && phase !== 'analysing') return <Navigate to="/results" replace />

  const answeredCount = questions.filter((qq) => answers[qq.key]).length
  const progress = phase === 'analysing' ? 100 : Math.round((answeredCount / Math.max(total, 1)) * 100)
  const history = questions.slice(0, Math.min(cursor, total)).filter((qq) => answers[qq.key])

  function answerLabel(qq: Question) {
    const a = answers[qq.key]
    if (!a) return ''
    const labels = a.values.filter((v) => v !== 'other').map((v) => pick(qq.options.find((o) => o.value === v)?.label))
    if (a.text) labels.push(a.text)
    return labels.join(', ')
  }

  if (phase === 'analysing') {
    return (
      <FlowLayout progress={100}>
        <div className="pt-6"><Analysing name={me?.first_name ?? ''} /></div>
      </FlowLayout>
    )
  }

  return (
    <FlowLayout progress={progress}>
      <div className="mx-auto max-w-xl">
        <p className="mb-5 text-sm font-bold uppercase tracking-wider text-leaf-600" aria-live="polite">
          {t('interview.progress', { n: Math.min(answeredCount + 1, total), total })}
        </p>

        <div className="space-y-4">
          {history.map((qq) => (
            <div key={qq.key} className="space-y-3">
              <CoachBubble>{pick(qq.text)}</CoachBubble>
              <UserBubble editLabel={t('common.change')} onEdit={phase === 'ask' ? () => setCursor(questions.indexOf(qq)) : undefined}>
                {answerLabel(qq)}
              </UserBubble>
              {reactions[qq.key] && <CoachBubble>{pick(reactions[qq.key])}</CoachBubble>}
            </div>
          ))}

          {current && phase === 'ask' && (
            <div className="space-y-4" key={current.key}>
              <CoachBubble typing={typing}>{pick(current.text)}</CoachBubble>
              {!typing && (
                <div className="animate-fade-up space-y-3 pl-11">
                  <div className="flex flex-wrap gap-2.5" role={current.kind === 'multi' ? 'group' : 'radiogroup'}>
                    {current.options.map((o) => {
                      const selected = draft.includes(o.value)
                      return (
                        <Chip
                          key={o.value}
                          multi={current.kind === 'multi'}
                          selected={selected}
                          disabled={!o.is_open || save.isPending}
                          trailing={!o.is_open ? <Badge tone="sun">{t('common.soon')}</Badge> : undefined}
                          onClick={() => {
                            if (current.kind === 'multi') {
                              setDraft((d) => (d.includes(o.value) ? d.filter((v) => v !== o.value) : [...d, o.value]))
                            } else if (o.value === 'other' && current.allow_other_text) {
                              setDraft(['other'])
                            } else {
                              setDraft([o.value])
                              submit([o.value])
                            }
                          }}
                        >
                          {pick(o.label)}
                        </Chip>
                      )
                    })}
                  </div>
                  {current.key === 'segment' && <p className="text-sm text-muted">{t('interview.moreTypes')}</p>}
                  {current.kind === 'multi' && (
                    <div className="flex items-center gap-3 pt-1">
                      <Button disabled={!draft.length} loading={save.isPending} onClick={() => submit(draft)}>{t('common.continue')}</Button>
                      <span className="text-sm text-muted">{t('interview.multiHint')}</span>
                    </div>
                  )}
                  {draft.includes('other') && current.kind !== 'multi' && (
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (otherText.trim()) submit(['other'], otherText.trim())
                      }}
                    >
                      <Input autoFocus value={otherText} onChange={(e) => setOtherText(e.target.value)} placeholder={t('interview.otherPlaceholder')} maxLength={120} />
                      <Button type="submit" size="icon" className="h-13 w-13 shrink-0" disabled={!otherText.trim()} loading={save.isPending} aria-label={t('common.continue')}>
                        <SendHorizonal className="h-5 w-5" />
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {phase === 'followup' && (
            <div className="space-y-3">
              <CoachBubble typing={!followupQ}>{followupQ}</CoachBubble>
              {followupQ && (
                <form
                  className="animate-fade-up space-y-3 pl-11"
                  onSubmit={(e) => {
                    e.preventDefault()
                    sendFollowup(false)
                  }}
                >
                  <div className="flex gap-2">
                    <Input autoFocus value={followupA} onChange={(e) => setFollowupA(e.target.value)} placeholder={t('interview.followupPlaceholder')} maxLength={300} />
                    <Button type="submit" size="icon" className="h-13 w-13 shrink-0" disabled={!followupA.trim()} aria-label={t('common.continue')}>
                      <SendHorizonal className="h-5 w-5" />
                    </Button>
                  </div>
                  <button type="button" onClick={() => sendFollowup(true)} className="h-10 rounded-full px-2 text-sm font-semibold text-muted hover:text-brand-700">
                    {t('interview.followupSkip')}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
        <div ref={bottom} className="h-24" />
      </div>
    </FlowLayout>
  )
}
