import { BellRinging as PBell } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useErrorText } from './generator'
import { PushToggle } from './week-plan'
import { Card, IconTile, Skeleton } from './ui/primitives'

export interface Reminder { enabled: boolean; time: string; evening: boolean; set: boolean }

export const useReminder = (enabled = true) => useQuery({ queryKey: ['daily', 'reminder'], queryFn: () => api.get<Reminder>('daily/reminder'), enabled, retry: false })

const TIMES = ['07:00', '09:00', '12:00', '18:00']

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cn('relative h-8 w-14 shrink-0 cursor-pointer rounded-full transition-colors', on ? 'bg-primary' : 'bg-surface-3')}>
      <span className={cn('absolute left-0 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform', on ? 'translate-x-7' : 'translate-x-1')} />
    </button>
  )
}

/** The daily reminder: on/off, the time, and the evening nudge when the day is not done. */
export function ReminderCard() {
  const { t } = useT()
  const qc = useQueryClient()
  const errText = useErrorText()
  const { data, isLoading, isError } = useReminder()
  const save = useMutation({
    mutationFn: (patch: Partial<Reminder>) => api.patch<Reminder>('daily/reminder', patch),
    onSuccess: (r) => {
      qc.setQueryData(['daily', 'reminder'], r)
      toast.success(t('daily.reminder.saved'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  if (isError) return null // no plan yet: nothing to remind about
  if (isLoading || !data) return <Skeleton className="h-40" />
  const on = data.enabled
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start gap-3">
        <IconTile icon={PBell} tone="sun" size="sm" />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{t('daily.reminder.title')}</h2>
          <p className="text-sm text-muted">{t('daily.reminder.sub')}</p>
        </div>
        <Switch on={on} label={t('daily.reminder.on')} onChange={(v) => save.mutate({ enabled: v })} />
      </div>
      {on && (
        <>
          <div>
            <p className="mb-2 text-sm font-semibold text-fg">{t('daily.reminder.time')}</p>
            <div className="flex flex-wrap items-center gap-2">
              {TIMES.map((tm) => (
                <button key={tm} type="button" aria-pressed={data.time === tm} onClick={() => save.mutate({ time: tm })}
                  className={cn('h-10 cursor-pointer rounded-full border px-3.5 text-sm font-bold tabular-nums', data.time === tm ? 'border-primary bg-primary-soft text-primary' : 'border-line text-fg hover:border-primary/40')}>
                  {tm}
                </button>
              ))}
              <input type="time" value={data.time} aria-label={t('daily.reminder.time')} onChange={(e) => e.target.value && save.mutate({ time: e.target.value })}
                className="h-10 rounded-full border border-line bg-surface px-3 text-sm font-bold text-fg" />
            </div>
          </div>
          <PushToggle />
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
            <span className="text-sm font-semibold text-fg">{t('daily.reminder.evening')}</span>
            <Switch on={data.evening} label={t('daily.reminder.evening')} onChange={(v) => save.mutate({ evening: v })} />
          </label>
        </>
      )}
    </Card>
  )
}
