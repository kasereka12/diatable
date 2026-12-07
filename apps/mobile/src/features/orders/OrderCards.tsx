import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { MyOrder } from '@diatable/core'
import { useDeliveryCode } from '@/features/driver/useDriverCash'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { makeStyles, radii, space } from '@/theme'
import { Text } from '@/ui/Text'
import { orderEta, orderSteps, stepKey, stepsDone } from './orderEta'

const locale = (lang: string) => (lang === 'en' ? 'en-GB' : 'fr-FR')

/**
 * An order in progress, as a dark card: the step, the table, the dishes,
 * the expected time in large, the progress in segments and, once a driver
 * has it, the hand-over code.
 */
export const LiveOrderCard = memo(function LiveOrderCard({ order, onPress }: { order: MyOrder; onPress: () => void }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const name = order.restaurants?.name?.trim() ?? '—'
  const eta = orderEta(order)
  const time = eta?.toLocaleTimeString(locale(i18n.language), { hour: '2-digit', minute: '2-digit' })
  const steps = orderSteps(order)
  const done = stepsDone(order)
  const items = order.order_items ?? []
  const dishes = items.slice(0, 2).map(i => `${i.quantity} × ${i.name}`).join(' · ') + (items.length > 2 ? ` ${t('mobile.orders.more_items', { count: items.length - 2 })}` : '')
  const code = useDeliveryCode(order.id, order.delivery_mode === 'delivery' && !!order.driver_id)

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t(stepKey(order))}, ${name}${time ? `, ${time}` : ''}`}
      style={({ pressed }) => [styles.live, pressed && styles.pressed]}
    >
      <View style={styles.liveTop}>
        <View style={styles.flex}>
          <Text variant="label" style={styles.step}>{t(stepKey(order))}</Text>
          <Text variant="name" style={styles.white} numberOfLines={1}>{name}</Text>
          {dishes ? <Text variant="meta" style={styles.soft} numberOfLines={1}>{dishes}</Text> : null}
        </View>
        {time ? (
          <View style={styles.eta}>
            <Text variant="display" style={styles.white} tabular>{time}</Text>
            <Text variant="caption" style={styles.soft}>{order.scheduled_for ? t('mobile.orders.planned') : t('mobile.orders.expected')}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no">
        {steps.map((s, i) => <View key={s} style={[styles.segment, i < done ? styles.segmentDone : styles.segmentTodo]} />)}
      </View>
      {code.data ? (
        <View style={styles.code}>
          <Text variant="meta" style={styles.soft}>{t('mobile.orders.code_short')}</Text>
          <Text variant="title" style={[styles.white, styles.codeDigits]} tabular>{code.data}</Text>
        </View>
      ) : null}
    </Pressable>
  )
})

/** A past order: photo, table, dishes · date · total, and one action (order again). */
export const PastOrderRow = memo(function PastOrderRow({ order, onPress, onReorder, reordering }: {
  order: MyOrder
  onPress: () => void
  onReorder: () => void
  reordering: boolean
}) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const name = order.restaurants?.name?.trim() ?? '—'
  const date = new Date(order.created_at).toLocaleDateString(locale(i18n.language), { day: 'numeric', month: 'short' })
  const first = order.order_items?.[0]?.name
  const cancelled = order.status === 'cancelled'
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.past, pressed && styles.pastPressed]}>
      <RestaurantPhoto uri={order.restaurants?.image_url ?? null} name={name} style={styles.thumb} initialSize={20} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>{name}</Text>
        <Text variant="meta" color="inkMuted" numberOfLines={1}>
          {[first, date, `${order.total} MAD`].filter(Boolean).join(' · ')}{cancelled ? ` · ${t('profile.status_cancelled')}` : ''}
        </Text>
      </View>
      <Pressable
        onPress={onReorder}
        disabled={reordering}
        accessibilityRole="button"
        accessibilityLabel={t('mobile.orders.reorder_a11y', { name })}
        hitSlop={6}
        style={({ pressed }) => [styles.again, (pressed || reordering) && styles.againPressed]}
      >
        <Text variant="label">{t('mobile.orders.reorder_short')}</Text>
      </Pressable>
    </Pressable>
  )
})

const useStyles = makeStyles(colors => ({
  flex: { flex: 1, gap: 2 },
  live: { backgroundColor: '#121212', borderRadius: radii.lg + 6, padding: space[4], gap: space[4] },
  pressed: { opacity: 0.92 },
  liveTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  step: { color: '#f0a37e' },
  white: { color: '#ffffff' },
  soft: { color: '#b9b9bf' },
  eta: { alignItems: 'flex-end' },
  segments: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  segmentDone: { backgroundColor: '#ea6d38' },
  segmentTodo: { backgroundColor: 'rgba(255,255,255,0.18)' },
  code: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radii.md, paddingHorizontal: space[3], paddingVertical: space[2] },
  codeDigits: { letterSpacing: 6 },
  past: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  pastPressed: { opacity: 0.7 },
  thumb: { width: 52, height: 52, borderRadius: radii.md },
  again: { height: 40, paddingHorizontal: space[4], borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  againPressed: { backgroundColor: colors.surfacePressed },
}))
