import { ChatsCircle, GraduationCap, House, MagicWand, Storefront } from '@phosphor-icons/react'
import { WifiOff } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, NavLink, useLocation, useOutlet } from 'react-router-dom'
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

/** Focused, distraction-free layout for sign-up, interview, results and plans. */
export function FlowLayout({ children, progress, right, wide }: { children: ReactNode; progress?: number; right?: ReactNode; wide?: boolean }) {
  const { data: me } = useMe()
  return (
    <div className="relative min-h-dvh bg-app">
      <OfflineBar />
      <header className="sticky top-0 z-30 px-3 sm:px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}>
        <div className={cn('glass relative mx-auto flex h-14 items-center justify-between gap-3 overflow-hidden rounded-full border border-line-strong pl-4 pr-2 shadow-card', wide ? 'max-w-5xl' : 'max-w-3xl')}>
          <Logo to={me?.interview_completed ? '/app' : '/'} />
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

const NAV = [
  { to: '/app', key: 'home', icon: House, end: true },
  { to: '/app/learn', key: 'learn', icon: GraduationCap, end: false },
  { to: '/app/coach', key: 'coach', icon: ChatsCircle, end: false },
  { to: '/app/studio', key: 'studio', icon: MagicWand, end: false },
  { to: '/app/me', key: 'me', icon: Storefront, end: false },
] as const

export function AppLayout() {
  const { t } = useT()
  const { data: me } = useMe()
  const { pathname } = useLocation()
  const outlet = useOutlet()
  const immersive = pathname.startsWith('/app/coach')
  const initial = (me?.first_name || '?').slice(0, 1).toUpperCase()

  return (
    <div className="relative min-h-dvh bg-app">
      <OfflineBar />
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}>
        <div className="glass mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 rounded-full border border-line-strong pl-4 pr-2 shadow-card">
          <Logo to="/app" />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(({ to, key, end }) => (
              <NavLink key={key} to={to} end={end} className="relative rounded-full px-4 py-2 text-[14.5px] font-semibold">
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
          <div className="flex items-center gap-2">
            <LanguageSwitcher loggedIn compact />
            <ThemeToggle />
            <NavLink to="/app/me" className="grid h-10 w-10 place-items-center rounded-full bg-accent font-display text-sm font-bold text-white ring-2 ring-surface" aria-label={t('nav.me')}>
              {initial}
            </NavLink>
          </div>
        </div>
      </header>

      <main className={cn('relative mx-auto max-w-3xl px-4', immersive ? 'pb-0 pt-0' : 'pb-32 pt-5 md:pb-16 md:pt-8')}>
        <PageEnter k={pathname}>{outlet}</PageEnter>
      </main>

      {!immersive && (
        <nav className="fixed inset-x-3 bottom-3 z-30 md:hidden" style={{ marginBottom: 'env(safe-area-inset-bottom)' }} aria-label="Main">
          <div className="glass mx-auto grid max-w-md grid-cols-5 rounded-[26px] border border-line p-1.5 shadow-pop">
            {NAV.map(({ to, key, icon: Icon, end }) => (
              <NavLink key={key} to={to} end={end} className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10.5px] font-semibold">
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-[20px] bg-surface-2 dark:bg-primary-soft" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />
                    )}
                    <Icon weight={isActive ? 'fill' : 'regular'} className={cn('relative h-[23px] w-[23px] transition-colors', isActive ? 'text-fg dark:text-primary' : 'text-subtle')} />
                    <span className={cn('relative max-w-full truncate px-1 transition-colors', isActive ? 'text-fg dark:text-primary' : 'text-subtle')}>{t(key === 'me' ? 'nav.meShort' : `nav.${key}`)}</span>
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
  if (needInterview && !me.interview_completed) return <Navigate to="/interview" replace />
  if (needPlan && !me.has_plan && !loc.pathname.startsWith('/app/me')) return <Navigate to="/results" replace />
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
