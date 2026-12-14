import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const backend = 'http://127.0.0.1:8010'

// `npm run build:demo` (mode "demo", see .env.demo): backend-free demo for static hosting,
// with relative paths and no service worker.
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  return {
    base: demo ? './' : '/',
    build: demo ? { outDir: 'dist-demo' } : {},
    plugins: [
      react(),
      tailwindcss(),
      !demo && VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'Growth Pilot - Growth Coach',
          short_name: 'Growth Pilot',
          description: 'AI marketing for small businesses: ads, posts and WhatsApp leads, in your language.',
          theme_color: '#16163F',
          background_color: '#F7F5FA',
          display: 'standalone',
          start_url: '/app',
          scope: '/',
          lang: 'en',
          icons: [
            { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Phone notifications: public/push-sw.js shows each push and opens the app on tap.
          importScripts: ['/push-sw.js'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/admin\//, /^\/static\//, /^\/media\//],
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          // PDF export libraries load only when someone downloads a report; don't make every visitor cache them.
          globIgnores: ['**/brand/**', '**/jspdf*.js', '**/html2canvas*.js', '**/purify*.js', '**/index.es-*.js' /* jsPDF's polyfill chunk */],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
              handler: 'CacheFirst',
              options: { cacheName: 'google-fonts', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5180,
      strictPort: true,
      proxy: {
        '/api': { target: backend, changeOrigin: false },
        '/admin': { target: backend, changeOrigin: false },
        '/static': { target: backend, changeOrigin: false },
        '/media': { target: backend, changeOrigin: false },
        '/w/': { target: backend, changeOrigin: false },
        '/mcp': { target: backend, changeOrigin: false },
      },
    },
  }
})
