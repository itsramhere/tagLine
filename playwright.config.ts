import { defineConfig, devices } from '@playwright/test'

/**
 * Phase 9: one end-to-end smoke test against the production build.
 *
 * `webServer` builds first, so the tests exercise exactly what ships. The
 * default project blocks the service worker to keep runs deterministic; the
 * `pwa` project allows it for the offline checks.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: '**/pwa.spec.ts',
      use: { ...devices['Desktop Chrome'], serviceWorkers: 'block' },
    },
    {
      // Item 2: the offline checks need the real service worker.
      name: 'pwa',
      testMatch: '**/pwa.spec.ts',
      use: { ...devices['Desktop Chrome'], serviceWorkers: 'allow' },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
