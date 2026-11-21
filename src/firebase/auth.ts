import { getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth'
import { firebaseApp } from './app.ts'

/**
 * Anonymous sign-in. Must happen while online the first time; after that the
 * user is persisted in IndexedDB, so a medic who goes offline stays signed in.
 */
export const auth = firebaseApp ? getAuth(firebaseApp) : null

let userPromise: Promise<User | null> | null = null

/** Resolves with the signed-in user, signing in anonymously if needed. Never throws. */
export function ensureSignedIn(): Promise<User | null> {
  if (!auth) return Promise.resolve(null)
  if (userPromise) return userPromise

  const authInstance = auth
  userPromise = new Promise<User | null>((resolve) => {
    const unsubscribe = onAuthStateChanged(authInstance, (user) => {
      unsubscribe()
      if (user) {
        resolve(user)
        return
      }
      signInAnonymously(authInstance)
        .then((credential) => resolve(credential.user))
        .catch((error: unknown) => {
          console.warn('[tagline] anonymous sign-in failed (offline?)', error)
          userPromise = null
          resolve(null)
        })
    })
  })
  return userPromise
}
