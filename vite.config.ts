import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    /**
     * Phase 8: the offline app shell.
     *
     * The medic view has to open with no network after one visit, so the whole
     * build is precached. Firestore (Phase 3) keeps its own offline queue; this
     * only guarantees the code itself loads.
     */
    VitePWA({
      // Item 2: never swap the app out from under a medic. The new worker waits
      // until the Reload button in UpdateBar calls updateServiceWorker(true).
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Tagline',
        short_name: 'Tagline',
        description:
          'Offline-first mass-casualty triage with on-device and cloud AI. Decision support only — protocol rules decide.',
        theme_color: '#0b0f14',
        background_color: '#0b0f14',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // Explicit: the new worker must not take over until the medic clicks.
        skipWaiting: false,
        clientsClaim: false,
        runtimeCaching: [
          {
            // Demo-only tile cache so the board is not a blank grid offline.
            // OpenStreetMap's tile policy discourages bulk offline use; keep the
            // cache small and short-lived.
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/triage/**/*.ts'],
      exclude: ['src/triage/**/*.test.ts'],
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },
})
