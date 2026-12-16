import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { isOrderActive, type MyOrder, type OrderStatus } from '@diatable/core'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { makeStyles, radii, space, type ColorRole } from '@/theme'
import { Text } from '@/ui/Text'
import { orderEta } from './orderEta'
import { useMinuteTick } from './useMinuteTick'

const STEPS: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']

const PAST_TONE: Partial<Record<OrderStatus, ColorRole>> = { delivered: 'inkMuted', cancelled: 'danger' }

const locale = (lang: string) => (lang === 'en' ? 'en-GB' : 'fr-FR')

/**
 * One order (Uber Eats-style, validated 2026-12-16). Ongoing: a black card
 * with the table and number, the step, the expected time in large, white
 * progress bars and "Suivre". Past: a plain row with the table photo, name,
 * "Livrée le 12 déc." (or cancelled), item count and total.
 */
export const OrderCard = memo(function OrderCard({ order, onPress }: { order: MyOrder; onPress?: () => void }) {
  return isOrderActive(order.status) ? <LiveCard order={order} onPress={onPress} /> : <PastRow order={order} onPress={onPress} />
})

function LiveCard({ order, onPress }: { order: MyOrder; onPress?: () => void }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const now = useMinuteTick()
  const name = order.restaurants?.name?.trim() ?? '—'
  const step = STEPS.indexOf(order.status)
  const stepLabels = [
    t('mobile.orders.step_received'),
    t('mobile.orders.step_confirmed'),
    t('mobile.orders.step_preparing'),
    order.delivery_mode === 'pickup' ? t('mobile.orders.step_ready_pickup') : t('mobile.orders.step_ready_delivery'),
  ]
  const eta = orderEta(order, now)
  const time = eta?.toLocaleTimeString(locale(i18n.language), { hour: '2-digit', minute: '2-digit' })
  const headline = time
    ? t(order.delivery_mode === 'pickup' ? 'mobile.orders.ready_at' : 'mobile.orders.arrive_at', { time })
    : stepLabels[step] ?? t(`profile.status_${order.status}`)

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('mobile.orders.order_a11y', { name, status: t(`profile.status_${order.status}`), total: order.total })}
      style={({ pressed }) => [styles.live, pressed && styles.pressed]}
    >
      <View style={styles.liveTop}>
        <Text variant="label" numberOfLines={1} style={[styles.flex, styles.liveMeta]}>
          {name} · {t('mobile.orders.order_number', { id: order.id.slice(0, 8).toUpperCase() })}
        </Text>
        {step >= 0 && (
          <View style={styles.liveBadge}><Text variant="label" style={styles.onDark}>{stepLabels[step]}</Text></View>
        )}
      </View>
      <Text variant="title" tabular style={styles.onDark}>{headline}</Text>
      {step >= 0 && (
        <View style={styles.bars}>
          {STEPS.map((_, i) => <View key={i} style={[styles.bar, i <= step ? styles.barOn : styles.barOff]} />)}
        </View>
      )}
      <View style={styles.track}><Text variant="bodyStrong" style={styles.trackText}>{t('mobile.orders.track')}</Text></View>
    </Pressable>
  )
}

function PastRow({ order, onPress }: { order: MyOrder; onPress?: () => void }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const name = order.restaurants?.name?.trim() ?? '—'
  const when = new Date(order.delivered_at ?? order.updated_at ?? order.created_at)
  const date = when.toLocaleDateString(locale(i18n.language), { day: 'numeric', month: 'short' })
  const count = (order.order_items ?? []).reduce((n, i) => n + i.quantity, 0)
  const status = order.status === 'delivered'
    ? t('mobile.orders.delivered_on', { date })
    : order.status === 'cancelled'
      ? t('mobile.orders.cancelled_on', { date })
      : t(`profile.status_${order.status}`)

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('mobile.orders.order_a11y', { name, status, total: order.total })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <RestaurantPhoto uri={order.restaurants?.image_url ?? null} name={name} style={styles.thumb} initialSize={22} />
      <View style={styles.flex}>
        <Text variant="nameSmall" numberOfLines={1}>{name}</Text>
        <Text variant="label" color={PAST_TONE[order.status] ?? 'inkMuted'}>{status}</Text>
        <Text variant="meta" color="inkMuted">{t('mobile.checkout.recap_items', { count })}</Text>
      </View>
      <Text variant="bodyStrong" tabular>{order.total} MAD</Text>
    </Pressable>
  )
}

const useStyles = makeStyles(colors => ({
  flex: { flex: 1, gap: 3 },
  pressed: { opacity: 0.85 },
  // Same black card in both themes: it is the one thing to look at.
  live: { backgroundColor: '#000000', borderRadius: radii.md - 2, padding: space[4], gap: space[3] - 2 },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  liveMeta: { color: '#bdbdbd' },
  liveBadge: { backgroundColor: colors.success, borderRadius: radii.xs - 2, paddingHorizontal: 7, paddingVertical: 3 },
  onDark: { color: '#ffffff' },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  barOn: { backgroundColor: '#ffffff' },
  barOff: { backgroundColor: 'rgba(255,255,255,0.25)' },
  track: { height: 44, borderRadius: radii.xs + 2, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  trackText: { color: '#000000' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  thumb: { width: 64, height: 64, borderRadius: radii.sm },
}))
