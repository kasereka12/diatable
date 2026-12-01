import * as Linking from 'expo-linking'
import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError } from '@supabase/supabase-js'
import { fetchProfile } from '@diatable/core'
import { supabase } from '@/lib/supabase'

/**
 * Email/password sign-in and sign-up for the mobile app, through Supabase
 * Auth directly (supabase.auth), not the auth-login / auth-signup Edge
 * Functions used by the web.
 *
 * Why: those functions exist for the browser (Origin allowlist = CSRF
 * protection), and reject native clients, which send no Origin. Their other
 * checks are not lost in practice:
 * - rate limiting: Supabase Auth applies its own per-IP limits;
 * - suspended / banned accounts: checked right after sign-in below (and on
 *   every profile load in SessionProvider), the session is ended at once.
 *   Note: the Edge Function's check never was a hard barrier either, since
 *   the Auth API is public; the server-side fix is to ban in Supabase Auth.
 *
 * On success the session is persisted (encrypted) and SessionProvider picks
 * it up via onAuthStateChange; the layouts then redirect by role.
 */

/** Error with a translation key (under mobile.auth.errors) for the UI. */
export class AuthFormError extends Error {
  constructor(readonly messageKey: AuthErrorKey) {
    super(messageKey)
    this.name = 'AuthFormError'
  }
}

export type AuthErrorKey =
  | 'missing_fields'
  | 'invalid_credentials'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'already_registered'
  | 'weak_password'
  | 'account_suspended'
  | 'account_banned'
  | 'network'
  | 'generic'

export interface Credentials {
  email: string
  password: string
}

export type SignUpResult = 'signed_in' | 'check_email'

function toFormError(error: unknown): AuthFormError {
  if (error instanceof AuthFormError) return error
  if (isAuthRetryableFetchError(error)) return new AuthFormError('network')
  if (isAuthWeakPasswordError(error)) return new AuthFormError('weak_password')
  if (isAuthApiError(error)) {
    switch (error.code) {
      case 'invalid_credentials': return new AuthFormError('invalid_credentials')
      case 'email_not_confirmed': return new AuthFormError('email_not_confirmed')
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit': return new AuthFormError('rate_limited')
      case 'user_already_exists':
      case 'email_exists': return new AuthFormError('already_registered')
      case 'weak_password': return new AuthFormError('weak_password')
      case 'user_banned': return new AuthFormError('account_banned')
    }
    if (error.status === 429) return new AuthFormError('rate_limited')
  }
  return new AuthFormError('generic')
}

function normalise(credentials: Credentials): Credentials {
  const email = credentials.email.trim().toLowerCase()
  if (!email || !credentials.password) throw new AuthFormError('missing_fields')
  return { email, password: credentials.password }
}

/** Same rule as the web: a suspended or banned profile gets no session. */
async function endSessionIfBlocked(userId: string): Promise<void> {
  const profile = await fetchProfile(supabase, userId)
  if (profile && profile.status !== 'active') {
    await supabase.auth.signOut()
    throw new AuthFormError(profile.status === 'banned' ? 'account_banned' : 'account_suspended')
  }
}

export async function signInWithPassword(credentials: Credentials): Promise<void> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword(normalise(credentials))
    if (error) throw error
    await endSessionIfBlocked(data.user.id)
  } catch (error) {
    throw toFormError(error)
  }
}

/**
 * Creates a client account. The role is never sent: the profile trigger
 * defaults to 'client' (drivers and vendors are onboarded elsewhere).
 * Returns 'check_email' when the project requires email confirmation; the
 * confirmation link comes back to diatable://auth/callback (exp://… in
 * Expo Go), which must be in the Supabase Auth redirect URLs.
 */
export async function signUp(credentials: Credentials & { fullName: string }): Promise<SignUpResult> {
  try {
    const { email, password } = normalise(credentials)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: credentials.fullName.trim() || undefined },
        emailRedirectTo: Linking.createURL('/auth/callback'),
      },
    })
    if (error) throw error
    return data.session ? 'signed_in' : 'check_email'
  } catch (error) {
    throw toFormError(error)
  }
}

/** Clears the local (encrypted) session. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}
