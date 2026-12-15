import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import App from './App'
import './i18n'
import './index.css'
import { ensureCsrf } from './lib/api'
import { captureInvite } from './lib/invite'
import { queryClient } from './lib/queries'

ensureCsrf()
captureInvite()

// The static demo uses #/ URLs so any static host can serve it, in any folder, with no rewrite rules.
const Router = import.meta.env.VITE_DEMO === '1' ? HashRouter : BrowserRouter

// Demo build only: the floating guide through the whole flow (left out of normal builds).
const DemoGuide = import.meta.env.VITE_DEMO === '1' ? lazy(() => import('./demo/guide')) : null

// Old or shared section links (e.g. /#how) are not pages in the demo: open the landing page and scroll there.
const section = import.meta.env.VITE_DEMO === '1' ? location.hash.match(/^#([\w-]+)$/)?.[1] : undefined
if (section) {
  history.replaceState(null, '', `${location.pathname}${location.search}#/`)
  window.addEventListener('load', () => setTimeout(() => document.getElementById(section)?.scrollIntoView({ block: 'start' }), 400))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <Router>
          <App />
          {DemoGuide && <Suspense fallback={null}><DemoGuide /></Suspense>}
          <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: 'inherit', borderRadius: 16 } }} />
        </Router>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
