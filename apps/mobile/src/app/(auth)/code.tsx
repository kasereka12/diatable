import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { formatMoroccanPhone } from '@/auth/phone'
import { AuthFormError, sendPhoneCode, verifyPhoneCode } from '@/auth/signIn'
import { space } from '@/theme'
import { Button } from '@/ui/Button'
import { OtpInput } from '@/ui/OtpInput'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { goBack } from '@/lib/navigation'

const CODE_LENGTH = 6
const RESEND_AFTER_S = 60

/**
 * SMS code. Verifies as soon as the 6th digit is in (typed or autofilled).
 * On success the (auth) layout sees the session and leaves; a first-time
 * user is then asked for a name (/bienvenue).
 */
export default function PhoneCodeScreen() {
  const { t } = useTranslation()
  const { phone } = useLocalSearchParams<{ phone?: string }>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sentAt, setSentAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const lastSubmitted = useRef<string | null>(null)

  // Resend countdown.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const waitS = Math.max(0, RESEND_AFTER_S - Math.floor((now - sentAt) / 1000))

  async function verify(value: string) {
    if (!phone || value.length !== CODE_LENGTH || busy) return
    lastSubmitted.current = value
    setBusy(true)
    setError(null)
    try {
      await verifyPhoneCode(phone, value)
    } catch (e) {
      setError(t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  function onChange(value: string) {
    setCode(value)
    setError(null)
    // Auto-verify once complete, once per distinct code.
    if (value.length === CODE_LENGTH && value !== lastSubmitted.current) void verify(value)
  }

  async function resend() {
    if (!phone) return
    setError(null)
    setNotice(null)
    try {
      await sendPhoneCode(phone)
      setSentAt(Date.now())
      setNow(Date.now())
      lastSubmitted.current = null
      setNotice(t('mobile.auth.code_sent'))
    } catch (e) {
      setError(t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`))
    }
  }

  if (!phone) return <Redirect href="/connexion" />

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle
        logo
        title={t('mobile.auth.code_title')}
        intro={t('mobile.auth.code_subtitle', { phone: formatMoroccanPhone(phone) })}
      />
      <OtpInput value={code} onChange={onChange} length={CODE_LENGTH} label={t('mobile.auth.code_label')} autoFocus invalid={!!error} />
      {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      {notice && !error && <Text variant="meta" color="success" accessibilityLiveRegion="polite">{notice}</Text>}
      <View style={styles.actions}>
        <Button label={t('mobile.auth.verify')} large loading={busy} disabled={code.length !== CODE_LENGTH} onPress={() => void verify(code)} />
        <Button
          variant="secondary"
          label={waitS > 0 ? t('mobile.auth.resend_in', { seconds: waitS }) : t('mobile.auth.resend')}
          disabled={waitS > 0}
          onPress={() => void resend()}
        />
        <Button variant="quiet" label={t('mobile.auth.change_number')} onPress={() => goBack()} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  actions: { gap: space[3] },
})
