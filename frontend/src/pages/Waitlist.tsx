import { CheckCircle as PCheck } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LogoMark } from '@/components/brand'
import { useErrorText } from '@/components/generator'
import { FlowLayout, PageEnter } from '@/components/layout'
import { GlowRing } from '@/components/visual'
import { Button, ButtonLink } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'

/** Beta waitlist: people without an invite code leave their details; the team sends codes from the admin. */
export default function Waitlist() {
  const { t } = useT()
  const errText = useErrorText()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [business, setBusiness] = useState('')
  const [city, setCity] = useState('')
  const join = useMutation({ mutationFn: () => api.post('beta/waitlist', { name, phone, business, city }) })
  const ok = name.trim().length >= 2 && /^[6-9]\d{9}$/.test(phone)

  return (
    <FlowLayout>
      <div className="mx-auto max-w-md">
        {join.isSuccess ? (
          <PageEnter k="done">
            <div className="mt-6 text-center">
              <PCheck weight="fill" className="mx-auto h-16 w-16 text-success" />
              <h1 className="mt-4 text-[30px]">{t('waitlist.doneTitle')}</h1>
              <p className="mt-2 text-muted">{t('waitlist.doneSub')}</p>
              <ButtonLink to="/" variant="secondary" size="lg" className="mt-6">{t('waitlist.home')}</ButtonLink>
            </div>
          </PageEnter>
        ) : (
          <PageEnter k="form">
            <GlowRing size={112} className="mx-auto mt-2"><LogoMark className="h-11 w-11" /></GlowRing>
            <h1 className="mt-6 text-center text-[30px]">{t('waitlist.title')}</h1>
            <p className="mx-auto mt-2 max-w-sm text-center text-muted">{t('waitlist.sub')}</p>
            <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (ok) join.mutate() }}>
              <Field label={t('waitlist.name')} htmlFor="wl-name">
                <Input id="wl-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              </Field>
              <Field label={t('start.phoneLabel')} htmlFor="wl-phone">
                <div className="flex gap-2">
                  <span className="grid h-13 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 px-4 font-display text-base font-bold text-fg">+91</span>
                  <Input id="wl-phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').slice(0, 10))} />
                </div>
              </Field>
              <Field label={t('waitlist.business')} htmlFor="wl-biz">
                <Input id="wl-biz" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder={t('waitlist.businessPh')} maxLength={120} />
              </Field>
              <Field label={t('waitlist.city')} htmlFor="wl-city">
                <Input id="wl-city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} />
              </Field>
              {join.isError && <p className="text-sm font-medium text-danger" role="alert">{errText(join.error)}</p>}
              <Button type="submit" size="xl" block disabled={!ok} loading={join.isPending}>{t('waitlist.join')}</Button>
            </form>
            <p className="mt-5 text-center text-sm text-muted">
              {t('waitlist.haveCode')} <Link to="/start" className="font-semibold text-primary hover:underline">{t('waitlist.useCode')}</Link>
            </p>
          </PageEnter>
        )}
      </div>
    </FlowLayout>
  )
}
