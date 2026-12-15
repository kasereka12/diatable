import { track } from '@/lib/analytics'
import { Platform } from 'react-native'
import * as AppleAuthentication from 'expo-apple-authentication'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { parseAuthCallback } from '@/auth/parseAuthCallback'
import { supabase } from '@/lib/supabase'

/**
 * Social sign-in.
 *
 * Google (iOS + Android): Supabase OAuth in the system browser sheet
 * (ASWebAuthenticationSession / Custom Tabs). Supabase sends the user back to
 * the app's redirect URL (diatable://auth/callback in a build,
 * exp://…/--/auth/callback in Expo Go); that URL must be in Supabase →
 * Authentication → URL Configuration → Redirect URLs.
 * Expo Go on the LAN (exp://192.168.x.x:8081/…) is always refused by
 * Supabase (private network address, even with exp://** listed) and the user
 * lands on the Site URL instead: test Google with `expo start --tunnel`
 * (exp://….exp.direct is accepted) or with a build (diatable://).
 *
 * Apple (iOS only): the native Sign in with Apple sheet, then the identity
 * token is exchanged with Supabase (signInWithIdToken). Apple only sends the
 * name on the very first sign-in, so it is saved to the profile right away.
 *
 * Both resolve to 'ok' (signed in: the auth listener routes the user),
 * 'cancelled' (the user closed the sheet) or throw on a real error.
 */
export type SocialResult = 'ok' | 'cancelled'

WebBrowser.maybeCompleteAuthSession()

/** Where Supabase sends the user back after Google. */
export const oauthRedirectUrl = () => Linking.createURL('auth/callback')

/**
 * Reads the session from the redirect URL (PKCE ?code=… or implicit
 * #access_token=…). On Android the same URL can also reach the auth/callback
 * route; if it got there first, a session already exists and that is fine.
 */
async function sessionFromUrl(url: string): Promise<void> {
  const { code, accessToken, refreshToken, error: providerError } = parseAuthCallback(url)
  if (providerError) throw new Error(providerError)
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : accessToken && refreshToken
      ? await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      : { error: new Error('no session in redirect') }
  if (error) {
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw error
  }
}

export async function signInWithGoogle(): Promise<SocialResult> {
  const redirectTo = oauthRedirectUrl()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  })
  if (error || !data?.url) throw error ?? new Error('no auth url')

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo)
  if (result.type !== 'success') return 'cancelled'
  await sessionFromUrl(result.url)
  track('login', { method: 'google' })
  return 'ok'
}

/** Sign in with Apple exists on iOS 13+ only. */
export async function appleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false
  try { return await AppleAuthentication.isAvailableAsync() } catch { return false }
}

export async function signInWithApple(): Promise<SocialResult> {
  let credential: AppleAuthentication.AppleAuthenticationCredential
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    })
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return 'cancelled'
    throw e
  }
  if (!credential.identityToken) throw new Error('no identity token')

  const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken })
  if (error) throw error

  // Apple gives the name once: keep it.
  const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ').trim()
  if (name && data.user) {
    await supabase.auth.updateUser({ data: { full_name: name } })
    const profiles = supabase.from('profiles') as unknown as {
      update: (v: { full_name: string }) => { eq: (c: string, v: string) => Promise<unknown> }
    }
    await profiles.update({ full_name: name }).eq('id', data.user.id)
  }
  return 'ok'
}
