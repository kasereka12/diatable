import { router, useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/ui/Button'
import { Rule, Screen, ScreenTitle } from '@/ui/Screen'
import { Text } from '@/ui/Text'

/**
 * diatable://paiement/retour?order=…&is_success=0|1 — return from the
 * YouCan Pay page. Same parameters as the web route /paiement/retour.
 * Verifying the order's payment status is for the checkout step; today
 * create-payment-token still builds an https return URL on SITE_ORIGIN.
 */
export default function PaymentReturnScreen() {
  const { t } = useTranslation()
  const params = useLocalSearchParams<{ order?: string; is_success?: string; success?: string }>()
  const failed = params.is_success === '0' || params.success === '0'

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenTitle
        overline={t('mobile.payment_return.title')}
        title={failed ? t('mobile.payment_return.failed_title') : t('mobile.payment_return.title')}
        intro={failed ? t('mobile.payment_return.failed_body') : t('mobile.payment_return.body')}
      />
      {params.order && (
        <Text variant="meta" color="inkMuted" tabular>
          {t('mobile.payment_return.order_ref', { ref: params.order.slice(0, 8).toUpperCase() })}
        </Text>
      )}
      <Rule />
      <Button label={t('mobile.payment_return.back_home')} onPress={() => router.replace('/')} />
    </Screen>
  )
}
