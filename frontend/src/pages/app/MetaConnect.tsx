import { ArrowSquareOut as POut, CheckCircle as PCheck, MetaLogo as PMeta, Info as PInfo, WarningCircle as PWarn, WhatsappLogo as PWhatsapp } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ActivityCard, ApprovalCards, ChecksCard, ConnectorActions, ConsentCard, MoneyBar } from '@/components/meta-connector'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useMeta } from '@/lib/queries'
import type { MetaState } from '@/lib/types'
import { cn } from '@/lib/utils'

// Meta's own pages for each thing the owner needs before connecting (same ones the account check links to).
const NEED_URLS = [
  'https://www.facebook.com/pages/create',
  'https://business.facebook.com/billing_hub/payment_settings',
  'https://www.facebook.com/settings/?tab=linked_whatsapp',
]

function Need({ ok, title, body, href, linkText }: { ok?: boolean; title: string; body: string; href?: string; linkText?: string }) {
  return (
    <li className="flex gap-3">
      {ok ? <PCheck weight="fill" className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />}
      <span>
        <span className="block font-semibold text-fg">{title}</span><span className="block text-sm text-muted">{body}</span>
        {href && !ok && <a href={href} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-8 cursor-pointer items-center gap-1 text-sm font-semibold text-primary hover:underline">{linkText}<POut weight="bold" className="h-3.5 w-3.5" /></a>}
      </span>
    </li>
  )
}

/** Pick the ad account and Page the ads run on (after Facebook sends the owner back). */
function Picker({ data, onDone }: { data: MetaState; onDone: () => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const accounts = data.choices?.ad_accounts ?? []
  const pages = data.choices?.pages ?? []
  const [acc, setAcc] = useState(data.ad_account?.id ?? accounts.find((a) => a.active)?.id ?? accounts[0]?.id ?? '')
  const [page, setPage] = useState(data.page?.id ?? pages.find((p) => p.whatsapp)?.id ?? pages[0]?.id ?? '')
  const chosenPage = pages.find((p) => p.id === page)
  const save = useMutation({
    mutationFn: () => api.post<MetaState>('meta/select', { ad_account_id: acc, page_id: page }),
    onSuccess: (r) => {
      queryClient.setQueryData(['meta', false], r)
      queryClient.invalidateQueries({ queryKey: ['meta'] })
      toast.success(t('meta.saved'))
      onDone()
    },
    onError: (e) => toast.error(errText(e)),
  })
  const option = (selected: boolean) => cn('flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors',
    selected ? 'border-primary bg-primary-soft/50' : 'border-line bg-surface hover:border-primary/40')
  return (
    <Card className="space-y-5 p-5">
      <div>
        <h2 className="text-lg font-extrabold text-fg">{t('meta.pickAccount')}</h2>
        {accounts.length === 0 ? <p className="mt-1 text-sm text-danger">{t('meta.noAccounts')}</p> : (
          <div className="mt-2 space-y-2" role="radiogroup">
            {accounts.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={acc === a.id} onClick={() => setAcc(a.id)} className={option(acc === a.id)}>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-fg">{a.name || a.id}</span>
                  <span className="block text-xs text-muted">{a.currency}{!a.active && ` · ${t('meta.accountOff')}`}</span></span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <h2 className="text-lg font-extrabold text-fg">{t('meta.pickPage')}</h2>
        {pages.length === 0 ? <p className="mt-1 text-sm text-danger">{t('meta.noPages')}</p> : (
          <div className="mt-2 space-y-2" role="radiogroup">
            {pages.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={page === p.id} onClick={() => setPage(p.id)} className={option(page === p.id)}>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-fg">{p.name}</span>
                  <span className={cn('flex items-center gap-1 text-xs', p.whatsapp ? 'text-success' : 'text-warning')}>
                    <PWhatsapp weight="fill" className="h-3.5 w-3.5" />{p.whatsapp || t('meta.noWhatsapp')}</span></span>
              </button>
            ))}
          </div>
        )}
        {chosenPage && !chosenPage.whatsapp && <p className="mt-2 rounded-xl bg-warning-soft p-3 text-sm text-fg">{t('meta.linkWhatsapp')}</p>}
      </div>
      <Button size="lg" block onClick={() => save.mutate()} loading={save.isPending} disabled={!acc || !page}>{t('meta.useThese')}</Button>
    </Card>
  )
}

/** v2: connect Facebook once so Growth Pilot can run the owner's ads on their own ad account. */
export default function MetaConnect() {
  const { t, tl } = useT()
  const errText = useErrorText()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [picking, setPicking] = useState(params.get('connected') === '1')
  const [editing, setEditing] = useState(() => window.location.hash === '#limit')
  const back = params.get('back')
  const { data, isLoading, isError, refetch } = useMeta(true)

  // Back from Facebook (?connected=1 or ?error=...): show it once, refresh the connection, then pick the account.
  const returned = params.get('connected') ?? params.get('error')
  useEffect(() => {
    if (!returned) return
    const err = params.get('error')
    if (err) toast.error(t(`meta.errors.${err}`, { defaultValue: t('meta.errors.facebook') }))
    else {
      toast.success(t('meta.connected'))
      setPicking(true)
      queryClient.invalidateQueries({ queryKey: ['meta'] })
    }
    setParams(back ? { back } : new URLSearchParams(), { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returned])

  const connect = useMutation({
    mutationFn: () => api.get<{ url: string }>('meta/connect'),
    onSuccess: (r) => {
      try {
        if (back) sessionStorage.setItem('gp.metaBack', back)
      } catch {
        // Comes back to this page instead.
      }
      window.location.href = r.url
    },
    onError: (e) => toast.error(errText(e)),
  })
  // Back to the ad the owner came from, once everything is set (connected, checked, allowed).
  function finish() {
    setEditing(false)
    let to = back
    try {
      to = to || sessionStorage.getItem('gp.metaBack')
      sessionStorage.removeItem('gp.metaBack')
    } catch {
      // Stay here.
    }
    if (to?.startsWith('/app')) nav(to)
  }

  function done() {
    let to = back
    try {
      to = to || sessionStorage.getItem('gp.metaBack')
      sessionStorage.removeItem('gp.metaBack')
    } catch {
      // Stay here.
    }
    setPicking(false)
    if (to?.startsWith('/app') && data?.connector?.can_run) nav(to)
    else if (to) {
      try {
        sessionStorage.setItem('gp.metaBack', to)  // after the check and the limit
      } catch {
        // Comes back to this page instead.
      }
    }
  }

  if (isLoading) return <Skeleton className="h-96" />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const needs = tl<{ t: string; b: string }[]>('meta.needs')

  return (
    <div className="space-y-5">
      <PageHeader title={t('meta.title')} sub={t('meta.sub')} />
      {data.test_mode && (
        <p className="flex gap-2 rounded-2xl border border-dashed border-warning bg-warning-soft/50 px-4 py-3 text-sm text-fg">
          <PInfo weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />{t('conn.testMode')}
        </p>
      )}
      {data.connector?.emergency && <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">{t('conn.emergency')}</p>}
      <ApprovalCards />

      {!data.configured && (
        <Card className="flex gap-3 border-warning/40 bg-warning-soft/40 p-5">
          <PInfo weight="fill" className="mt-0.5 h-6 w-6 shrink-0 text-warning" />
          <div><p className="font-bold text-fg">{t('meta.soonTitle')}</p><p className="mt-1 text-sm text-muted">{t('meta.soonBody')}</p></div>
        </Card>
      )}

      {data.connected && (picking || !data.ready) ? <Picker data={data} onDone={done} /> : data.ready && data.connector && !data.connector.checks_ok ? (
        <>
          <ChecksCard c={data.connector} />
          <Button variant="ghost" onClick={() => setPicking(true)}>{t('meta.change')}</Button>
        </>
      ) : data.ready && data.connector && (!data.connector.agreed_at || editing) ? (
        <ConsentCard data={data} onDone={finish} />
      ) : data.ready ? (
        <>
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#0866FF] text-white"><PMeta weight="bold" className="h-7 w-7" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-bold text-fg"><PCheck weight="fill" className="h-5 w-5 text-success" />{t('meta.ready')}</p>
              <p className="truncate text-sm text-muted">{data.name}</p>
            </div>
          </div>
          <dl className="grid gap-2 text-sm">
            <div className="flex justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2"><dt className="text-muted">{t('meta.adAccount')}</dt><dd className="truncate font-semibold text-fg">{data.ad_account?.name}</dd></div>
            <div className="flex justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2"><dt className="text-muted">{t('meta.page')}</dt><dd className="truncate font-semibold text-fg">{data.page?.name}</dd></div>
            <div className="flex justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2"><dt className="text-muted">WhatsApp</dt>
              <dd className={cn('truncate font-semibold', data.whatsapp ? 'text-fg' : 'text-warning')}>{data.whatsapp || t('meta.noWhatsapp')}</dd></div>
          </dl>
          {!data.whatsapp && <p className="flex gap-2 rounded-xl bg-warning-soft p-3 text-sm text-fg"><PWarn weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />{t('meta.linkWhatsapp')}</p>}
          {data.connector?.money && (
            <div className="rounded-xl border border-line p-3">
              <p className="text-sm font-semibold text-fg">{t('conn.thisMonth')}</p>
              <MoneyBar money={data.connector.money} className="mt-2" />
              <p className="mt-2 text-sm text-muted">{t(`conn.mode.${data.connector.approval_mode}.short`)}</p>
            </div>
          )}
          <button type="button" onClick={() => setPicking(true)} className="cursor-pointer text-sm font-semibold text-primary hover:underline">{t('conn.changeAccount')}</button>
          <ConnectorActions autopilot={data.connector?.autopilot} onEdit={() => setEditing(true)} />
        </Card>
        <ActivityCard />
        </>
      ) : (
        <Card className="space-y-5 p-5">
          <h2 className="text-lg font-extrabold text-fg">{t('meta.needTitle')}</h2>
          <ul className="space-y-3">{needs.map((n, i) => <Need key={n.t} title={n.t} body={n.b} href={NEED_URLS[i]} linkText={t('meta.needHow')} />)}</ul>
          <Button size="xl" block disabled={!data.configured} loading={connect.isPending} onClick={() => connect.mutate()}
            className="bg-[#0866FF] text-white hover:bg-[#0759dd]">
            <PMeta weight="bold" className="h-6 w-6" />{t('meta.connect')}
          </Button>
          <p className="text-xs text-muted">{t('meta.privacy')}</p>
        </Card>
      )}
    </div>
  )
}
