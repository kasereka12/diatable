import { useTranslation } from 'react-i18next'
import { Rule, Screen, ScreenTitle } from '@/ui/Screen'

export default function DriverRunsScreen() {
  const { t } = useTranslation()
  return (
    <Screen>
      <ScreenTitle overline={t('mobile.driver.overline')} title={t('mobile.driver.runs_title')} intro={t('mobile.driver.runs_body')} />
      <Rule />
    </Screen>
  )
}
