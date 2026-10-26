import { ChalkboardTeacher as PChalkboardTeacher, Handshake as PHandshake, Lock as PLock, Phone as PPhone, Wrench as PWrench } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useErrorText } from '@/components/generator'
import { ErrorState, PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge, Card, IconTile, Skeleton, Textarea, type AppIcon } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { queryClient, useServices } from '@/lib/queries'
import type { ServiceKind, ServicesData } from '@/lib/types'

const EXPERT: { kind: ServiceKind; icon: AppIcon }[] = [
  { kind: 'expert_review', icon: PChalkboardTeacher },
  { kind: 'expert_call', icon: PPhone },
  { kind: 'expert_setup', icon: PWrench },
]

function ServiceCard({ kind, icon, locked, requested }: { kind: ServiceKind; icon: AppIcon; locked: boolean; requested: boolean }) {
  const { t } = useT()
  const errText = useErrorText()
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  const send = useMutation({
    mutationFn: () => api.post<ServicesData>('services', { kind, note }),
    onSuccess: (d) => {
      queryClient.setQueryData(['services'], d)
      setOpen(false)
      toast.success(t('help.sent'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <Card className="p-5">
      <div className="flex items-start gap-4">
        <IconTile icon={icon} tone={kind === 'difm' ? 'accent' : 'brand'} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-bold leading-snug text-fg">{t(`help.kinds.${kind}.t`)}</h2>
            <span className="shrink-0 font-display font-extrabold text-fg">{t(`help.kinds.${kind}.price`)}</span>
          </div>
          <p className="mt-1 text-sm text-muted">{t(`help.kinds.${kind}.d`)}</p>
          {requested ? (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-success"><Check className="h-4 w-4" /> {t(kind === 'difm' ? 'help.onList' : 'help.requested')}</p>
          ) : locked ? (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-subtle"><PLock className="h-4 w-4" /> {t('help.later')}</p>
          ) : open ? (
            <div className="mt-3 space-y-2">
              <Textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('help.notePh')} aria-label={t('help.notePh')} />
              <Button block loading={send.isPending} onClick={() => send.mutate()}>{t(kind === 'difm' ? 'help.join' : 'help.request')}</Button>
            </div>
          ) : (
            <Button size="sm" variant="soft" className="mt-3" onClick={() => setOpen(true)}>{t(kind === 'difm' ? 'help.join' : 'help.request')}</Button>
          )}
        </div>
      </div>
    </Card>
  )
}

/** Expert help (after the first success) and the Do-it-for-me waitlist. The team calls back before any payment. */
export default function Help() {
  const { t } = useT()
  const { data, isLoading, isError, refetch } = useServices()
  if (isLoading) return <div className="space-y-3"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const open = new Set(data.requests.filter((r) => r.status === 'new' || r.status === 'contacted').map((r) => r.kind))
  return (
    <div className="space-y-4">
      <PageHeader title={t('help.title')} sub={t('help.sub')} />
      {EXPERT.map((x) => <ServiceCard key={x.kind} {...x} locked={!data.expert_open} requested={open.has(x.kind)} />)}
      <div className="flex items-center gap-2 pt-3">
        <h2 className="text-lg font-bold">{t('help.difmTitle')}</h2>
        <Badge tone="muted">{t('common.soon')}</Badge>
      </div>
      <ServiceCard kind="difm" icon={PHandshake} locked={false} requested={open.has('difm')} />
      <p className="text-center text-sm text-muted">{t('help.noPayNow')}</p>
    </div>
  )
}
