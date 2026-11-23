import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout, PageLoader, RequireAuth, ScrollToTop } from './components/layout'
import Landing from './pages/Landing'
import Start from './pages/Start'

const Interview = lazy(() => import('./pages/Interview'))
const Results = lazy(() => import('./pages/Results'))
const Score = lazy(() => import('./pages/Score'))
const Tour = lazy(() => import('./pages/Tour'))
const Plans = lazy(() => import('./pages/Plans'))
const Welcome = lazy(() => import('./pages/Welcome'))
const Today = lazy(() => import('./pages/app/Today'))
const Day = lazy(() => import('./pages/app/Day'))
const Plan = lazy(() => import('./pages/app/Plan'))
const Skilling = lazy(() => import('./pages/app/Skilling'))
const Marketing = lazy(() => import('./pages/app/Marketing'))
const Video = lazy(() => import('./pages/app/Video'))
const Campaign = lazy(() => import('./pages/app/Campaign'))
const Month = lazy(() => import('./pages/app/Month'))
const Posters = lazy(() => import('./pages/app/Posters'))
const Pack = lazy(() => import('./pages/app/Pack'))
const Packs = lazy(() => import('./pages/app/Packs'))
const Missions = lazy(() => import('./pages/app/Missions'))
const MissionDetail = lazy(() => import('./pages/app/Missions').then((m) => ({ default: m.MissionDetailPage })))
const PackDetail = lazy(() => import('./pages/app/Packs').then((m) => ({ default: m.PackDetail })))
const Learn = lazy(() => import('./pages/app/Learn'))
const Lesson = lazy(() => import('./pages/app/Lesson'))
const Coach = lazy(() => import('./pages/app/Coach'))
const Studio = lazy(() => import('./pages/app/Studio'))
const ContentPlan = lazy(() => import('./pages/app/ContentPlan'))
const Waitlist = lazy(() => import('./pages/Waitlist'))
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
          <Route path="/waitlist" element={<Waitlist />} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/score" element={<Score />} />
          <Route path="/tour" element={<RequireAuth needPlan><Tour /></RequireAuth>} />
          <Route path="/results" element={<RequireAuth><Results /></RequireAuth>} />
          <Route path="/plans" element={<RequireAuth><Plans /></RequireAuth>} />
          <Route path="/welcome" element={<RequireAuth needPlan><Welcome /></RequireAuth>} />
          <Route path="/goal" element={<RequireAuth needPlan><Welcome /></RequireAuth>} />
          <Route path="/app" element={<RequireAuth needPlan><AppLayout /></RequireAuth>}>
            {/* The simple app: Today, a day (Learn -> Do -> Run) and the plan. */}
            <Route index element={<Today />} />
            <Route path="day/:n" element={<Day />} />
            <Route path="plan" element={<Plan />} />
            {/* The four studios (infographic, step 04). */}
            <Route path="skilling" element={<Skilling />} />
            <Route path="marketing" element={<Marketing />} />
            <Route path="studio/video" element={<Video />} />
            <Route path="challenge" element={<Navigate to="/app/plan" replace />} />
            <Route path="challenge/:day" element={<Navigate to="/app" replace />} />
            {/* Earlier tools: kept, but no longer linked from the app. */}
            <Route path="week" element={<Navigate to="/app/campaign" replace />} />
            <Route path="campaign" element={<Campaign />} />
            <Route path="month" element={<Month />} />
            <Route path="learn" element={<Learn />} />
            <Route path="learn/:slug" element={<Lesson />} />
            <Route path="coach" element={<Coach />} />
            <Route path="studio" element={<Studio />} />
            <Route path="studio/posters" element={<Posters />} />
            <Route path="studio/pack" element={<Pack />} />
            <Route path="missions" element={<Missions />} />
            <Route path="missions/:n" element={<MissionDetail />} />
            <Route path="packs" element={<Packs />} />
            <Route path="packs/:code" element={<PackDetail />} />
            <Route path="help" element={<Navigate to="/app" replace />} />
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
