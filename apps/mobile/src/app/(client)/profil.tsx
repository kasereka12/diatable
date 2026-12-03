import Constants from 'expo-constants'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { accountContact } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { Button } from '@/ui/Button'
import { Bike, CircleHelp, CircleUserRound, Heart, LogIn, Mail, MapPin, Settings, UserRoundPen } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'

export default function ProfileScreen() {
  const { t } = useTranslation()
  const { session, profile } = useSession()

  return (
    <Screen>
      <ScreenTitle
        title={t('mobile.profile.title')}
        intro={session ? undefined : t('mobile.profile.signed_out_body')}
      />

      {session && (
        <ListSection title={t('mobile.profile.account')}>
          <ListRow
            icon={CircleUserRound}
            title={profile?.full_name?.trim() || t('mobile.profile.account')}
            subtitle={accountContact(session.user) ?? undefined}
            onPress={() => router.push('/compte')}
          />
          <ListDivider afterIcon />
          <ListRow icon={UserRoundPen} title={t('mobile.account.manage')} onPress={() => router.push('/compte')} />
          <ListDivider afterIcon />
          <ListRow icon={Heart} title={t('mobile.account.favorites')} subtitle={t('mobile.account.favorites_hint')} onPress={() => router.push('/favoris')} />
          <ListDivider afterIcon />
          <ListRow icon={MapPin} title={t('mobile.addresses.title')} subtitle={t('mobile.addresses.profile_hint')} onPress={() => router.push('/adresses')} />
          <ListDivider afterIcon />
          <ListRow icon={Bike} title={t('mobile.driver.profile_row')} subtitle={t('mobile.driver.profile_row_hint')} onPress={() => router.push('/devenir-livreur')} />
        </ListSection>
      )}

      <ListSection>
        <ListRow icon={Settings} title={t('mobile.profile.settings')} subtitle={t('mobile.profile.settings_hint')} onPress={() => router.push('/parametres')} />
        <ListDivider afterIcon />
        <ListRow icon={CircleHelp} title={t('mobile.profile.faq')} subtitle={t('mobile.profile.faq_hint')} onPress={() => router.push('/faq')} />
        <ListDivider afterIcon />
        <ListRow icon={Mail} title={t('mobile.contact.profile_row')} subtitle={t('mobile.contact.profile_hint')} onPress={() => router.push('/contact')} />
      </ListSection>

      {session ? (
        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
      ) : (
        <Button label={t('mobile.profile.sign_in_cta')} icon={LogIn} onPress={() => router.push('/connexion')} />
      )}
      <Text variant="caption" color="inkMuted" align="center">
        {t('mobile.profile.version', { version: Constants.expoConfig?.version ?? '—' })}
      </Text>
    </Screen>
  )
}
