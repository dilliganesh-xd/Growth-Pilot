import { useQueryClient } from '@tanstack/react-query'
import { Check, Copy, MessageCircle, SendHorizonal, Sparkles, Trash2 } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageLoader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api, ApiError, streamPost } from '@/lib/api'
import { useCoach, useMe, type CoachMessage } from '@/lib/queries'
import type { Quota } from '@/lib/types'
import { cn, copyText, shareOnWhatsApp } from '@/lib/utils'

/** Minimal, safe formatting: line breaks and **bold**. No HTML injection. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i, arr) => (
        <Fragment key={i}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith('**') && part.endsWith('**') ? <strong key={j} className="font-bold">{part.slice(2, -2)}</strong> : <Fragment key={j}>{part}</Fragment>,
          )}
          {i < arr.length - 1 && <br />}
        </Fragment>
      ))}
    </>
  )
}

function MessageActions({ text }: { text: string }) {
  const { t } = useT()
  const [copied, setCopied] = useState(false)
  return (
    <div className="mt-1.5 flex gap-1 pl-1">
      <button
        onClick={async () => {
          if (await copyText(text)) {
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }
        }}
        className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-muted hover:bg-white hover:text-brand-700"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-leaf-600" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? t('common.copied') : t('common.copy')}
      </button>
      <button onClick={() => shareOnWhatsApp(text)} className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-muted hover:bg-white hover:text-[#1F9D55]">
        <MessageCircle className="h-3.5 w-3.5" /> {t('common.whatsapp')}
      </button>
    </div>
  )
}

export default function Coach() {
  const { t, tl } = useT()
  const errText = useErrorText()
  const qc = useQueryClient()
  const { data: me } = useMe()
  const { data, isLoading, isError, refetch } = useCoach()
  const [messages, setMessages] = useState<CoachMessage[]>([])
  const [quota, setQuota] = useState<Quota | null>(null)
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (data) {
      setMessages(data.messages)
      setQuota(data.quota)
    }
  }, [data])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  useEffect(() => () => abortRef.current?.abort(), [])

  async function send(text: string) {
    const msg = text.trim()
    if (!msg || streaming) return
    if (quota && quota.left <= 0) return
    setInput('')
    setStreaming(true)
    const assistantId = `a-${Date.now()}`
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', content: msg }, { id: assistantId, role: 'assistant', content: '' }])
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      await streamPost(
        'coach/send',
        { message: msg },
        (event, payload) => {
          if (event === 'delta') {
            setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: x.content + String(payload.text ?? '') } : x)))
          } else if (event === 'done') {
            if (payload.quota) setQuota(payload.quota as Quota)
          } else if (event === 'error') {
            setMessages((m) => m.map((x) => (x.id === assistantId ? { ...x, content: t('coach.error') } : x)))
          }
        },
        ctrl.signal,
      )
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== assistantId))
      if (e instanceof ApiError && e.code === 'limit_reached') setQuota((e.data.quota as Quota) ?? { limit: 0, used: 0, left: 0 })
      toast.error(errText(e))
      setInput(msg)
    } finally {
      setStreaming(false)
      qc.invalidateQueries({ queryKey: ['coach'] })
      inputRef.current?.focus()
    }
  }

  async function clear() {
    await api.del('coach').catch(() => undefined)
    setMessages([])
    setConfirmClear(false)
    qc.invalidateQueries({ queryKey: ['coach'] })
  }

  if (isLoading) return <PageLoader />
  if (isError) return <ErrorState onRetry={() => refetch()} />

  const suggestions = tl<string[]>('coach.suggestions')
  const limitHit = !!quota && quota.left <= 0
  const lastIsAssistant = messages.length > 0 && messages[messages.length - 1].role === 'assistant' && !streaming

  return (
    <div className="-mx-4 flex h-[calc(100dvh-4rem-4rem-env(safe-area-inset-bottom))] flex-col md:h-[calc(100dvh-4rem)]">
      <div className="flex items-center justify-between gap-3 border-b border-line/60 bg-white/70 px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold">{t('coach.title')}</h1>
          <p className="truncate text-xs text-muted">{t('coach.remember')}</p>
        </div>
        <div className="flex items-center gap-2">
          {quota && <span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', limitHit ? 'bg-sun-50 text-sun-700' : 'bg-brand-50 text-brand-700')}>{t('coach.left', { left: quota.left, limit: quota.limit })}</span>}
          {messages.length > 0 && (
            <button onClick={() => setConfirmClear(true)} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-canvas" aria-label={t('coach.clear')}>
              <Trash2 className="h-4.5 w-4.5" />
            </button>
          )}
        </div>
      </div>

      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto max-w-md pt-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-brand-600 text-white shadow-raised"><Sparkles className="h-8 w-8" /></span>
            <h2 className="mt-4 text-xl font-extrabold">{t('coach.emptyTitle', { name: me?.first_name ?? '' })}</h2>
            <p className="mt-1 text-muted">{t('coach.emptyBody')}</p>
          </div>
        )}
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-line rounded-3xl rounded-br-md bg-brand-600 px-4 py-3 text-[16px] text-white">{m.content}</div>
            </div>
          ) : (
            <div key={m.id} className="flex items-start gap-2.5">
              <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-700 text-[11px] font-bold text-white" aria-hidden>IG</span>
              <div className="max-w-[85%]">
                <div className="rounded-3xl rounded-tl-md border border-line/70 bg-white px-4 py-3 text-[16px] leading-relaxed text-ink shadow-card">
                  {m.content ? <Rich text={m.content} /> : (
                    <span className="flex h-6 items-center gap-1" aria-label={t('coach.thinking')}>
                      {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-typing rounded-full bg-brand-300" style={{ animationDelay: `${i * 0.15}s` }} />)}
                    </span>
                  )}
                </div>
                {m.content && !(streaming && m.id === messages[messages.length - 1].id) && <MessageActions text={m.content} />}
              </div>
            </div>
          ),
        )}
      </div>

      <div className="border-t border-line/70 bg-white px-4 pb-3 pt-2">
        {(messages.length === 0 || lastIsAssistant) && !limitHit && (
          <div className="scrollbar-none -mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)} disabled={streaming} className="h-10 shrink-0 rounded-full border border-line bg-white px-3.5 text-sm font-medium text-ink hover:border-brand-300 hover:bg-brand-50">
                {s}
              </button>
            ))}
          </div>
        )}
        {limitHit ? (
          <div className="rounded-2xl bg-sun-50 p-3 text-sm text-sun-700">
            {t('coach.limitReached')}{' '}
            {me?.tier !== 'growth' && <Link to="/plans" className="font-bold underline">{t('coach.upgrade')}</Link>}
          </div>
        ) : (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) {
                  e.preventDefault()
                  send(input)
                }
              }}
              placeholder={t('coach.placeholder')}
              aria-label={t('coach.placeholder')}
              maxLength={2000}
              className="max-h-36 min-h-12 flex-1 resize-none rounded-3xl border-2 border-line bg-canvas px-4 py-2.5 text-base text-ink placeholder:text-subtle focus:border-brand-500 focus:bg-white focus:outline-none"
              style={{ fieldSizing: 'content' } as React.CSSProperties}
            />
            <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={!input.trim() || streaming} loading={streaming} aria-label={t('coach.send')}>
              {!streaming && <SendHorizonal className="h-5 w-5" />}
            </Button>
          </form>
        )}
      </div>

      <Sheet open={confirmClear} onOpenChange={setConfirmClear} title={t('coach.clear')} description={t('coach.clearConfirm')}>
        <div className="flex gap-2">
          <Button variant="secondary" block onClick={() => setConfirmClear(false)}>{t('common.cancel')}</Button>
          <Button variant="danger" block onClick={clear}>{t('coach.clear')}</Button>
        </div>
      </Sheet>
    </div>
  )
}
