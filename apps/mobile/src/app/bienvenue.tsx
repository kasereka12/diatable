import { useState } from 'react'
import { Alert } from 'react-native'
import { Redirect, router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { queryKeys } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { addEmail, AuthFormError, looksLikeEmail, saveFullName } from '@/auth/signIn'
import { track } from '@/lib/analytics'
import { Button } from '@/ui/Button'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/**
 * First visit after a phone sign-up: the SMS code created the account but the
 * profile has no name yet (the client layout sends people here until it does).
 * The e-mail is optional: it only brings the order and account mails, and
 * Supabase confirms it by a link before it is used.
 */
export default function WelcomeScreen() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { session } = useSession()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!session) return <Redirect href="/connexion" />
  const userId = session.user.id
  // Accounts made with an e-mail already have one: no need to ask.
  const askEmail = !session.user.email

  async function submit() {
    const wantsEmail = askEmail && !!email.trim()
    if (wantsEmail && !looksLikeEmail(email)) {
      setError(t('mobile.auth.errors.invalid_email'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      await saveFullName(userId, name)
      track('sign_up', { method: 'phone', role: 'client' })
      if (wantsEmail) await addEmail(email)
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) })
      if (wantsEmail) Alert.alert(t('mobile.account.email_sent_title'), t('mobile.account.email_sent_body', { email: email.trim().toLowerCase() }))
      router.replace('/')
    } catch (e) {
      setError(t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle logo title={t('mobile.auth.welcome_title')} intro={t('mobile.auth.welcome_subtitle')} />
      <TextField
        label={t('mobile.auth.full_name')}
        value={name}
        onChangeText={value => { setName(value); setError(null) }}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        autoFocus
        returnKeyType={askEmail ? 'next' : 'done'}
        onSubmitEditing={() => { if (!askEmail) void submit() }}
      />
      {askEmail && (
        <>
          <TextField
            label={t('mobile.auth.welcome_email')}
            value={email}
            onChangeText={value => { setEmail(value); setError(null) }}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
          <Text variant="meta" color="inkMuted">{t('mobile.auth.welcome_email_hint')}</Text>
        </>
      )}
      {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      <Button label={t('mobile.auth.welcome_save')} large loading={busy} onPress={() => void submit()} />
    </Screen>
  )
}
