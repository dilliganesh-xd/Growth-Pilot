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
import { finishGuestDescribe, loadGuestDescribe } from '@/lib/guest-describe'
import { clearInvite, storedInvite } from '@/lib/invite'
import { queryClient, useMe, useSite } from '@/lib/queries'
import type { Me } from '@/lib/types'
import { cn, tenDigits } from '@/lib/utils'

interface OtpResponse { sent: boolean; is_new: boolean; resend_after: number; dev_code?: string }

export default function Start() {
  const { t, lang } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { data: me, isLoading } = useMe()
  // Coming straight from the questions: the report is waiting behind this step.
  const fromOnboarding = params.get('from') === 'onboarding' && hasGuestAnswers()
  // v2: they described the business and saw their first ad; the number saves it.
  const savingAd = params.get('from') === 'ad' && !!loadGuestDescribe()
  // While sign-up saves the guest's ad, this page must not redirect on its own.
  const [finishing, setFinishing] = useState(false)

  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [consent, setConsent] = useState(false)
  const [isNew, setIsNew] = useState(false)
  const [devCode, setDevCode] = useState<string>()
  const [cooldown, setCooldown] = useState(0)
  // Beta: new numbers need an invite code (from the invite link, or typed here).
  const { data: site } = useSite()
  const [invite, setInvite] = useState(storedInvite)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const send = useMutation({
    mutationFn: () => api.post<OtpResponse>('auth/otp/request', { phone, invite: invite.trim() }),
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
    mutationFn: () => api.post<{ created: boolean; me: Me }>('auth/otp/verify', { phone, code, name, consent, language: lang, invite: invite.trim() }),
    onSuccess: async (r) => {
      clearInvite()
      const next = params.get('next')
      const guest = loadGuestDescribe()
      if (guest) {
        // Described before signing up: save what they typed, their logo and photos, and the ad they saw, then open it.
        // The same for a number that already had an account: what they just gave us is the newest.
        setFinishing(true)
        try {
          const adId = await finishGuestDescribe(guest, r.me)
          // Signed in now: the app must know before the ad opens, or it sends them back to sign-up.
          queryClient.setQueryData(['me'], await api.get<Me>('me'))
          nav(`/app/ads/${adId}`, { replace: true })
          queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
          return
        } catch {
          // Something failed: the describe page picks it up again.
          setFinishing(false)
        }
      }
      if (r.me.interview_completed) clearGuestAnswers()
      else if (hasGuestAnswers()) {
        // Answered before the OTP ("Start my 7 free days"): save the answers, build the report, start the trial.
        try {
          await uploadGuestAnswers()
          const results = await api.post('interview/complete')
          queryClient.setQueryData(['results'], results)
          await api.post('trial/start').catch(() => undefined)
          queryClient.setQueryData(['me'], { ...r.me, interview_completed: true })
          await queryClient.invalidateQueries()
          return nav('/tour', { replace: true })
        } catch {
          // Something is missing: the questions page picks up where they left off.
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['interview'] })
      queryClient.setQueryData(['me'], r.me)
      nav(next && next.startsWith('/') ? next : r.me.interview_completed ? '/app' : '/describe', { replace: true })
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'name_required') setIsNew(true)
    },
  })

  if (isLoading) return <PageLoader />
  const nextPath = params.get('next')
  if (me && !finishing) return <Navigate to={nextPath?.startsWith('/') && me.interview_completed ? nextPath : me.interview_completed ? '/app' : '/describe'} replace />

  const phoneValid = /^[6-9]\d{9}$/.test(phone)
  const inviteErr = send.error instanceof ApiError && send.error.code.startsWith('invite') ? send.error : null
  const showInvite = !!site?.beta?.invite_only || !!invite || !!inviteErr
  const canVerify = code.length === 6 && (!isNew || (name.trim().length >= 2 && consent))

  return (
    <FlowLayout>
      <div className="mx-auto max-w-md">
        {step === 'phone' ? (
          <PageEnter k="phone">
            <GlowRing size={128} className="mx-auto mt-2">
              <LogoMark className="h-12 w-12" />
            </GlowRing>
            <h1 className="mt-7 text-center text-[32px]">{savingAd ? t('v2.save.title') : fromOnboarding ? t('start.reportTitle') : t('start.phoneTitle')}</h1>
            <p className="mx-auto mt-2 max-w-sm text-center text-muted">{savingAd ? t('v2.save.sub') : fromOnboarding ? t('start.reportSub') : t('start.phoneSub')}</p>
            <form
              className="mt-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault()
                if (phoneValid) send.mutate()
              }}
            >
              <Field label={t('start.phoneLabel')} htmlFor="phone" error={send.isError && !inviteErr ? errText(send.error) : undefined}>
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
                    onChange={(e) => setPhone(tenDigits(e.target.value))}
                    className="text-lg tracking-wide"
                  />
                </div>
              </Field>
              {showInvite && (
                <Field label={t('start.inviteLabel')} htmlFor="invite" hint={t('start.inviteHint')} error={inviteErr ? errText(inviteErr) : undefined}>
                  <Input id="invite" autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="GP-1A2B3C" value={invite}
                    onChange={(e) => setInvite(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20))} className="tracking-wider" />
                </Field>
              )}
              <Button type="submit" size="xl" block disabled={!phoneValid} loading={send.isPending}>
                {send.isPending ? t('start.sending') : t('start.sendCode')}
              </Button>
            </form>
            <p className="mt-5 flex items-center justify-center gap-2 text-sm text-muted"><Lock className="h-4 w-4 shrink-0" />{t('start.secure')}</p>
            {site?.beta?.invite_only && (
              <p className="mt-3 text-center text-sm text-muted">
                {t('start.noInvite')} <Link to="/waitlist" className="font-semibold text-primary hover:underline">{t('start.joinWaitlist')}</Link>
              </p>
            )}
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
