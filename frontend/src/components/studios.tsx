import {
  AddressBook as PAddressBook, ChartBar as PChartBar, ChatsCircle as PChats, Eye as PEye, Funnel as PFunnel, GraduationCap as PGraduation,
  Hourglass as PHourglass, MagicWand as PWand, Megaphone as PMegaphone, Tray as PTray, UsersThree as PUsers, Bell as PBell,
} from '@phosphor-icons/react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import { useMe } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { ButtonLink } from './ui/button'
import { Card, IconTile, type AppIcon } from './ui/primitives'

/** The four studios of the platform (infographic, step 04), sharing one business profile and one AI engine. */
export const STUDIOS: { key: 'skilling' | 'creative' | 'marketing' | 'assistant'; to: string; icon: AppIcon; color: string }[] = [
  { key: 'skilling', to: '/app/skilling', icon: PGraduation, color: '#1F9D55' },
  { key: 'creative', to: '/app/studio', icon: PWand, color: '#8B5CF6' },
  { key: 'marketing', to: '/app/marketing', icon: PMegaphone, color: '#2563EB' },
  { key: 'assistant', to: '/app/coach', icon: PChats, color: '#0E9384' },
]

/** One feature inside a studio: a screen to open, or an AI helper to pick below. */
export interface StudioItem { key: string; icon: AppIcon; color: string; to?: string; onClick?: () => void; badge?: ReactNode }

export function StudioHeader({ studio, right }: { studio: (typeof STUDIOS)[number]['key']; right?: ReactNode }) {
  const { t } = useT()
  const s = STUDIOS.find((x) => x.key === studio)!
  return (
    <div className="mb-6 flex items-start gap-4">
      <IconTile icon={s.icon} color={s.color} size="lg" />
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] leading-[1.06] tracking-[-0.035em] sm:text-[36px]">{t(`studios.${studio}.title`)}</h1>
        <p className="mt-1.5 text-muted text-pretty">{t(`studios.${studio}.sub`)}</p>
      </div>
      {right}
    </div>
  )
}

/** Tools that open their own screen: one row each, big tap target, arrow on the right. */
export function ToolList({ studio, items }: { studio: string; items: StudioItem[] }) {
  const { t } = useT()
  return (
    <div className="grid gap-2.5 sm:grid-cols-3">
      {items.map((x) => (
        <Link key={x.key} to={x.to!} className="group block cursor-pointer rounded-card focus-visible:outline-2 focus-visible:outline-primary">
          <Card className="flex h-full items-center gap-3.5 p-4 transition-[box-shadow,border-color] duration-200 group-hover:border-primary/30 group-hover:shadow-pop sm:flex-col sm:items-start">
            <IconTile icon={x.icon} color={x.color} size="md" />
            <div className="min-w-0 flex-1">
              <p className="font-bold leading-snug text-fg">{t(`studios.${studio}.items.${x.key}.t`)}</p>
              <p className="mt-0.5 text-[13px] text-muted">{t(`studios.${studio}.items.${x.key}.d`)}</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-subtle transition-transform duration-200 group-hover:translate-x-0.5 sm:hidden" />
          </Card>
        </Link>
      ))}
    </div>
  )
}

/** A section title with a short line that says what it is for. */
export function StudioSection({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[19px] font-bold">{title}</h2>
      {sub && <p className="mt-0.5 text-[14px] text-muted">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function StudioGrid({ studio, items }: { studio: string; items: StudioItem[] }) {
  const { t } = useT()
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {items.map((x) => {
        const body = (
          <Card className="h-full p-4 transition-[box-shadow,border-color] group-hover:border-primary/30 group-hover:shadow-pop">
            <div className="flex items-start justify-between gap-2">
              <IconTile icon={x.icon} color={x.color} size="md" />
              {x.badge}
            </div>
            <p className="mt-3 font-bold leading-snug text-fg">{t(`studios.${studio}.items.${x.key}.t`)}</p>
            <p className="mt-0.5 text-xs text-muted">{t(`studios.${studio}.items.${x.key}.d`)}</p>
          </Card>
        )
        return x.to ? (
          <Link key={x.key} to={x.to} className="group block cursor-pointer">{body}</Link>
        ) : (
          <button key={x.key} type="button" onClick={x.onClick} className="group block cursor-pointer text-left">{body}</button>
        )
      })}
    </div>
  )
}

/** Home: the four studios, one tap each. */
export function StudioTiles() {
  const { t } = useT()
  return (
    <section>
      <h2 className="mb-3 font-bold">{t('studios.title')}</h2>
      <div className="grid grid-cols-2 gap-2.5">
        {STUDIOS.map((s) => (
          <Link key={s.key} to={s.to} className="group block cursor-pointer">
            <Card className="h-full p-4 transition-[box-shadow,border-color] group-hover:border-primary/30 group-hover:shadow-pop">
              <IconTile icon={s.icon} color={s.color} size="md" />
              <p className="mt-3 font-bold leading-snug text-fg">{t(`studios.${s.key}.title`)}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{t(`studios.${s.key}.short`)}</p>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  )
}

const MORE_TOOLS: { key: string; icon: AppIcon }[] = [
  { key: 'crm', icon: PAddressBook }, { key: 'leads', icon: PFunnel }, { key: 'followups', icon: PBell },
  { key: 'inbox', icon: PTray }, { key: 'visibility', icon: PEye }, { key: 'analytics', icon: PChartBar },
]

/** Additional business tools from the infographic: subject to evaluation, shown as coming soon. */
export function ComingSoonTools() {
  const { t } = useT()
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">{t('studios.more.title')}</h2>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-muted">{t('common.soon')}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{t('studios.more.sub')}</p>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {MORE_TOOLS.map(({ key, icon: Icon }) => (
          <li key={key} className="flex items-center gap-2 rounded-2xl border border-dashed border-line px-3 py-2.5 text-sm font-semibold text-muted">
            <Icon weight="fill" className="h-4 w-4 shrink-0 text-subtle" /> {t(`studios.more.items.${key}`)}
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Free trial status on Home: days left, or "your free week is done" with the plans. */
export function TrialBanner({ className }: { className?: string }) {
  const { t, lang } = useT()
  const { data: me } = useMe()
  if (!me) return null
  if (me.beta?.invited && me.beta.ends_at) {
    const until = new Date(me.beta.ends_at).toLocaleDateString(lang === 'en' ? 'en-IN' : `${lang}-IN`, { day: 'numeric', month: 'long' })
    return (
      <p className={cn('flex items-center gap-3 rounded-2xl bg-primary-soft/70 px-4 py-3 text-sm font-semibold text-fg', className)}>
        <PHourglass weight="fill" className="h-5 w-5 shrink-0 text-primary" />{t('beta.until', { date: until })}
      </p>
    )
  }
  if (me.trial.active && me.tier === 'trial') {
    return (
      <Link to="/plans" className={cn('flex cursor-pointer items-center gap-3 rounded-2xl bg-primary-soft/70 px-4 py-3 hover:bg-primary-soft', className)}>
        <PHourglass weight="fill" className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 text-sm font-semibold text-fg">{t('trial.left', { n: me.trial.days_left })}</span>
        <span className="text-sm font-bold text-primary">{t('trial.seePlans')}</span>
        <ChevronRight className="h-4 w-4 text-primary" />
      </Link>
    )
  }
  if (!me.has_plan && me.trial.used) {
    return (
      <Card className={cn('border-warning/40 p-5', className)}>
        <div className="flex items-start gap-3">
          <IconTile icon={PUsers} tone="sun" size="md" />
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">{t('v2.pricing.overTitle')}</h2>
            <p className="mt-0.5 text-sm text-muted">{t('v2.pricing.overBody')}</p>
          </div>
        </div>
        <ButtonLink to="/plans" block size="lg" className="mt-4">{t('trial.choosePlan')} <ArrowRight className="h-5 w-5" /></ButtonLink>
      </Card>
    )
  }
  return null
}
