import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { SignInUnavailableError } from '@/auth/signIn'
import { space } from '@/theme'
import { Button } from '@/ui/Button'
import { Info } from '@/ui/icons'
import { InfoRows } from '@/ui/InfoRows'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'

interface AuthFormProps {
  overline: string
  title: string
  intro: string
  fields: ReactNode
  submitLabel: string
  onSubmit: () => Promise<void>
  switchPrompt: string
  switchLabel: string
  switchHref: '/connexion' | '/inscription'
}

/** Shared layout of the sign-in and sign-up screens. */
export function AuthForm(props: AuthFormProps) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await props.onSubmit()
    } catch (e) {
      if (e instanceof SignInUnavailableError) setUnavailable(true)
      else setError(t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle overline={props.overline} title={props.title} intro={props.intro} />
      <View style={styles.fields}>{props.fields}</View>
      {unavailable && <InfoRows rows={[{ icon: Info, title: t('mobile.auth.pending_notice') }]} />}
      {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      <View style={styles.actions}>
        <Button label={props.submitLabel} loading={busy} onPress={() => void submit()} />
        <Button variant="secondary" label={t('mobile.auth.browse_without_account')} onPress={() => router.replace('/')} />
      </View>
      <View style={styles.switch}>
        <Text variant="body" color="inkSoft">{props.switchPrompt}</Text>
        <Button variant="quiet" block={false} label={props.switchLabel} onPress={() => router.replace(props.switchHref)} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  fields: { gap: space[4] },
  actions: { gap: space[3] },
  switch: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[1] },
})
