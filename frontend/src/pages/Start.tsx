import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useErrorText } from '@/components/generator'
import { FlowLayout, PageEnter, PageLoader } from '@/components/layout'
import { LogoMark } from '@/components/brand'
import { GlowRing } from '@/components/visual'
import { OtpInput } from '@/components/otp-input'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { clearGuestAnswers, hasGuestAnswers, uploadGuestAnswers } from '@/lib/onboarding'
import { queryClient, useMe } from '@/lib/queries'
import type { Me } from '@/lib/types'
import { cn } from '@/lib/utils'

interface OtpResponse { sent: boolean; is_new: boolean; resend_after: number; dev_code?: string }

export default function Start() {
  const { t, lang } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { data: me, isLoading } = useMe()
  // Coming straight from the questions: the report is waiting behind this step.
  const fromOnboarding = params.get('from') === 'onboarding' && hasGuestAnswers()

  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [consent, setConsent] = useState(false)
  const [isNew, setIsNew] = useState(false)
  const [devCode, setDevCode] = useState<string>()
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const send = useMutation({
    mutationFn: () => api.post<OtpResponse>('auth/otp/request', { phone }),
    onSuccess: (r) => {
      setIsNew(r.is_new)
      setDevCode(r.dev_code)
      setCooldown(r.resend_after)
      setCode('')
      setStep('code')
      verify.reset()
    },
  })

  const verify = useMutation({
    mutationFn: () => api.post<{ created: boolean; me: Me }>('auth/otp/verify', { phone, code, name, consent, language: lang }),
    onSuccess: async (r) => {
      if (r.me.interview_completed) clearGuestAnswers()
      else await uploadGuestAnswers().catch(() => undefined)
      await queryClient.invalidateQueries({ queryKey: ['interview'] })
      queryClient.setQueryData(['me'], r.me)
      const next = params.get('next')
      nav(next && next.startsWith('/') ? next : r.me.interview_completed ? '/app' : '/interview', { replace: true })
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'name_required') setIsNew(true)
    },
  })

  if (isLoading) return <PageLoader />
  if (me) return <Navigate to={me.interview_completed ? '/app' : '/interview'} replace />

  const phoneValid = /^[6-9]\d{9}$/.test(phone)
  const canVerify = code.length === 6 && (!isNew || (name.trim().length >= 2 && consent))

  return (
    <FlowLayout>
      <div className="mx-auto max-w-md">
        {step === 'phone' ? (
          <PageEnter k="phone">
            <GlowRing size={128} className="mx-auto mt-2">
              <LogoMark className="h-12 w-12" />
            </GlowRing>
            <h1 className="mt-7 text-center text-[32px]">{fromOnboarding ? t('start.reportTitle') : t('start.phoneTitle')}</h1>
            <p className="mx-auto mt-2 max-w-sm text-center text-muted">{fromOnboarding ? t('start.reportSub') : t('start.phoneSub')}</p>
            <form
              className="mt-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault()
                if (phoneValid) send.mutate()
              }}
            >
              <Field label={t('start.phoneLabel')} htmlFor="phone" error={send.isError ? errText(send.error) : undefined}>
                <div className="flex gap-2">
                  <span className="grid h-13 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 px-4 font-display text-base font-bold text-fg">+91</span>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="98765 43210"
                    value={phone}
                    autoFocus
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').slice(0, 10))}
                    className="text-lg tracking-wide"
                  />
                </div>
              </Field>
              <Button type="submit" size="xl" block disabled={!phoneValid} loading={send.isPending}>
                {send.isPending ? t('start.sending') : t('start.sendCode')}
              </Button>
            </form>
            <p className="mt-5 flex items-center justify-center gap-2 text-sm text-muted"><Lock className="h-4 w-4 shrink-0" />{t('start.secure')}</p>
          </PageEnter>
        ) : (
          <PageEnter k="code">
            <button onClick={() => setStep('phone')} className="-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary hover:bg-primary-soft">
              <ArrowLeft className="h-4 w-4" /> {t('start.changeNumber')}
            </button>
            <h1 className="mt-4 text-[32px]">{t('start.codeTitle')}</h1>
            <p className="mt-1 text-muted">{t('start.codeSub', { phone: `${phone.slice(0, 5)} ${phone.slice(5)}` })}</p>

            {devCode && (
              <button
                type="button"
                onClick={() => setCode(devCode)}
                className="mt-4 w-full rounded-2xl border border-dashed border-warning/50 bg-warning-soft px-4 py-2.5 text-left text-sm font-semibold text-warning"
              >
                {t('start.devCode', { code: devCode })}
              </button>
            )}

            <form
              className="mt-5 space-y-5"
              onSubmit={(e) => {
                e.preventDefault()
                if (canVerify) verify.mutate()
              }}
            >
              <OtpInput value={code} onChange={setCode} invalid={verify.isError && (verify.error as ApiError).code?.startsWith('otp')} autoFocus />
              {verify.isError && !(verify.error instanceof ApiError && ['name_required', 'consent_required'].includes(verify.error.code)) && (
                <p className="text-sm font-medium text-danger" role="alert">{errText(verify.error)}</p>
              )}

              {isNew && (
                <div className="animate-fade-up space-y-4 rounded-tile border border-line bg-surface p-4">
                  <p className="font-semibold text-fg">{t('start.newHere')}</p>
                  <Field label={t('start.nameLabel')} htmlFor="name">
                    <Input id="name" autoComplete="given-name" placeholder={t('start.namePlaceholder')} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
                  </Field>
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-fg/85">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-primary"
                    />
                    <span>
                      {t('start.consentPre')}{' '}
                      <Link to="/terms" target="_blank" className="font-semibold text-primary underline">{t('start.terms')}</Link>{' '}
                      {t('start.and')}{' '}
                      <Link to="/privacy" target="_blank" className="font-semibold text-primary underline">{t('start.privacy')}</Link>
                    </span>
                  </label>
                </div>
              )}

              <Button type="submit" size="xl" block disabled={!canVerify} loading={verify.isPending}>
                {verify.isPending ? t('start.verifying') : t('start.verify')}
              </Button>
              <div className="text-center">
                <button
                  type="button"
                  disabled={cooldown > 0 || send.isPending}
                  onClick={() => send.mutate()}
                  className={cn('h-10 rounded-full px-3 text-sm font-semibold', cooldown > 0 ? 'text-subtle' : 'text-primary hover:bg-primary-soft')}
                >
                  {cooldown > 0 ? t('start.resendIn', { s: cooldown }) : t('start.resend')}
                </button>
              </div>
            </form>
          </PageEnter>
        )}
      </div>
    </FlowLayout>
  )
}
