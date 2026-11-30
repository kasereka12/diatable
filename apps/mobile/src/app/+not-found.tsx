import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/ui/Button'
import { Screen, ScreenTitle } from '@/ui/Screen'

export default function NotFoundScreen() {
  const { t } = useTranslation()
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle title={t('mobile.not_found.title')} intro={t('mobile.not_found.body')} />
      <Button label={t('mobile.not_found.back_home')} onPress={() => router.replace('/')} />
    </Screen>
  )
}
