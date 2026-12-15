import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { signUp } from '@/auth/signIn'
import { AuthForm } from '@/features/auth/AuthForm'
import { LegalConsent } from '@/features/legal/LegalConsent'
import { TextField } from '@/ui/TextField'

export default function SignUpScreen() {
  const { t } = useTranslation()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  return (
    <AuthForm
      logo
      title={t('mobile.auth.sign_up_title')}
      intro={t('mobile.auth.sign_up_subtitle')}
      fields={
        <>
          <TextField label={t('mobile.auth.full_name')} value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" />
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
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <LegalConsent kind="signup" />
        </>
      }
      submitLabel={t('mobile.auth.sign_up')}
      onSubmit={async () => ((await signUp({ fullName, email, password })) === 'check_email' ? t('mobile.auth.check_email') : undefined)}
      switchPrompt={t('mobile.auth.have_account')}
      switchLabel={t('mobile.auth.sign_in')}
      switchHref="/connexion-email"
    />
  )
}
