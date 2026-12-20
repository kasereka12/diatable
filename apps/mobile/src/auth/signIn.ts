import * as Linking from 'expo-linking'
import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError } from '@supabase/supabase-js'
import { fetchProfile, isStrongPassword, PHONE_OTP_CHANNEL, queryKeys } from '@diatable/core'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'
import { toMoroccanE164 } from './phone'
import { unregisterPushToken } from '@/features/notifications/push'
import { stopBackgroundTracking } from '@/features/driver/backgroundLocation'
import { track } from '@/lib/analytics'

/**
 * Sign-in for the mobile app. Main method: phone number + SMS code (below).
 * Secondary: email/password. Both go through Supabase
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
  | 'invalid_phone'
  | 'invalid_code'
  | 'sms_failed'
  | 'missing_name'
  | 'invalid_email'
  | 'email_taken'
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
      case 'over_email_send_rate_limit':
      case 'over_sms_send_rate_limit': return new AuthFormError('rate_limited')
      case 'otp_expired': return new AuthFormError('invalid_code')
      case 'sms_send_failed': return new AuthFormError('sms_failed')
      case 'validation_failed': return new AuthFormError('invalid_phone')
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

/**
 * Same rule as the web: a suspended or banned profile gets no session.
 * Read through the query cache with SessionProvider's key: the two reads made
 * right after sign-in (this check and the role) share one request.
 */
async function endSessionIfBlocked(userId: string): Promise<void> {
  const profile = await queryClient.fetchQuery({
    queryKey: queryKeys.profile(userId),
    queryFn: () => fetchProfile(supabase, userId),
    staleTime: 0,
  })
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
    track('login', { method: 'email' })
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
    if (!isStrongPassword(password)) throw new AuthFormError('weak_password')
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: credentials.fullName.trim() || undefined },
        emailRedirectTo: Linking.createURL('/auth/callback'),
      },
    })
    if (error) throw error
    track('sign_up', { method: 'email', role: 'client' })
    return data.session ? 'signed_in' : 'check_email'
  } catch (error) {
    throw toFormError(error)
  }
}

// ─── Phone (main sign-in method on mobile) ────────────────────────────────────
// One flow for sign-in and sign-up: the code creates the account on first
// use (role defaults to 'client'). Codes are sent by the project's provider
// (Twilio Verify, configured in the Supabase dashboard) on WhatsApp, see
// PHONE_OTP_CHANNEL in core.

/** Sends a one-time code (WhatsApp). Returns the normalised E.164 number. */
export async function sendPhoneCode(rawPhone: string): Promise<string> {
  const phone = toMoroccanE164(rawPhone)
  if (!phone) throw new AuthFormError('invalid_phone')
  try {
    const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: PHONE_OTP_CHANNEL } })
    if (error) throw error
    return phone
  } catch (error) {
    throw toFormError(error)
  }
}

/** Checks the code; on success the session is stored and the layouts redirect. */
export async function verifyPhoneCode(phone: string, code: string): Promise<void> {
  try {
    const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' })
    if (error) throw error
    if (data.user) await endSessionIfBlocked(data.user.id)
    // A new phone account is counted as sign_up on the welcome screen.
    track('login', { method: 'phone' })
  } catch (error) {
    throw toFormError(error)
  }
}

/** First visit after a phone sign-up: the profile has no name yet. */
export async function saveFullName(userId: string, fullName: string): Promise<void> {
  const name = fullName.trim().replace(/\s+/g, ' ')
  if (!name) throw new AuthFormError('missing_name')
  try {
    // core's hand-written Database type lacks the Relationships entries newer
    // supabase-js expects, so .update() is typed `never` (the web casts the
    // same way). RLS "Users can update own profile" allows this update.
    const profiles = supabase.from('profiles') as unknown as {
      update: (values: { full_name: string }) => { eq: (column: 'id', value: string) => PromiseLike<{ error: Error | null }> }
    }
    const { error } = await profiles.update({ full_name: name }).eq('id', userId)
    if (error) throw error
  } catch (error) {
    throw toFormError(error)
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * Adds (or changes) the e-mail of the signed-in account, mainly for phone
 * accounts. Supabase sends a confirmation link to the address; the account's
 * e-mail changes only once it is clicked (a trigger then copies it to the
 * profile, and account-email sends the welcome mail). Until then the
 * address waits in user.new_email.
 */
export async function addEmail(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase()
  if (!EMAIL_RE.test(email)) throw new AuthFormError('invalid_email')
  try {
    const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: Linking.createURL('/auth/callback') })
    if (error) {
      if (isAuthApiError(error) && (error.code === 'email_exists' || error.code === 'user_already_exists')) throw new AuthFormError('email_taken')
      throw error
    }
  } catch (error) {
    throw toFormError(error)
  }
}

/** True when the text looks like an e-mail (same rule as addEmail). */
export const looksLikeEmail = (value: string) => EMAIL_RE.test(value.trim())

/** New password for an email account (signed in). */
export async function changePassword(password: string): Promise<void> {
  if (!password) throw new AuthFormError('missing_fields')
  if (!isStrongPassword(password)) throw new AuthFormError('weak_password')
  try {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  } catch (error) {
    throw toFormError(error)
  }
}

/** Clears the local (encrypted) session. */
export async function signOut(): Promise<void> {
  // Stop pushes to this phone for the account being left (needs the session).
  await unregisterPushToken().catch(() => { /* best effort */ })
  // A driver signing out stops sharing their position.
  await stopBackgroundTracking()
  await supabase.auth.signOut()
}

/**
 * Sends the password reset email. Its link comes back to
 * diatable://auth/callback (exp://… in Expo Go) with a recovery session, and
 * the callback opens the new-password screen. Always resolves for a
 * well-formed address, whether or not an account exists (no account probing).
 */
export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase()
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new AuthFormError('invalid_email')
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: Linking.createURL('/auth/callback') })
    if (error) throw error
  } catch (error) {
    throw toFormError(error)
  }
}
