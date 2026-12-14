import { MagnifyingGlass as PSearch, PhoneCall as PPhone, Plus as PPlus, Trash as PTrash, WhatsappLogo as PWhatsapp } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge, Card, Chip, Field, Input, Skeleton, Textarea, type Tone } from '@/components/ui/primitives'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { addDays, demoOnly, isoDay, waLink } from '@/lib/leads'
import { queryClient, useLeads } from '@/lib/queries'
import type { LeadData, LeadSource, LeadStatus } from '@/lib/types'
import { cn, tenDigits } from '@/lib/utils'

const STATUSES: LeadStatus[] = ['new', 'contacted', 'followup', 'converted', 'closed']
const SOURCES: LeadSource[] = ['whatsapp', 'instagram', 'facebook', 'ad', 'page', 'walkin', 'phone', 'other']
const TONE: Record<LeadStatus, Tone> = { new: 'brand', contacted: 'info', followup: 'sun', converted: 'leaf', closed: 'muted' }

type Draft = Partial<Omit<LeadData, 'value'>> & { value?: number | string | null }

function refresh() {
  queryClient.invalidateQueries({ queryKey: ['leads'] })
  queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  queryClient.invalidateQueries({ queryKey: ['week'] })
}

/** Add or edit one lead: who, what they asked, where from, status, follow-up date and order value. */
function LeadSheet({ lead, open, onOpenChange }: { lead: LeadData | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useT()
  const errText = useErrorText()
  const [d, setD] = useState<Draft>({})
  useEffect(() => {
    if (open) setD(lead ? { ...lead } : { name: '', phone: '', need: '', source: 'whatsapp', status: 'new', follow_up_on: addDays(1), note: '' })
  }, [open, lead])
  const set = (k: keyof Draft, v: unknown) => setD((x) => ({ ...x, [k]: v }))

  const save = useMutation({
    mutationFn: () => {
      const body = { ...d, value: d.value === '' ? null : d.value, follow_up_on: d.follow_up_on || null }
      return lead ? api.patch(`leads/${lead.id}`, body) : api.post('leads', body)
    },
    onSuccess: () => {
      refresh()
      toast.success(t('v2.leads.saved'))
      onOpenChange(false)
    },
    onError: (e) => toast.error(errText(e)),
  })
  const del = useMutation({
    mutationFn: () => api.del(`leads/${lead!.id}`),
    onSuccess: () => {
      refresh()
      onOpenChange(false)
    },
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={lead ? t('v2.leads.edit') : t('v2.leads.add')}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('v2.leads.name')} htmlFor="l-name">
            <Input id="l-name" value={d.name ?? ''} maxLength={80} onChange={(e) => set('name', e.target.value)} autoFocus={!lead} />
          </Field>
          <Field label={t('v2.leads.phone')} htmlFor="l-phone">
            <Input id="l-phone" type="tel" inputMode="numeric" autoComplete="off" placeholder="98765 43210" value={d.phone ?? ''} onChange={(e) => set('phone', tenDigits(e.target.value))} />
          </Field>
        </div>
        <Field label={t('v2.leads.need')} htmlFor="l-need">
          <Input id="l-need" value={d.need ?? ''} maxLength={300} placeholder={t('v2.leads.needPh')} onChange={(e) => set('need', e.target.value)} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.leads.source')}</legend>
          <div className="flex flex-wrap gap-1.5">
            {SOURCES.map((s) => <Chip key={s} selected={d.source === s} onClick={() => set('source', s)} className="min-h-9 px-3 py-1 text-sm">{t(`v2.leads.sources.${s}`)}</Chip>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-fg">{t('v2.leads.statusLabel')}</legend>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => <Chip key={s} selected={d.status === s} onClick={() => set('status', s)} className="min-h-9 px-3 py-1 text-sm">{t(`v2.leads.status.${s}`)}</Chip>)}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('v2.leads.followUp')} htmlFor="l-fu">
            <Input id="l-fu" type="date" value={d.follow_up_on ?? ''} onChange={(e) => set('follow_up_on', e.target.value)} />
          </Field>
          <Field label={t('v2.leads.value')} htmlFor="l-val">
            <Input id="l-val" inputMode="numeric" value={d.value ?? ''} onChange={(e) => set('value', e.target.value.replace(/\D/g, '').slice(0, 8))} />
          </Field>
        </div>
        <Field label={t('v2.leads.note')} htmlFor="l-note">
          <Textarea id="l-note" rows={2} value={d.note ?? ''} maxLength={2000} onChange={(e) => set('note', e.target.value)} />
        </Field>
        <Button type="submit" size="lg" block loading={save.isPending} disabled={!(d.name ?? '').trim()}>{t('v2.leads.save')}</Button>
        {lead && (
          <Button variant="ghost" block onClick={() => { if (window.confirm(t('v2.leads.deleteConfirm'))) del.mutate() }}>
            <PTrash weight="bold" className="h-4 w-4" />{t('v2.leads.delete')}
          </Button>
        )}
      </form>
    </Sheet>
  )
}

function LeadRow({ lead, onOpen }: { lead: LeadData; onOpen: () => void }) {
  const { t } = useT()
  const today = isoDay(new Date())
  const late = lead.follow_up_on && lead.follow_up_on < today && !['converted', 'closed'].includes(lead.status)
  const dueToday = lead.follow_up_on === today && !['converted', 'closed'].includes(lead.status)
  return (
    <li className="flex items-center gap-3 py-3">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-soft text-base font-bold text-primary">{lead.name.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-semibold text-fg">{lead.name}</span>
            <Badge tone={TONE[lead.status]}>{t(`v2.leads.status.${lead.status}`)}</Badge>
          </span>
          <span className="block truncate text-sm text-muted">{lead.need || '—'}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
            <span>{t(`v2.leads.sources.${lead.source}`)}</span>
            {(late || dueToday) && <span className={cn('font-semibold', late ? 'text-danger' : 'text-warning')}>· {late ? t('v2.leads.overdue') : t('v2.leads.today')}</span>}
            {lead.status === 'converted' && lead.value ? <span className="font-semibold text-success">· ₹{lead.value.toLocaleString('en-IN')}</span> : null}
          </span>
        </span>
      </button>
      {lead.phone && (
        <div className="flex shrink-0 gap-1.5">
          <a href={waLink(lead, t)} target="_blank" rel="noopener" aria-label={t('v2.leads.whatsapp')} onClick={demoOnly(lead)}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-[#25D366] text-white transition-opacity hover:opacity-90"><PWhatsapp weight="fill" className="h-5 w-5" /></a>
          <a href={`tel:+91${lead.phone}`} aria-label={t('v2.leads.call')} onClick={demoOnly(lead)}
            className="hidden h-10 w-10 cursor-pointer place-items-center rounded-full border border-line text-fg transition-colors hover:bg-surface-2 min-[400px]:grid"><PPhone weight="fill" className="h-5 w-5" /></a>
        </div>
      )}
    </li>
  )
}

/** v2 Leads: everyone who asked, with status, follow-ups and WhatsApp in one tap. */
export default function Leads() {
  const { t } = useT()
  const [params, setParams] = useSearchParams()
  // ?status=due or ?status=converted (from the weekly results) opens the list on that filter.
  const [filter, setFilter] = useState<LeadStatus | 'all' | 'due'>(() => {
    const s = params.get('status') as LeadStatus | 'due' | null
    return s && (s === 'due' || STATUSES.includes(s)) ? s : 'all'
  })
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(params.get('add') === '1')
  const [editing, setEditing] = useState<LeadData | null>(null)
  const qs = useMemo(() => new URLSearchParams({ ...(filter !== 'all' ? { status: filter } : {}), ...(q.trim() ? { q: q.trim() } : {}) }).toString(), [filter, q])
  const { data, isLoading, isError, refetch } = useLeads(qs)

  useEffect(() => {
    if (params.get('add') === '1' || params.get('status')) setParams({}, { replace: true })
  }, [params, setParams])

  const counts = data?.counts
  return (
    <div className="space-y-4">
      <PageHeader title={t('v2.leads.title')} sub={t('v2.leads.sub')}
        action={<Button onClick={() => { setEditing(null); setOpen(true) }}><PPlus weight="bold" className="h-4 w-4" />{t('v2.leads.add')}</Button>} />

      <div className="relative">
        <PSearch className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('v2.leads.search')} aria-label={t('v2.leads.search')} className="pl-11" />
      </div>
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup">
        {(['all', 'due', ...STATUSES] as const).map((f) => {
          const n = f === 'all' ? counts?.total : f === 'due' ? counts?.due : counts?.by_status[f]
          return (
            <Chip key={f} selected={filter === f} onClick={() => setFilter(f)} className="min-h-9 shrink-0 px-3.5 py-1 text-sm">
              {f === 'all' ? t('v2.leads.all') : f === 'due' ? t('v2.leads.due') : t(`v2.leads.status.${f}`)}
              {n !== undefined && <span className="tabular opacity-70">{n}</span>}
            </Chip>
          )
        })}
      </div>

      {isLoading ? <Skeleton className="h-72" /> : isError || !data ? <ErrorState onRetry={() => refetch()} /> : data.leads.length === 0 ? (
        <Card className="p-8 text-center text-muted">{t('v2.leads.empty')}</Card>
      ) : (
        <Card className="px-4 py-1">
          <ul className="divide-y divide-line">
            {data.leads.map((l) => <LeadRow key={l.id} lead={l} onOpen={() => { setEditing(l); setOpen(true) }} />)}
          </ul>
        </Card>
      )}
      <LeadSheet lead={editing} open={open} onOpenChange={setOpen} />
    </div>
  )
}
