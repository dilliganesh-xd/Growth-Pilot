import { BookOpen, Home, MessageCircleHeart, Sparkles, Store, WifiOff } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useT } from '@/i18n'
import { useMe } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { LanguageSwitcher, Logo } from './brand'
import { Button } from './ui/button'
import { Spinner } from './ui/primitives'

export function PageLoader() {
  return (
    <div className="grid min-h-[50dvh] place-items-center">
      <Spinner className="h-8 w-8" />
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useT()
  return (
    <div className="mx-auto max-w-sm py-16 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-sun-50 text-sun-700">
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
    <div className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-sun-50 px-4 py-2 text-sm font-semibold text-sun-700" role="status">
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

/** Focused, distraction-free layout for sign-up, interview, results and plans. */
export function FlowLayout({ children, progress, right, wide }: { children: ReactNode; progress?: number; right?: ReactNode; wide?: boolean }) {
  const { data: me } = useMe()
  return (
    <div className="min-h-dvh bg-glow">
      <OfflineBar />
      <header className="sticky top-0 z-30 border-b border-line/60 bg-white/85 backdrop-blur">
        <div className={cn('mx-auto flex h-16 items-center justify-between gap-3 px-4', wide ? 'max-w-5xl' : 'max-w-3xl')}>
          <Logo to={me?.interview_completed ? '/app' : '/'} />
          <div className="flex items-center gap-2">
            {right}
            <LanguageSwitcher loggedIn={!!me} />
          </div>
        </div>
        {progress !== undefined && (
          <div className="h-1 w-full bg-brand-50">
            <div className="h-full bg-gradient-to-r from-leaf-500 to-brand-600 transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
        )}
      </header>
      <main className={cn('mx-auto px-4 pb-16 pt-6 sm:pt-10', wide ? 'max-w-5xl' : 'max-w-2xl')}>{children}</main>
    </div>
  )
}

const NAV = [
  { to: '/app', key: 'home', icon: Home, end: true },
  { to: '/app/learn', key: 'learn', icon: BookOpen, end: false },
  { to: '/app/coach', key: 'coach', icon: MessageCircleHeart, end: false },
  { to: '/app/studio', key: 'studio', icon: Sparkles, end: false },
  { to: '/app/me', key: 'me', icon: Store, end: false },
] as const

export function AppLayout() {
  const { t } = useT()
  const { data: me } = useMe()
  const { pathname } = useLocation()
  const immersive = pathname.startsWith('/app/coach')
  const initial = (me?.first_name || '?').slice(0, 1).toUpperCase()

  return (
    <div className="min-h-dvh bg-canvas">
      <OfflineBar />
      <header className="sticky top-0 z-30 border-b border-line/60 bg-white/90 pt-safe backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Logo to="/app" />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(({ to, key, end }) => (
              <NavLink
                key={key}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn('rounded-full px-4 py-2 text-[15px] font-semibold transition-colors', isActive ? 'bg-brand-600 text-white' : 'text-body hover:bg-brand-50')
                }
              >
                {t(`nav.${key}`)}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher loggedIn compact />
            <NavLink to="/app/me" className="grid h-10 w-10 place-items-center rounded-full bg-leaf-100 text-sm font-bold text-leaf-700 ring-2 ring-white" aria-label={t('nav.me')}>
              {initial}
            </NavLink>
          </div>
        </div>
      </header>

      <main className={cn('mx-auto max-w-3xl px-4', immersive ? 'pb-0 pt-0' : 'pb-28 pt-5 md:pb-16 md:pt-8')}>
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-safe backdrop-blur md:hidden" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map(({ to, key, icon: Icon, end }) => (
            <NavLink
              key={key}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors', isActive ? 'text-brand-600' : 'text-muted')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn('grid h-8 w-12 place-items-center rounded-full transition-colors', isActive && 'bg-brand-50')}>
                    <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className="max-w-full truncate px-1">{t(`nav.${key}`)}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function RequireAuth({ children, needInterview = true }: { children: ReactNode; needInterview?: boolean }) {
  const { data: me, isLoading, isError, refetch } = useMe()
  const loc = useLocation()
  if (isLoading) return <PageLoader />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  if (!me) return <Navigate to={`/start?next=${encodeURIComponent(loc.pathname)}`} replace />
  if (needInterview && !me.interview_completed) return <Navigate to="/interview" replace />
  return <>{children}</>
}

export function PageHeader({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-muted text-pretty">{sub}</p>}
      </div>
      {action}
    </div>
  )
}
