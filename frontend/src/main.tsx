import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import App from './App'
import './i18n'
import './index.css'
import { ensureCsrf } from './lib/api'
import { queryClient } from './lib/queries'

ensureCsrf()

// The static demo uses #/ URLs so any static host can serve it, in any folder, with no rewrite rules.
const Router = import.meta.env.VITE_DEMO === '1' ? HashRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <Router>
          <App />
          <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: 'inherit', borderRadius: 16 } }} />
        </Router>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
