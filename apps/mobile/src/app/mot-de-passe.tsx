import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Redirect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { AuthFormError, changePassword } from '@/auth/signIn'
import { layout, makeStyles, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { goBack } from '@/lib/navigation'

/** New password for email accounts (Supabase Auth updateUser). */
export default function ChangePasswordScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { session } = useSession()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  if (!session) return <Redirect href="/connexion" />

  async function submit() {
    setMessage(null)
    if (password !== confirm) {
      setMessage({ ok: false, text: t('mobile.account.password_mismatch') })
      return
    }
    setBusy(true)
    try {
      await changePassword(password)
      setMessage({ ok: true, text: t('mobile.account.password_saved') })
      setTimeout(() => goBack(), 900)
    } catch (e) {
      setMessage({ ok: false, text: t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.account.password')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.fields}>
          <TextField label={t('mobile.account.new_password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
          <TextField label={t('mobile.account.confirm_password')} value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
        </View>
        {message && <Text variant="meta" color={message.ok ? 'success' : 'danger'} accessibilityLiveRegion="polite">{message.text}</Text>}
        <Button label={t('mobile.account.save')} loading={busy} disabled={!password || !confirm} onPress={() => void submit()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[5] },
  fields: { gap: space[4] },
}))
