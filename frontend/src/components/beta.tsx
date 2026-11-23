import { ChatCircleText as PChat, Flask as PFlask, Smiley, SmileyAngry, SmileyMeh, SmileySad, SmileyWink } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { useErrorText } from './generator'
import { Button } from './ui/button'
import { Textarea } from './ui/primitives'
import { Sheet } from './ui/sheet'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { useMe } from '@/lib/queries'
import { cn } from '@/lib/utils'

/** "Beta" next to the logo, for owners who joined with an invite code. */
export function BetaBadge({ className }: { className?: string }) {
  const { t } = useT()
  const { data: me } = useMe()
  if (!me?.beta?.invited) return null
  return (
    <span className={cn('inline-flex h-6 items-center gap-1 rounded-full bg-primary-soft px-2 text-[11px] font-bold uppercase tracking-wide text-primary', className)}>
      <PFlask weight="fill" className="h-3.5 w-3.5" />{t('beta.badge')}
    </span>
  )
}

const FACES = [
  { Icon: SmileyAngry, color: '#D64545' }, { Icon: SmileySad, color: '#E07A1F' }, { Icon: SmileyMeh, color: '#B58A00' },
  { Icon: Smiley, color: '#1F9D55' }, { Icon: SmileyWink, color: '#0B8A5A' },
]

/** Feedback from any screen: a face (1-5) and a few words. Goes to the admin (Feedback) with the screen it came from. */
export function FeedbackButton({ className }: { className?: string }) {
  const { t } = useT()
  const errText = useErrorText()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [text, setText] = useState('')
  const send = useMutation({
    mutationFn: () => api.post('feedback', { rating, text, page: pathname }),
    onSuccess: () => {
      setOpen(false)
      setRating(null)
      setText('')
      toast.success(t('feedback.thanks'))
    },
    onError: (e) => toast.error(errText(e)),
  })
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t('feedback.open')} title={t('feedback.open')}
        className={cn('grid h-10 w-10 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg', className)}>
        <PChat weight="bold" className="h-5 w-5" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t('feedback.title')} description={t('feedback.sub')}>
        <fieldset>
          <legend className="text-sm font-semibold text-fg">{t('feedback.howFeel')}</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {FACES.map(({ Icon, color }, i) => (
              <button key={i} type="button" onClick={() => setRating(i + 1)} aria-pressed={rating === i + 1} aria-label={t(`feedback.rate.${i + 1}`)}
                className={cn('grid h-14 cursor-pointer place-items-center rounded-2xl border-2 transition-colors',
                  rating === i + 1 ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:border-line-strong')}>
                <Icon weight={rating === i + 1 ? 'fill' : 'regular'} className="h-8 w-8" style={{ color }} aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>
        <label htmlFor="fb-text" className="mt-4 block text-sm font-semibold text-fg">{t('feedback.textLabel')}</label>
        <Textarea id="fb-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('feedback.textPh')} maxLength={2000} className="mt-2" />
        <Button block size="lg" className="mt-4" disabled={!text.trim() && rating === null} loading={send.isPending} onClick={() => send.mutate()}>
          {t('feedback.send')}
        </Button>
      </Sheet>
    </>
  )
}
