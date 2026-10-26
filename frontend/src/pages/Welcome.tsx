import { Confetti as PConfetti } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { FlowLayout } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { Card } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { useMe } from '@/lib/queries'

export default function Welcome() {
  const { t } = useT()
  const { data: me } = useMe()
  const [params] = useSearchParams()
  const p = params.get('tier')
  const tier = p === 'growth' || p === 'pro' ? p : 'sprint'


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
          {/* One tap from payment to Day 1 of the path. */}
          <ButtonLink to="/app/challenge/1" size="xl" block className="mt-8">
            {t('welcome.cta')} <ArrowRight className="h-5 w-5" />
          </ButtonLink>
          <ButtonLink to="/app" variant="ghost" block className="mt-2">{t('welcome.home')}</ButtonLink>
          <p className="mt-6 rounded-2xl bg-surface-2 p-3 text-sm text-muted">{t('welcome.install')}</p>
        </Card>
      </div>
    </FlowLayout>
  )
}
