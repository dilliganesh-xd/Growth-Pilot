import { Compass } from 'lucide-react'
import { FlowLayout } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { useT } from '@/i18n'

export default function NotFound() {
  const { t } = useT()
  return (
    <FlowLayout>
      <div className="mx-auto max-w-sm py-16 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-brand-50 text-brand-600"><Compass className="h-8 w-8" /></span>
        <h1 className="mt-5 text-2xl font-extrabold">{t('notFound.title')}</h1>
        <p className="mt-2 text-muted">{t('notFound.body')}</p>
        <ButtonLink to="/" size="lg" className="mt-6">{t('notFound.cta')}</ButtonLink>
      </div>
    </FlowLayout>
  )
}
