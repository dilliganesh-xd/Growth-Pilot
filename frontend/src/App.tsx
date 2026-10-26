import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout, PageLoader, RequireAuth, ScrollToTop } from './components/layout'
import Landing from './pages/Landing'
import Start from './pages/Start'

const Interview = lazy(() => import('./pages/Interview'))
const Results = lazy(() => import('./pages/Results'))
const Plans = lazy(() => import('./pages/Plans'))
const Welcome = lazy(() => import('./pages/Welcome'))
const Home = lazy(() => import('./pages/app/Home'))
const Path = lazy(() => import('./pages/app/Path'))
const Campaign = lazy(() => import('./pages/app/Campaign'))
const Month = lazy(() => import('./pages/app/Month'))
const Posters = lazy(() => import('./pages/app/Posters'))
const Pack = lazy(() => import('./pages/app/Pack'))
const Packs = lazy(() => import('./pages/app/Packs'))
const PackDetail = lazy(() => import('./pages/app/Packs').then((m) => ({ default: m.PackDetail })))
const Help = lazy(() => import('./pages/app/Help'))
const ChallengeDay = lazy(() => import('./pages/app/ChallengeDay'))
const Learn = lazy(() => import('./pages/app/Learn'))
const Lesson = lazy(() => import('./pages/app/Lesson'))
const Coach = lazy(() => import('./pages/app/Coach'))
const Studio = lazy(() => import('./pages/app/Studio'))
const ContentPlan = lazy(() => import('./pages/app/ContentPlan'))
const MyBusiness = lazy(() => import('./pages/app/MyBusiness'))
const Checkin = lazy(() => import('./pages/app/Checkin'))
const WeeklyReport = lazy(() => import('./pages/app/WeeklyReport'))
const Legal = lazy(() => import('./pages/Legal'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/start" element={<Start />} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/results" element={<RequireAuth><Results /></RequireAuth>} />
          <Route path="/plans" element={<RequireAuth><Plans /></RequireAuth>} />
          <Route path="/welcome" element={<RequireAuth><Welcome /></RequireAuth>} />
          <Route path="/app" element={<RequireAuth needPlan><AppLayout /></RequireAuth>}>
            <Route index element={<Home />} />
            <Route path="challenge" element={<Navigate to="/app/plan" replace />} />
            <Route path="challenge/:day" element={<ChallengeDay />} />
            <Route path="plan" element={<Path />} />
            <Route path="week" element={<Navigate to="/app/campaign" replace />} />
            <Route path="campaign" element={<Campaign />} />
            <Route path="month" element={<Month />} />
            <Route path="learn" element={<Learn />} />
            <Route path="learn/:slug" element={<Lesson />} />
            <Route path="coach" element={<Coach />} />
            <Route path="studio" element={<Studio />} />
            <Route path="studio/posters" element={<Posters />} />
            <Route path="studio/pack" element={<Pack />} />
            <Route path="packs" element={<Packs />} />
            <Route path="packs/:code" element={<PackDetail />} />
            <Route path="help" element={<Help />} />
            <Route path="content" element={<ContentPlan />} />
            <Route path="me" element={<MyBusiness />} />
            <Route path="checkin" element={<Checkin />} />
            <Route path="report/weekly" element={<WeeklyReport />} />
          </Route>
          <Route path="/terms" element={<Legal doc="terms" />} />
          <Route path="/privacy" element={<Legal doc="privacy" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}
