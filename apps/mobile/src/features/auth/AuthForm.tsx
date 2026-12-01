import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { AuthFormError } from '@/auth/signIn'
import { space } from '@/theme'
import { Button } from '@/ui/Button'
import { Info, Smartphone } from '@/ui/icons'
import { InfoRows } from '@/ui/InfoRows'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'

interface AuthFormProps {
  /** Show the DiaTable logo above the title. */
  logo?: boolean
  title: string
  intro: string
  fields: ReactNode
  submitLabel: string
  /**
   * Resolves with nothing once signed in (the auth layout then redirects),
   * or with a notice to show (e.g. "check your email").
   */
  onSubmit: () => Promise<string | void>
  switchPrompt: string
  switchLabel: string
  switchHref: '/connexion-email' | '/inscription'
}

/** Shared layout of the sign-in and sign-up screens. */
export function AuthForm(props: AuthFormProps) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await props.onSubmit()
      if (result) setNotice(result)
    } catch (e) {
      const key = e instanceof AuthFormError ? e.messageKey : 'generic'
      setError(t(`mobile.auth.errors.${key}`))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle logo={props.logo} title={props.title} intro={props.intro} />
      <View style={styles.fields}>{props.fields}</View>
      {notice && <InfoRows rows={[{ icon: Info, title: notice }]} />}
      {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      <View style={styles.actions}>
        <Button label={props.submitLabel} loading={busy} onPress={() => void submit()} />
        {/* Phone + SMS code is the main way in: always one tap away. */}
        <Button variant="secondary" icon={Smartphone} label={t('mobile.auth.use_phone')} onPress={() => router.replace('/connexion')} />
      </View>
      <View style={styles.switch}>
        <Text variant="body" color="inkSecondary">{props.switchPrompt}</Text>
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
