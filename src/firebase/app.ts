import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  CustomProvider,
  initializeAppCheck,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check'

/**
 * Firebase app bootstrap. App Check MUST initialize before any AI or Firestore
 * call, so every other module imports `firebaseApp` from here.
 *
 * App Check provider: reCAPTCHA Classic keys can no longer be registered with
 * App Check, so this project uses an App Check **debug token** (allowed by the
 * #BuildHybridAI rules). The token is registered in the Firebase console and
 * supplied via `VITE_APPCHECK_DEBUG_TOKEN`; setting
 * `FIREBASE_APPCHECK_DEBUG_TOKEN` before `initializeAppCheck` makes the SDK
 * exchange it for real App Check tokens. Rotate/delete it after judging.
 */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
} as const

/** False in unit tests / when `.env.local` is missing: the app then runs local-only. */
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? initializeApp(firebaseConfig)
  : null

function createAppCheck(app: FirebaseApp): AppCheck | null {
  if (typeof window === 'undefined') return null
  const debugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN
  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY

  try {
    if (debugToken) {
      ;(self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        debugToken
      // The debug token replaces attestation; the provider below is never
      // actually asked for a token while the debug token is set.
      return initializeAppCheck(app, {
        provider: new CustomProvider({
          getToken: () => Promise.reject(new Error('debug token in use')),
        }),
        isTokenAutoRefreshEnabled: true,
      })
    }
    if (siteKey) {
      return initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true,
      })
    }
  } catch (error) {
    console.warn('[tagline] App Check failed to initialize', error)
  }
  return null
}

export const appCheck: AppCheck | null = firebaseApp ? createAppCheck(firebaseApp) : null
