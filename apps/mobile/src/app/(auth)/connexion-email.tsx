import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { signInWithPassword } from '@/auth/signIn'
import { AuthForm } from '@/features/auth/AuthForm'
import { space } from '@/theme'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/TextField'

export default function EmailSignInScreen() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  return (
    <AuthForm
      logo
      title={t('mobile.auth.email_title')}
      intro={t('mobile.auth.email_subtitle')}
      fields={
        <>
          <TextField
            label={t('mobile.auth.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <TextField
            label={t('mobile.auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
          />
          <View style={{ alignItems: 'flex-end', marginTop: -space[2] }}>
            <Button variant="quiet" block={false} label={t('mobile.auth.forgot_link')} onPress={() => router.push('/mot-de-passe-oublie')} />
          </View>
        </>
      }
      submitLabel={t('mobile.auth.sign_in')}
      onSubmit={() => signInWithPassword({ email, password })}
      switchPrompt={t('mobile.auth.no_account')}
      switchLabel={t('mobile.auth.create_account')}
      switchHref="/inscription"
    />
  )
}
