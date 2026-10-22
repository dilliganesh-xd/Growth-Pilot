import { FlowLayout } from '@/components/layout'
import { ButtonLink } from '@/components/ui/button'
import { IconTile } from '@/components/ui/primitives'
import { useT } from '@/i18n'
import { Compass as PCompass } from '@phosphor-icons/react'

export default function NotFound() {
  const { t } = useT()
  return (
    <FlowLayout>
      <div className="mx-auto max-w-sm py-16 text-center">
        <IconTile icon={PCompass} tone="brand" size="xl" className="mx-auto" />
        <h1 className="mt-5 text-2xl font-extrabold">{t('notFound.title')}</h1>
        <p className="mt-2 text-muted">{t('notFound.body')}</p>
        <ButtonLink to="/" size="lg" className="mt-6">{t('notFound.cta')}</ButtonLink>
      </div>
    </FlowLayout>
  )
}
