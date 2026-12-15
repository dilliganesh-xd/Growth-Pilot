import { ArrowLeft as PArrowLeft, House, MagicWand, Megaphone, Storefront, Users } from '@phosphor-icons/react'
import { BetaBadge, FeedbackButton } from './beta'
import { WifiOff } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { useT } from '@/i18n'
import { useMe } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { LanguageSwitcher, Logo, LogoMark, ThemeToggle } from './brand'
import { Button } from './ui/button'

export const EASE = [0.22, 1, 0.36, 1] as const

export function PageLoader() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <div className="relative grid h-16 w-16 place-items-center">
        <span className="absolute inset-0 animate-pulse-ring rounded-2xl" />
        <LogoMark className="h-12 w-12 animate-float" />
      </div>
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useT()
  return (
    <div className="mx-auto max-w-sm py-16 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-warning-soft text-warning">
        <WifiOff className="h-7 w-7" />
      </div>
      <h2 className="text-lg font-bold">{t('common.errorTitle')}</h2>
      <p className="mt-1 text-muted">{t('common.errorBody')}</p>
      {onRetry && <Button className="mt-5" variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  )
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

function OfflineBar() {
  const { t } = useT()
  const online = useOnline()
  if (online) return null
  return (
    <div className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-warning-soft px-4 py-2 text-sm font-semibold text-warning" role="status">
      <WifiOff className="h-4 w-4" /> {t('common.offline')}
    </div>
  )
}

export function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  return null
}

/** Fades and lifts page content in on route change. No filter: it would unpin fixed bars inside pages. */
export function PageEnter({ children, k, className }: { children: ReactNode; k?: string; className?: string }) {
  return (
    <motion.div
      key={k}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/** Where "back" goes when the page was opened directly (no earlier screen in this app). */
function parentOf(path: string, loggedIn: boolean) {
  if (path.startsWith('/app/')) {
    const top = `/${path.split('/').filter(Boolean).slice(0, 2).join('/')}`
    const lists = ['/app/studio', '/app/ads', '/app/packs']
    return top !== path && lists.includes(top) ? top : '/app'
  }
  if (path === '/plans') return loggedIn ? '/app' : '/'
  return loggedIn ? '/app' : '/'
}

/** One back button for every screen: the previous screen when there is one, else the page's parent. */
export function BackButton({ className }: { className?: string }) {
  const { t } = useT()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const { data: me } = useMe()
  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) nav(-1)
    else nav(parentOf(pathname, !!me?.interview_completed), { replace: true })
  }
  return (
    <button type="button" onClick={back} aria-label={t('common.back')}
      className={cn('grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-2', className)}>
      <PArrowLeft weight="bold" className="h-5 w-5" />
    </button>
  )
}

/** Focused, distraction-free layout for sign-up, interview, results and plans. */
export function FlowLayout({ children, progress, right, wide }: { children: ReactNode; progress?: number; right?: ReactNode; wide?: boolean }) {
  const { data: me } = useMe()
  return (
    <div className="relative min-h-dvh bg-app">
      <OfflineBar />
      <header className="sticky top-0 z-30 px-3 sm:px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}>
        <div className={cn('glass relative mx-auto flex h-14 items-center justify-between gap-3 overflow-hidden rounded-full border border-line-strong pl-2 pr-2 shadow-card', wide ? 'max-w-5xl' : 'max-w-3xl')}>
          <div className="flex min-w-0 items-center gap-2">
            <BackButton />
            <Logo to={me?.interview_completed ? '/app' : '/'} className="[&>span]:hidden min-[400px]:[&>span]:inline" />
          </div>
          <div className="flex items-center gap-1.5">
            {right}
            <LanguageSwitcher loggedIn={!!me} compact />
            <ThemeToggle />
          </div>
          {progress !== undefined && (
            <div className="absolute inset-x-0 bottom-0 h-0.5 bg-surface-3/60">
              <motion.div className="h-full rounded-r-full bg-brand" initial={false} animate={{ width: `${progress}%` }} transition={{ duration: 0.6, ease: EASE }} />
            </div>
          )}
        </div>
      </header>
      <main className={cn('relative mx-auto px-4 pb-16 pt-6 sm:pt-10', wide ? 'max-w-5xl' : 'max-w-2xl')}>{children}</main>
    </div>
  )
}

/** Home and the four studios: Learn (Skilling), Create (Creative), Market (Marketing), Assistant. Profile is the avatar. */
const NAV = [
  // v2: Home, Create (posts, posters, videos), Ads, Leads and the Business (brand kit, page and links).
  { to: '/app', key: 'home', icon: House, end: true },
  { to: '/app/studio', key: 'createTab', icon: MagicWand, end: false },
  { to: '/app/ads', key: 'ads', icon: Megaphone, end: false },
  { to: '/app/leads', key: 'leads', icon: Users, end: false },
  { to: '/app/me', key: 'business', icon: Storefront, end: false },
] as const

export function AppLayout() {
  const { t } = useT()
  const { data: me } = useMe()
  const { pathname } = useLocation()
  const outlet = useOutlet()
  const immersive = pathname.startsWith('/app/coach')
  // A day is a focused flow with its own button at the bottom, so the tab bar steps aside.
  const focus = pathname.startsWith('/app/day/')
  // Every screen below the five tabs gets a back button.
  const sub = !NAV.some((n) => n.to === pathname.replace(/\/$/, ''))
  const initial = (me?.first_name || '?').slice(0, 1).toUpperCase()

  return (
    <div className="relative min-h-dvh bg-app">
      <OfflineBar />
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}>
        <div className={cn('glass mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 rounded-full border border-line-strong pr-2 shadow-card sm:gap-3', sub ? 'pl-2' : 'pl-3 sm:pl-4')}>
          <div className="flex min-w-0 items-center gap-2">
            {sub && <BackButton />}
            {/* On small phones the header holds feedback, language, theme and me: the logo shows its mark only. */}
            <Logo to="/app" className={sub ? '[&>span]:hidden min-[480px]:[&>span]:inline' : '[&>span]:hidden min-[420px]:[&>span]:inline'} />
            <BetaBadge className="hidden min-[430px]:inline-flex" />
          </div>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map(({ to, key, end }) => (
              <NavLink key={key} to={to} end={end} className="relative rounded-full px-3 py-2 text-[14.5px] font-semibold xl:px-4">
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-contrast" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                    )}
                    <span className={cn('relative transition-colors', isActive ? 'text-contrast-fg' : 'text-muted hover:text-fg')}>{t(`nav.${key}`)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <FeedbackButton />
            <LanguageSwitcher loggedIn compact />
            <ThemeToggle />
            <NavLink to="/app/me" className="grid h-10 w-10 place-items-center rounded-full bg-accent font-display text-sm font-bold text-white ring-2 ring-surface" aria-label={t('nav.me')}>
              {initial}
            </NavLink>
          </div>
        </div>
      </header>

      <main className={cn('relative mx-auto max-w-3xl px-4', immersive ? 'pb-0 pt-0' : 'pb-32 pt-5 lg:pb-16 lg:pt-8')}>
        {import.meta.env.VITE_DEMO === '1' && !immersive && (
          <p className="mb-4 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-center text-xs text-muted">
            <b className="text-fg">{t('demo.bannerTag')}</b> · {t('demo.banner')}
          </p>
        )}
        <PageEnter k={pathname}>{outlet}</PageEnter>
      </main>

      {!immersive && !focus && (
        <nav className="fixed inset-x-3 bottom-3 z-30 lg:hidden" style={{ marginBottom: 'env(safe-area-inset-bottom)' }} aria-label="Main">
          <div className="glass mx-auto grid max-w-md grid-cols-5 rounded-[26px] border border-line p-1.5 shadow-pop">
            {NAV.map(({ to, key, icon: Icon, end }) => (
              <NavLink key={key} to={to} end={end} className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10.5px] font-semibold">
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-[20px] bg-surface-2 dark:bg-primary-soft" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />
                    )}
                    <Icon weight={isActive ? 'fill' : 'regular'} className={cn('relative h-[23px] w-[23px] transition-colors', isActive ? 'text-fg dark:text-primary' : 'text-subtle')} />
                    <span className={cn('relative max-w-full truncate px-1 transition-colors', isActive ? 'text-fg dark:text-primary' : 'text-subtle')}>{t(`nav.${key}`)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}

export function RequireAuth({ children, needInterview = true, needPlan = false }: { children: ReactNode; needInterview?: boolean; needPlan?: boolean }) {
  const { data: me, isLoading, isError, refetch } = useMe()
  const loc = useLocation()
  if (isLoading) return <PageLoader />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  if (!me) return <Navigate to={`/start?next=${encodeURIComponent(loc.pathname)}`} replace />
  if (needInterview && !me.interview_completed) return <Navigate to="/describe" replace />
  // After the free trial owners still open the app (their profile and progress); new work asks for a plan.
  if (needPlan && !me.has_plan && !me.member && !loc.pathname.startsWith('/app/me')) return <Navigate to="/plans" replace />
  return <>{children}</>
}

export function PageHeader({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-[30px] leading-[1.06] tracking-[-0.035em] sm:text-[40px]">{title}</h1>
        {sub && <p className="mt-1.5 text-muted text-pretty">{sub}</p>}
      </div>
      {action}
    </div>
  )
}
