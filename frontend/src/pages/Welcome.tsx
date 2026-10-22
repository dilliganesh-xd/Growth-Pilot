import { Confetti as PConfetti } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FlowLayout } from '@/components/layout'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { refreshAll, useMe } from '@/lib/queries'

export default function Welcome() {
  const { t } = useT()
  const nav = useNavigate()
  const { data: me } = useMe()
  const [params] = useSearchParams()
  const tier = params.get('tier') === 'growth' ? 'growth' : 'sprint'

  // One tap from payment to Day 1: start the challenge if needed, then open it.
  const start = useMutation({
    mutationFn: () => api.post('challenge/start'),
    onSettled: async () => {
      await refreshAll()
      nav('/app/challenge/1')
    },
  })

  return (
    <FlowLayout>
      <div className="mx-auto max-w-md pt-6">
        <Card className="p-8 text-center">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-success-soft text-success"
          >
            <PConfetti weight="fill" className="h-10 w-10" />
          </motion.div>
          <h1 className="mt-6 text-3xl font-extrabold">{t('welcome.title', { name: me?.first_name ?? '' })}</h1>
          <p className="mt-2 text-lg text-muted">{t(`welcome.${tier}`)}</p>
          <Button size="xl" block className="mt-8" loading={start.isPending} onClick={() => start.mutate()}>
            {t('welcome.cta')} <ArrowRight className="h-5 w-5" />
          </Button>
          <ButtonLink to="/app" variant="ghost" block className="mt-2">{t('welcome.home')}</ButtonLink>
          <p className="mt-6 rounded-2xl bg-surface-2 p-3 text-sm text-muted">{t('welcome.install')}</p>
        </Card>
      </div>
    </FlowLayout>
  )
}
