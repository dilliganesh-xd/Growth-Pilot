import { Copy as PCopy, Key as PKey, Plugs as PPlugs, Siren as PSiren, Trash as PTrash } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, FlowLayout, PageLoader } from '@/components/layout'
import { ActionLine, MoneyBar } from '@/components/meta-connector'
import { Button } from '@/components/ui/button'
import { Badge, Card, Input } from '@/components/ui/primitives'
import { api } from '@/lib/api'
import { queryClient, useMe, useOps } from '@/lib/queries'
import type { OpsData } from '@/lib/types'
import { cn, copyText } from '@/lib/utils'

/* Staff-only, English: the Meta Ads Connector across every owner (apps/marketing/ops_views.py). */

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
const refresh = () => queryClient.invalidateQueries({ queryKey: ['ops'] })

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'warn' }) {
  return (
    <Card className="p-4">
      <p className={cn('font-display text-[28px] font-bold leading-none tabular', tone === 'warn' && value ? 'text-warning' : 'text-fg')}>{value}</p>
      <p className="mt-1 text-[13px] font-semibold text-muted">{label}</p>
    </Card>
  )
}

function CopyBlock({ text }: { text: string }) {
  return (
    <div className="relative">
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-surface-2 p-3 pr-12 font-mono text-[12.5px] leading-relaxed text-fg">{text}</pre>
      <button type="button" aria-label="Copy" onClick={() => copyText(text).then(() => toast.success('Copied'))}
        className="absolute right-2 top-2 grid h-8 w-8 cursor-pointer place-items-center rounded-lg bg-surface text-fg shadow-card hover:bg-surface-2"><PCopy className="h-4 w-4" /></button>
    </div>
  )
}

/** Your MCP keys, and how to connect Claude Code or Claude Desktop with one. */
function McpCard({ data }: { data: OpsData }) {
  const errText = useErrorText()
  const [name, setName] = useState('Claude')
  const [fresh, setFresh] = useState<string | null>(null)
  const make = useMutation({
    mutationFn: () => api.post<{ key: string }>('ops/keys', { name }),
    onSuccess: (r) => { setFresh(r.key); refresh() },
    onError: (e) => toast.error(errText(e)),
  })
  const revoke = useMutation({ mutationFn: (id: number) => api.del(`ops/keys/${id}`), onSuccess: refresh })
  const key = fresh ?? '<your key>'
  const code = `claude mcp add --transport http growth-pilot ${data.mcp_url} --header "Authorization: Bearer ${key}"`
  // The key goes in env, not in args: Claude Desktop on Windows breaks arguments that contain spaces.
  const desktop = JSON.stringify({ mcpServers: { 'growth-pilot': {
    command: 'npx', args: ['-y', 'mcp-remote', data.mcp_url, '--header', 'Authorization:${AUTH_HEADER}'], env: { AUTH_HEADER: `Bearer ${key}` },
  } } }, null, 2)
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <PPlugs weight="fill" className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        <div>
          <h2 className="text-lg font-extrabold text-fg">Claude (MCP)</h2>
          <p className="text-sm text-muted">Run owners' ads from Claude with the same rules as the app: drafts and pauses happen straight away, launches and budget rises go to the owner for approval.</p>
        </div>
      </div>
      {data.keys.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {data.keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <PKey weight="fill" className="h-4 w-4 shrink-0 text-muted" />
              <span className="min-w-0 flex-1"><b className="font-semibold text-fg">{k.name}</b> <span className="font-mono text-muted">{k.prefix}…</span>
                <span className="block text-xs text-subtle">{k.last_used_at ? `Last used ${new Date(k.last_used_at).toLocaleString('en-IN')}` : 'Not used yet'}</span></span>
              <Button size="sm" variant="ghost" onClick={() => revoke.mutate(k.id)} aria-label={`Revoke ${k.name}`}><PTrash className="h-4 w-4" />Revoke</Button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-semibold text-fg">Key name
          <Input id="key-name" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} className="w-48" />
        </label>
        <Button loading={make.isPending} onClick={() => make.mutate()}><PKey weight="fill" className="h-4 w-4" />Create a key</Button>
      </div>
      {fresh && <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm font-semibold text-fg">Copy this key now. It is shown only once.</p>}
      {fresh && <CopyBlock text={fresh} />}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-fg">Claude Code</p>
        <CopyBlock text={code} />
        <p className="text-sm font-semibold text-fg">Claude Desktop (Settings → Developer → Edit config)</p>
        <CopyBlock text={desktop} />
      </div>
      <p className="text-xs text-muted">Try: "Which owners spent over ₹500 this week with no chats?", "Draft a Deepavali ad for owner 12 with ₹300 a day for 5 days", "Pause every ad Meta rejected today".</p>
    </Card>
  )
}

function Emergency({ on }: { on: boolean }) {
  const [reason, setReason] = useState('')
  const [sure, setSure] = useState(false)
  const flip = useMutation({
    mutationFn: () => api.post<{ on: boolean; paused: number }>('ops/emergency', { on: !on, reason }),
    onSuccess: (r) => { toast.success(r.on ? `Emergency stop on: ${r.paused} ads paused` : 'Launches allowed again'); setSure(false); refresh() },
  })
  return (
    <Card className={cn('flex flex-wrap items-center gap-3 p-4', on ? 'border-danger bg-danger-soft/50' : '')}>
      <PSiren weight="fill" className={cn('h-6 w-6 shrink-0', on ? 'text-danger' : 'text-muted')} />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-fg">{on ? 'Emergency stop is on' : 'Emergency stop'}</p>
        <p className="text-sm text-muted">{on ? 'Every Growth Pilot ad is paused and nothing can launch or resume.' : 'Pauses every running ad for every owner and blocks launches.'}</p>
      </div>
      {!on && sure && <Input id="stop-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (told to owners)" className="w-64" />}
      {on || sure
        ? <Button variant={on ? 'secondary' : 'danger'} loading={flip.isPending} onClick={() => flip.mutate()}>{on ? 'Allow launches again' : 'Pause every ad now'}</Button>
        : <Button variant="secondary" onClick={() => setSure(true)}>Emergency stop…</Button>}
    </Card>
  )
}

export default function Ops() {
  const { data: me } = useMe()
  const { data, isLoading, isError, refetch } = useOps()
  if (me && !me.is_staff) return <FlowLayout><Card className="mx-auto max-w-md p-8 text-center"><p className="font-bold">This page is for the Growth Pilot team.</p></Card></FlowLayout>
  if (isLoading) return <FlowLayout><PageLoader /></FlowLayout>
  if (isError || !data) return <FlowLayout><ErrorState onRetry={() => refetch()} /></FlowLayout>
  const owners = data.owners
  return (
    <FlowLayout wide>
      <div className="mx-auto max-w-5xl space-y-5 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[30px] leading-tight tracking-[-0.03em]">Ads ops</h1>
            <p className="text-muted">The Meta Ads Connector across every owner.</p>
          </div>
          <div className="flex gap-2">
            {data.test_mode && <Badge tone="sun">Test Meta</Badge>}
            {!data.configured && <Badge tone="muted">Meta app not set up</Badge>}
          </div>
        </div>
        <Emergency on={data.emergency} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Connected" value={owners.length} />
          <Stat label="Agreed" value={owners.filter((o) => o.agreed).length} />
          <Stat label="Ads running" value={owners.reduce((n, o) => n + o.running, 0)} />
          <Stat label="Waiting approval" value={data.approvals.length} tone="warn" />
          <Stat label="Alerts this week" value={owners.reduce((n, o) => n + o.alerts_week, 0)} tone="warn" />
        </div>

        <Card className="overflow-hidden p-0">
          <h2 className="px-5 pt-5 text-lg font-extrabold text-fg">Owners</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="bg-surface-2 text-left text-[12px] uppercase tracking-[0.06em] text-muted">
                <th className="px-5 py-2.5 font-semibold">Owner</th><th className="px-3 py-2.5 font-semibold">Account</th><th className="px-3 py-2.5 font-semibold">Approvals</th>
                <th className="w-64 px-3 py-2.5 font-semibold">This month</th><th className="px-3 py-2.5 text-right font-semibold">Running</th><th className="px-5 py-2.5 text-right font-semibold">Alerts</th>
              </tr></thead>
              <tbody>
                {owners.map((o) => (
                  <tr key={o.owner_id} className="border-t border-line align-top">
                    <td className="px-5 py-3"><b className="font-semibold text-fg">{o.shop || o.name}</b><span className="block text-xs text-muted">#{o.owner_id} · {o.name}{o.city ? ` · ${o.city}` : ''}</span></td>
                    <td className="px-3 py-3">{o.checks_ok ? <Badge tone="leaf">Checked</Badge> : <Badge tone="rose">Check failed</Badge>}<span className="mt-1 block text-xs text-muted">{o.ad_account}</span></td>
                    <td className="px-3 py-3">{o.agreed ? <Badge tone={o.approval_mode === 'auto' ? 'sun' : 'brand'}>{o.approval_mode === 'auto' ? 'Autopilot' : 'Owner approves'}</Badge> : <Badge tone="muted">Not agreed</Badge>}
                      {o.waiting_approval > 0 && <span className="mt-1 block text-xs font-semibold text-warning">{o.waiting_approval} waiting</span>}</td>
                    <td className="px-3 py-3">{o.money ? <MoneyBar money={o.money} /> : <span className="text-muted">No limit set</span>}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular">{o.running}</td>
                    <td className={cn('px-5 py-3 text-right font-semibold tabular', o.alerts_week ? 'text-warning' : 'text-muted')}>{o.alerts_week}</td>
                  </tr>
                ))}
                {!owners.length && <tr><td colSpan={6} className="px-5 py-6 text-center text-muted">No owner has connected Facebook yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-lg font-extrabold text-fg">Waiting for owners</h2>
            {data.approvals.length ? (
              <ul className="mt-2 divide-y divide-line">
                {data.approvals.map((r) => (
                  <li key={r.id} className="py-2.5 text-sm">
                    <b className="font-semibold text-fg">{r.owner.name}</b> · {r.kind} “{r.ad.headline}” · {rupees(r.amount)}
                    <span className="block text-xs text-muted">Asked by {r.asked_by === 'ai' ? 'the AI' : 'the team'} · expires {new Date(r.expires_at).toLocaleString('en-IN')}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-muted">Nothing waiting.</p>}
          </Card>
          <Card className="p-5">
            <h2 className="text-lg font-extrabold text-fg">Alerts</h2>
            {data.alerts.length ? <ul className="mt-1 divide-y divide-line">{data.alerts.slice(0, 10).map((a) => <ActionLine key={a.id} a={a} withOwner />)}</ul>
              : <p className="mt-2 text-sm text-muted">No alerts.</p>}
          </Card>
        </div>

        <McpCard data={data} />

        <Card className="p-5">
          <h2 className="text-lg font-extrabold text-fg">Activity</h2>
          {data.activity.length ? <ul className="mt-1 divide-y divide-line">{data.activity.map((a) => <ActionLine key={a.id} a={a} withOwner />)}</ul>
            : <p className="mt-2 text-sm text-muted">Nothing yet.</p>}
        </Card>
      </div>
    </FlowLayout>
  )
}
