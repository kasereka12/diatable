import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { layout, makeStyles, radii, space } from '@/theme'
import { Text } from '@/ui/Text'
import { orderLiveEta, orderEta, orderSteps, stepKey, stepsDone } from './orderEta'
import { useMinuteTick } from './useMinuteTick'
import { useMyOrders } from './useMyOrders'

/**
 * While an order is in progress, a dark bar follows the customer at the
 * bottom of Home: the step, when it arrives, a small progress line. Tapping
 * it opens the tracking. It goes away once the order is delivered.
 */
export function LiveOrderBar({ bottom }: { bottom: number }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const { active } = useMyOrders()
  const o = active[0]
  const now = useMinuteTick(!!o)
  if (!o) return null

  const live = orderLiveEta(o, now)
  const eta = live?.at ?? orderEta(o, now)
  const time = eta?.toLocaleTimeString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })
  const done = stepsDone(o)
  const steps = orderSteps(o)
  const name = (o as { restaurants?: { name?: string } | null }).restaurants?.name?.trim()

  return (
    <Pressable
      onPress={() => router.push(`/commande/${o.id}`)}
      accessibilityRole="button"
      accessibilityLabel={t('mobile.live_bar.a11y')}
      style={({ pressed }) => [styles.bar, { bottom }, pressed && styles.pressed]}
    >
      <View style={styles.dot} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" color="onPhoto" numberOfLines={1}>
          {name ? t('mobile.live_bar.step_at', { step: t(stepKey(o)), name }) : t(stepKey(o))}
        </Text>
        <Text variant="caption" style={styles.sub} numberOfLines={1}>
          {o.scheduled_for && time ? t('mobile.live_bar.scheduled', { time }) : time ? t('mobile.live_bar.eta', { time }) : t('mobile.live_bar.follow')}
          {live?.late ? `  ·  ${t('mobile.live_bar.late')}` : ''}
          {active.length > 1 ? `  ·  ${t('mobile.live_bar.more', { count: active.length - 1 })}` : ''}
        </Text>
        <View style={styles.steps}>
          {steps.map((s, i) => <View key={s} style={[styles.step, i < done && styles.stepDone]} />)}
        </View>
      </View>
      <Text variant="bodyStrong" color="onPhoto">{t('mobile.live_bar.open')}</Text>
    </Pressable>
  )
}

const useStyles = makeStyles(() => ({
  bar: {
    position: 'absolute', left: layout.gutter, right: layout.gutter,
    flexDirection: 'row', alignItems: 'center', gap: space[3],
    borderRadius: radii.lg, backgroundColor: '#121212', paddingHorizontal: space[3], paddingVertical: space[3],
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
  pressed: { opacity: 0.9 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#4ade80' },
  flex: { flex: 1 },
  sub: { color: '#d4d4d8' },
  steps: { flexDirection: 'row', gap: 3, marginTop: 6 },
  step: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  stepDone: { backgroundColor: '#ffffff' },
}))
