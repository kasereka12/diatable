import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Redirect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { addEmail, AuthFormError } from '@/auth/signIn'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, space } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/**
 * Adds or changes the account's e-mail (Compte → E-mail). Mostly for phone
 * accounts, so they receive the order and account mails. Supabase sends a
 * confirmation link; the address waits in user.new_email until it is clicked.
 */
export default function EmailScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { session } = useSession()
  const [current, setCurrent] = useState<string | null>(session?.user.email ?? null)
  const [pending, setPending] = useState<string | null>(session?.user.new_email ?? null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  // The session's copy can be old (link clicked on another device): ask the server.
  useEffect(() => {
    let cancelled = false
    void supabase.auth.getUser().then(({ data }) => {
      if (cancelled || !data.user) return
      setCurrent(data.user.email ?? null)
      setPending(data.user.new_email ?? null)
    })
    return () => { cancelled = true }
  }, [])

  if (!session) return <Redirect href="/connexion" />

  async function submit() {
    setBusy(true)
    setMessage(null)
    try {
      await addEmail(email)
      const sent = email.trim().toLowerCase()
      setPending(sent)
      setEmail('')
      setMessage({ ok: true, text: t('mobile.account.email_sent_body', { email: sent }) })
    } catch (e) {
      setMessage({ ok: false, text: t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.account.email')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.block}>
          <Text variant="body" color="inkSecondary">{t('mobile.account.email_intro')}</Text>
          {current && <Text variant="meta" color="inkMuted">{t('mobile.account.email_current', { email: current })}</Text>}
          {pending && pending !== current && <Text variant="meta" color="accent">{t('mobile.account.email_pending', { email: pending })}</Text>}
        </View>
        <TextField
          label={current ? t('mobile.account.email_new') : t('mobile.account.email')}
          value={email}
          onChangeText={value => { setEmail(value); setMessage(null) }}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="send"
          onSubmitEditing={() => void submit()}
        />
        {message && <Text variant="meta" color={message.ok ? 'success' : 'danger'} accessibilityLiveRegion="polite">{message.text}</Text>}
        <Button label={t('mobile.account.email_send')} loading={busy} disabled={!email.trim()} onPress={() => void submit()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[5] },
  block: { gap: space[2] },
}))
