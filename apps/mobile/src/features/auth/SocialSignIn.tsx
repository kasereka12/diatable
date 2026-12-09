import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native'
import * as AppleAuthentication from 'expo-apple-authentication'
import { router } from 'expo-router'
import Svg, { Path } from 'react-native-svg'
import { useTranslation } from 'react-i18next'
import { appleSignInAvailable, signInWithApple, signInWithGoogle, type SocialResult } from '@/auth/oauth'
import { makeStyles, radii, space, useColors, useTheme } from '@/theme'
import { Text } from '@/ui/Text'

/** Google's four-colour "G" (brand guidelines: the mark, not a lookalike). */
function GoogleMark({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  )
}

/**
 * "Continue with Apple" (iOS, Apple's own button as App Review requires)
 * and "Continue with Google" (iOS and Android). On success the auth
 * listener routes the user by role; this only goes back to the home screen.
 */
export function SocialSignIn({ onError }: { onError: (message: string | null) => void }) {
  const styles = useStyles()
  const colors = useColors()
  const { scheme } = useTheme()
  const { t } = useTranslation()
  const [apple, setApple] = useState(false)
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null)

  useEffect(() => { void appleSignInAvailable().then(setApple) }, [])

  async function run(provider: 'google' | 'apple', fn: () => Promise<SocialResult>) {
    onError(null)
    setBusy(provider)
    try {
      if ((await fn()) === 'ok') router.replace('/')
    } catch {
      onError(t('mobile.auth.social_error'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <View style={styles.wrap}>
      {apple && Platform.OS === 'ios' ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={radii.pill}
          style={styles.apple}
          onPress={() => { if (!busy) void run('apple', signInWithApple) }}
        />
      ) : null}
      <Pressable
        onPress={() => { if (!busy) void run('google', signInWithGoogle) }}
        accessibilityRole="button"
        accessibilityLabel={t('mobile.auth.continue_google')}
        disabled={!!busy}
        style={({ pressed }) => [styles.google, pressed && styles.pressed]}
      >
        {busy === 'google' ? <ActivityIndicator color={colors.ink} /> : <GoogleMark />}
        <Text variant="button" color="ink">{t('mobile.auth.continue_google')}</Text>
      </Pressable>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { gap: space[3] },
  apple: { height: 52, width: '100%' },
  google: {
    height: 52, borderRadius: radii.pill, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: colors.line,
    backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[3],
  },
  pressed: { opacity: 0.7 },
}))
