import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { AuthFormError, sendPhoneCode } from '@/auth/signIn'
import { space } from '@/theme'
import { Button } from '@/ui/Button'
import { Mail } from '@/ui/icons'
import { PhoneField } from '@/ui/PhoneField'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'

/**
 * Main way in on mobile: Moroccan mobile number → SMS code. One flow for
 * new and returning users (the code creates the account on first use).
 */
export default function PhoneSignInScreen() {
  const { t } = useTranslation()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      const e164 = await sendPhoneCode(phone)
      router.push({ pathname: '/code', params: { phone: e164 } })
    } catch (e) {
      setError(t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle overline="DiaTable" title={t('mobile.auth.phone_title')} intro={t('mobile.auth.phone_subtitle')} />
      <PhoneField
        label={t('mobile.auth.phone_label')}
        placeholder={t('mobile.auth.phone_placeholder')}
        value={phone}
        onChangeText={value => { setPhone(value); setError(null) }}
        invalid={!!error}
        autoFocus
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
      />
      {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      <View style={styles.actions}>
        <Button label={t('mobile.auth.send_code')} loading={busy} large onPress={() => void submit()} />
        <Button variant="secondary" icon={Mail} label={t('mobile.auth.use_email')} onPress={() => router.push('/connexion-email')} />
        <Button variant="quiet" label={t('mobile.auth.browse_without_account')} onPress={() => router.replace('/')} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  actions: { gap: space[3] },
})
