import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { requestPasswordReset } from '@/auth/signIn'
import { AuthForm } from '@/features/auth/AuthForm'
import { TextField } from '@/ui/TextField'

/** Email accounts: sends the reset link (it opens the new-password screen in the app). */
export default function ForgotPasswordScreen() {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')

  return (
    <AuthForm
      title={t('mobile.auth.forgot_title')}
      intro={t('mobile.auth.forgot_subtitle')}
      fields={
        <TextField
          label={t('mobile.auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
      }
      submitLabel={t('mobile.auth.forgot_submit')}
      onSubmit={async () => {
        await requestPasswordReset(email)
        return t('mobile.auth.forgot_sent')
      }}
      switchPrompt={t('mobile.auth.remembered')}
      switchLabel={t('mobile.auth.sign_in')}
      switchHref="/connexion-email"
    />
  )
}
