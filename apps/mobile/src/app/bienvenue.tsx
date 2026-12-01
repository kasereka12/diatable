import { useState } from 'react'
import { Redirect, router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { queryKeys } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { AuthFormError, saveFullName } from '@/auth/signIn'
import { Button } from '@/ui/Button'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/**
 * First visit after a phone sign-up: the SMS code created the account but the
 * profile has no name yet (the client layout sends people here until it does).
 */
export default function WelcomeScreen() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { session } = useSession()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!session) return <Redirect href="/connexion" />
  const userId = session.user.id

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await saveFullName(userId, name)
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) })
      router.replace('/')
    } catch (e) {
      setError(t(`mobile.auth.errors.${e instanceof AuthFormError ? e.messageKey : 'generic'}`))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle overline="DiaTable" title={t('mobile.auth.welcome_title')} intro={t('mobile.auth.welcome_subtitle')} />
      <TextField
        label={t('mobile.auth.full_name')}
        value={name}
        onChangeText={value => { setName(value); setError(null) }}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
      <Button label={t('mobile.auth.welcome_save')} large loading={busy} onPress={() => void submit()} />
    </Screen>
  )
}
