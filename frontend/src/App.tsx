import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout, PageLoader, RequireAuth, ScrollToTop } from './components/layout'
import Landing from './pages/Landing'
import Start from './pages/Start'

// v2: from one line to a WhatsApp lead. No learning path: describe the business, then ads, posts and leads.
const Describe = lazy(() => import('./pages/Describe'))
const FirstAd = lazy(() => import('./pages/FirstAd'))
const PublicPage = lazy(() => import('./pages/PublicPage'))
const Plans = lazy(() => import('./pages/Plans'))
const Dashboard = lazy(() => import('./pages/app/Dashboard'))
const Ads = lazy(() => import('./pages/app/Ads'))
const AdNew = lazy(() => import('./pages/app/Ads').then((m) => ({ default: m.AdNew })))
const AdDetail = lazy(() => import('./pages/app/AdDetail'))
const Leads = lazy(() => import('./pages/app/Leads'))
const Results = lazy(() => import('./pages/app/Results'))
const Calendar = lazy(() => import('./pages/app/Calendar'))
const Ops = lazy(() => import('./pages/Ops'))
const MyPage = lazy(() => import('./pages/app/MyPage'))
const MetaConnect = lazy(() => import('./pages/app/MetaConnect'))
const Video = lazy(() => import('./pages/app/Video'))
const Campaign = lazy(() => import('./pages/app/Campaign'))
const Posters = lazy(() => import('./pages/app/Posters'))
const Pack = lazy(() => import('./pages/app/Pack'))
const Packs = lazy(() => import('./pages/app/Packs'))
const PackDetail = lazy(() => import('./pages/app/Packs').then((m) => ({ default: m.PackDetail })))
const Coach = lazy(() => import('./pages/app/Coach'))
const Studio = lazy(() => import('./pages/app/Studio'))
const Waitlist = lazy(() => import('./pages/Waitlist'))
const MyBusiness = lazy(() => import('./pages/app/MyBusiness'))
const Legal = lazy(() => import('./pages/Legal'))
const NotFound = lazy(() => import('./pages/NotFound'))

const home = <Navigate to="/app" replace />

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/start" element={<Start />} />
          <Route path="/waitlist" element={<Waitlist />} />
          <Route path="/describe" element={<Describe />} />
          <Route path="/first-ad" element={<FirstAd />} />
          <Route path="/p/:slug" element={<PublicPage />} />
          <Route path="/plans" element={<RequireAuth><Plans /></RequireAuth>} />
          <Route path="/ops" element={<RequireAuth needInterview={false}><Ops /></RequireAuth>} />
          {/* The learning version's screens (saved on the main branch) lead into v2. */}
          {['/interview', '/score'].map((p) => <Route key={p} path={p} element={<Navigate to="/describe" replace />} />)}
          {['/tour', '/results', '/welcome', '/goal'].map((p) => <Route key={p} path={p} element={home} />)}
          <Route path="/app" element={<RequireAuth needPlan><AppLayout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="ads" element={<Ads />} />
            <Route path="ads/new" element={<AdNew />} />
            <Route path="ads/:id" element={<AdDetail />} />
            <Route path="leads" element={<Leads />} />
            <Route path="results" element={<Results />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="page" element={<MyPage />} />
            <Route path="meta" element={<MetaConnect />} />
            <Route path="studio" element={<Studio />} />
            <Route path="studio/posters" element={<Posters />} />
            <Route path="studio/pack" element={<Pack />} />
            <Route path="studio/video" element={<Video />} />
            <Route path="campaign" element={<Campaign />} />
            <Route path="content" element={<Navigate to="/app/calendar" replace />} />
            <Route path="packs" element={<Packs />} />
            <Route path="packs/:code" element={<PackDetail />} />
            <Route path="coach" element={<Coach />} />
            <Route path="me" element={<MyBusiness />} />
            {['day/:n', 'plan', 'skilling', 'marketing', 'challenge', 'challenge/:day', 'week', 'month', 'learn', 'learn/:slug',
              'missions', 'missions/:n', 'help', 'checkin', 'report/weekly'].map((p) => <Route key={p} path={p} element={home} />)}
          </Route>
          <Route path="/terms" element={<Legal doc="terms" />} />
          <Route path="/privacy" element={<Legal doc="privacy" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}
