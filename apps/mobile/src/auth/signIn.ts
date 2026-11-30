import { supabase } from '@/lib/supabase'

/**
 * Where email/password sign-in and sign-up will be wired.
 *
 * TODO(étape 0): the auth Edge Functions (auth-login, auth-signup) reject
 * requests without an Origin header. Native apps send none, so these calls
 * would fail today. Once step 0 accepts native clients, implement both
 * exactly like apps/web/src/context/AuthContext.tsx:
 *   1. const res = await callEdgeFunction('auth-login', { email, password })
 *      (from '@/lib/supabase'; map 429 / invalid credentials / email not
 *      confirmed to user messages)
 *   2. await supabase.auth.setSession({ access_token, refresh_token })
 * The session is then persisted (encrypted) and SessionProvider picks it up
 * through onAuthStateChange; the root layouts redirect by role.
 */
export class SignInUnavailableError extends Error {
  constructor() {
    super('Sign-in from the mobile app is not available yet (auth Edge Functions require an Origin header, step 0).')
    this.name = 'SignInUnavailableError'
  }
}

export interface Credentials {
  email: string
  password: string
}

export async function signInWithPassword(credentials: Credentials): Promise<void> {
  void credentials
  throw new SignInUnavailableError()
}

export async function signUp(credentials: Credentials & { fullName: string }): Promise<void> {
  void credentials
  throw new SignInUnavailableError()
}

/** Works today: clears the local (encrypted) session. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}
