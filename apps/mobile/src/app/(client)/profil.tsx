import Constants from 'expo-constants'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { accountContact } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { Button } from '@/ui/Button'
import { CircleUserRound, Languages, LogIn } from '@/ui/icons'
import { InfoRows, type InfoRow } from '@/ui/InfoRows'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'

export default function ProfileScreen() {
  const { t, i18n } = useTranslation()
  const { session, profile } = useSession()

  const rows: InfoRow[] = [
    { icon: Languages, title: t('mobile.profile.language'), body: t(`mobile.profile.language_${i18n.language === 'en' ? 'en' : 'fr'}`) },
  ]
  if (session) {
    rows.unshift({
      icon: CircleUserRound,
      title: t('mobile.profile.account'),
      body: [profile?.full_name, accountContact(session.user)].filter(Boolean).join(' · '),
    })
  }

  return (
    <Screen>
      <ScreenTitle
        overline={t('mobile.tabs.profile')}
        title={t('mobile.profile.title')}
        intro={session ? undefined : t('mobile.profile.signed_out_body')}
      />
      <InfoRows rows={rows} />
      {session ? (
        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
      ) : (
        <Button label={t('mobile.profile.sign_in_cta')} icon={LogIn} onPress={() => router.push('/connexion')} />
      )}
      <Text variant="caption" color="inkMuted">
        {t('mobile.profile.version', { version: Constants.expoConfig?.version ?? '—' })}
      </Text>
    </Screen>
  )
}
