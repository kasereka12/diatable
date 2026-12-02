import { useEffect } from 'react'
import { ActivityIndicator } from 'react-native'
import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { parseAuthCallback } from '@/auth/parseAuthCallback'
import { supabase } from '@/lib/supabase'
import { useColors } from '@/theme'
import { Screen, ScreenTitle } from '@/ui/Screen'

/**
 * diatable://auth/callback — return from an emailed link (magic link, email
 * confirmation, password reset) or an OAuth provider.
 * - PKCE flow: ?code=… → exchangeCodeForSession
 * - implicit flow: #access_token=…&refresh_token=… → setSession
 * Then back to the app; the layouts redirect by role.
 *
 * Before it can be used: add diatable://auth/callback to the Supabase Auth
 * redirect URLs, and pass it as redirectTo / emailRedirectTo (step 0).
 */
export default function AuthCallbackScreen() {
  const colors = useColors()
  const { t } = useTranslation()
  const url = Linking.useLinkingURL()

  useEffect(() => {
    if (!url) return
    let cancelled = false
    ;(async () => {
      const { code, accessToken, refreshToken, type } = parseAuthCallback(url)
      if (code) await supabase.auth.exchangeCodeForSession(code)
      else if (accessToken && refreshToken) await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
      if (cancelled) return
      // Password reset: the recovery session lets the user choose a new password.
      if (type === 'recovery') router.replace('/mot-de-passe')
      else router.replace('/')
    })()
    return () => { cancelled = true }
  }, [url])

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle title={t('mobile.auth.callback_title')} intro={t('mobile.auth.callback_body')} />
      <ActivityIndicator color={colors.accent} />
    </Screen>
  )
}
