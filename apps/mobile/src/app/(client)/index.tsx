import { useTranslation } from 'react-i18next'
import { Screen, ScreenTitle } from '@/ui/Screen'

// Home: replaced by the restaurant feed in the Home commit.
export default function HomeScreen() {
  const { t } = useTranslation()
  return (
    <Screen>
      <ScreenTitle overline={t('mobile.tabs.home')} title={t('mobile.home.greeting_evening')} />
    </Screen>
  )
}
