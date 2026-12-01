import { useTranslation } from 'react-i18next'
import { accountContact } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { Button } from '@/ui/Button'
import { CircleUserRound } from '@/ui/icons'
import { InfoRows } from '@/ui/InfoRows'
import { Screen, ScreenTitle } from '@/ui/Screen'

export default function DriverProfileScreen() {
  const { t } = useTranslation()
  const { session, profile } = useSession()
  return (
    <Screen>
      <ScreenTitle overline={t('mobile.driver.overline')} title={t('mobile.profile.title')} intro={t('mobile.driver.profile_body')} />
      <InfoRows
        rows={[{
          icon: CircleUserRound,
          title: t('mobile.profile.account'),
          body: [profile?.full_name, accountContact(session?.user)].filter(Boolean).join(' · '),
        }]}
      />
      {/* Driver UI: 56 pt actions everywhere (§3.3). */}
      <Button large variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
    </Screen>
  )
}
