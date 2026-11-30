import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/auth/SessionProvider'
import { Button } from '@/ui/Button'
import { LogIn } from '@/ui/icons'
import { Rule, Screen, ScreenTitle } from '@/ui/Screen'

export default function OrdersScreen() {
  const { t } = useTranslation()
  const { session } = useSession()

  return (
    <Screen>
      <ScreenTitle
        overline={t('mobile.tabs.orders')}
        title={t('mobile.orders.title')}
        intro={session ? t('mobile.orders.empty_body') : t('mobile.orders.signed_out_body')}
      />
      <Rule />
      {!session && (
        <Button label={t('mobile.profile.sign_in_cta')} icon={LogIn} onPress={() => router.push('/connexion')} />
      )}
    </Screen>
  )
}
