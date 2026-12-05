import { useEffect } from 'react'
import { View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { useOrder } from '@/features/orders/useOrder'
import { orderEta, orderSteps, stepKey, stepsDone } from '@/features/orders/orderEta'
import { successFeedback } from '@/lib/haptics'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Check } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * Right after "Commander": the order was received, when it should arrive,
 * what to pay the driver, then "Suivre ma commande". Live: the steps move as
 * the table confirms.
 */
export default function OrderSentScreen() {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { order } = useOrder(id)
  const o = order.data
  const locale = i18n.language === 'en' ? 'en-GB' : 'fr-FR'
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })

  useEffect(() => { successFeedback() }, [])

  const eta = o ? orderEta(o) : null
  const done = o ? stepsDone(o) : 1
  const steps = o ? orderSteps(o) : orderSteps({ delivery_mode: 'delivery', status: 'pending' })
  const name = o?.restaurants?.name?.trim() ?? ''
  const cash = o?.payment_method === 'cash_on_delivery'
  const pickup = o?.delivery_mode === 'pickup'

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.center}>
          <View style={styles.halo}><View style={styles.check}><Icon icon={Check} size={34} color="onAccent" /></View></View>
          <Text variant="display" align="center">{t('mobile.order_sent.title')}</Text>
          <Text variant="body" color="inkSecondary" align="center">
            {name ? t('mobile.order_sent.received_by', { name }) : t('mobile.order_sent.received')}
          </Text>
        </View>

        <View style={styles.box}>
          <Text variant="meta" color="inkMuted">
            {o?.scheduled_for ? t('mobile.order_sent.scheduled') : pickup ? t('mobile.order_sent.ready_at') : t('mobile.order_sent.eta')}
          </Text>
          <Text variant="title" tabular>
            {eta ? (o?.scheduled_for ? `${time(eta)} – ${time(new Date(eta.getTime() + 30 * 60_000))}` : t('mobile.order_sent.around', { time: time(eta) })) : t('mobile.order_sent.eta_soon')}
          </Text>
          <View style={styles.steps}>
            {steps.map((s, i) => <View key={s} style={[styles.step, i < done && styles.stepDone]} />)}
          </View>
          {o && <Text variant="meta" color="inkSecondary">{o.status === 'pending' ? t('mobile.order_sent.waiting') : t(stepKey(o))}</Text>}
        </View>

        {o && (
          <View style={styles.box}>
            <Text variant="meta" color="inkMuted">{cash ? (pickup ? t('mobile.order_sent.pay_pickup') : t('mobile.order_sent.pay_driver')) : t('mobile.order_sent.paid')}</Text>
            <Text variant="name" tabular>{`${Number(o.total).toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD`}{cash ? ` · ${t('mobile.orders.pay_cash')}` : ''}</Text>
          </View>
        )}

        <View style={styles.flex} />
        <Button large label={t('mobile.order_sent.track')} onPress={() => router.replace(`/commande/${id}`)} />
        <Button variant="quiet" label={t('mobile.order_sent.home')} onPress={() => router.replace('/')} />
      </View>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, paddingHorizontal: layout.gutter, paddingTop: space[8], paddingBottom: space[3], gap: space[4] },
  center: { alignItems: 'center', gap: space[2], marginBottom: space[2] },
  halo: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: space[2] },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  box: { borderRadius: radii.lg, backgroundColor: colors.surface, padding: space[4], gap: space[1] },
  steps: { flexDirection: 'row', gap: 4, marginVertical: space[2] },
  step: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.line },
  stepDone: { backgroundColor: colors.accent },
  flex: { flex: 1 },
}))
