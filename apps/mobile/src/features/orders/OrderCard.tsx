import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { isOrderActive, type MyOrder, type OrderStatus } from '@diatable/core'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { makeStyles, radii, space, type ColorRole } from '@/theme'
import { Text } from '@/ui/Text'

const STEPS: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

const STATUS_TONE: Record<OrderStatus, { bg: 'surface' | 'accent'; fg: ColorRole }> = {
  pending:   { bg: 'surface', fg: 'inkSecondary' },
  confirmed: { bg: 'surface', fg: 'ink' },
  preparing: { bg: 'surface', fg: 'accent' },
  ready:     { bg: 'accent', fg: 'onAccent' },
  delivered: { bg: 'surface', fg: 'success' },
  cancelled: { bg: 'surface', fg: 'danger' },
}

/**
 * One order: table photo and name, date, status pill, dishes, total. An
 * ongoing order also shows its progress (received → confirmed → preparing →
 * on its way / ready for pickup).
 */
export const OrderCard = memo(function OrderCard({ order, onPress }: { order: MyOrder; onPress?: () => void }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const name = order.restaurants?.name?.trim() ?? '—'
  const active = isOrderActive(order.status)
  const statusLabel = t(`profile.status_${order.status}`)
  const tone = STATUS_TONE[order.status]
  const step = STEPS.indexOf(order.status)
  const date = new Date(order.created_at).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
  const items = order.order_items ?? []
  const shown = items.slice(0, 2).map(i => `${i.quantity}× ${i.name}`).join(', ')
  const more = items.length > 2 ? ` ${t('mobile.orders.more_items', { count: items.length - 2 })}` : ''
  const stepLabels = [
    t('mobile.orders.step_received'),
    t('mobile.orders.step_confirmed'),
    t('mobile.orders.step_preparing'),
    order.delivery_mode === 'pickup' ? t('mobile.orders.step_ready_pickup') : t('mobile.orders.step_ready_delivery'),
  ]

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('mobile.orders.order_a11y', { name, status: statusLabel, total: order.total })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <RestaurantPhoto uri={order.restaurants?.image_url ?? null} name={name} style={styles.thumb} initialSize={22} />
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1}>{name}</Text>
          <Text variant="meta" color="inkMuted">
            {date} · {order.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : t('mobile.orders.delivery')}
          </Text>
        </View>
        <View style={[styles.pill, tone.bg === 'accent' ? styles.pillAccent : styles.pillSurface]}>
          <Text variant="label" color={tone.fg}>{statusLabel}</Text>
        </View>
      </View>

      {shown ? <Text variant="meta" color="inkSecondary" numberOfLines={1}>{shown}{more}</Text> : null}

      {active && step >= 0 && (
        <View style={styles.progress}>
          <View style={styles.bars}>
            {STEPS.map((_, i) => <View key={i} style={[styles.bar, i <= step && styles.barDone]} />)}
          </View>
          <Text variant="caption" color="accent">{stepLabels[step]}</Text>
        </View>
      )}

      <View style={styles.bottom}>
        <Text variant="bodyStrong" tabular>{order.total} MAD</Text>
      </View>
    </Pressable>
  )
})

const useStyles = makeStyles(colors => ({
  card: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[3], backgroundColor: colors.background },
  pressed: { backgroundColor: colors.surfacePressed },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  thumb: { width: 48, height: 48, borderRadius: radii.sm },
  flex: { flex: 1, gap: 2 },
  pill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4 },
  pillSurface: { backgroundColor: colors.surface },
  pillAccent: { backgroundColor: colors.accent },
  progress: { gap: space[2] },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.surface },
  barDone: { backgroundColor: colors.accent },
  bottom: { flexDirection: 'row', justifyContent: 'flex-end' },
}))
