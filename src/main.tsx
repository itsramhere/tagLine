import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import '@fontsource-variable/inter'
import App from './App.tsx'
import './index.css'

// Phase 8: precache the app shell so /medic opens with no network.
if (import.meta.env.PROD) {
  registerSW({ immediate: true })
}

// Firebase: Remote Config + sign-in + offline Firestore sync. Lazy so a build
// without `.env.local` still runs local-only. Retries when the network returns.
async function startFirebase() {
  const [{ startRemoteConfig }, { startFirestoreSync }] = await Promise.all([
    import('./firebase/remoteConfig.ts'),
    import('./firebase/firestore.ts'),
  ])
  void startRemoteConfig()
  await startFirestoreSync()
}
void startFirebase().catch((error: unknown) => console.warn('[tagline] Firebase start failed', error))
window.addEventListener('online', () => void startFirebase().catch(() => undefined))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
