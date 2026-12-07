import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { driverEarning } from '@diatable/core'
import { useDriver } from '@/features/driver/useDriver'
import { useDriverCash, type CashPeriod } from '@/features/driver/useDriverCash'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Wallet } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

/**
 * The driver's cash for today or the last 7 days. Pilot rule: the driver
 * takes the whole cash total, hands the food price to each restaurant and
 * keeps the delivery fee. Shows earned, collected, owed to restaurants (with
 * the split per restaurant) and every delivered run.
 */
export default function DriverCashScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const driver = useDriver()
  const [period, setPeriod] = useState<CashPeriod>('today')
  const cash = useDriverCash(driver.data?.id, period)
  const pull = usePullRefresh(cash.refetch)
  const s = cash.summary
  const mad = (n: number) => `${n.toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD`
  const time = (iso: string) => new Date(iso).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', period === 'today' ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <Text variant="display" accessibilityRole="header">{t('mobile.driver.cash_title')}</Text>

        <View style={styles.segment} accessibilityRole="tablist">
          {(['today', 'week'] as const).map(p => (
            <Pressable key={p} onPress={() => setPeriod(p)} accessibilityRole="tab" accessibilityState={{ selected: period === p }} style={[styles.segItem, period === p && styles.segOn]}>
              <Text variant="bodyStrong" color={period === p ? 'ink' : 'inkMuted'}>{t(`mobile.driver.cash_${p}`)}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.hero}>
          <Text variant="meta" color="onAccent">{t('mobile.driver.cash_earned')}</Text>
          <Text variant="display" color="onAccent" tabular>{mad(s.earned)}</Text>
          <Text variant="meta" color="onAccent">{t('mobile.driver.cash_runs', { count: s.runs })}</Text>
        </View>

        <View style={styles.row}>
          <View style={styles.stat}>
            <Text variant="caption" color="inkMuted">{t('mobile.driver.cash_collected')}</Text>
            <Text variant="title" tabular>{mad(s.collected)}</Text>
          </View>
          <View style={styles.stat}>
            <Text variant="caption" color="inkMuted">{t('mobile.driver.cash_to_restaurants')}</Text>
            <Text variant="title" color="accent" tabular>{mad(s.toRestaurants)}</Text>
          </View>
        </View>

        {s.byRestaurant.length > 0 && (
          <View style={styles.block}>
            <Text variant="bodyStrong">{t('mobile.driver.cash_per_restaurant')}</Text>
            {s.byRestaurant.map(r => (
              <View key={r.id} style={styles.line}>
                <Text variant="body" style={styles.flex} numberOfLines={1}>{r.name}</Text>
                <Text variant="bodyStrong" tabular>{mad(r.amount)}</Text>
              </View>
            ))}
          </View>
        )}

        {cash.data && cash.data.length > 0 ? (
          <View style={styles.block}>
            <Text variant="bodyStrong">{t('mobile.driver.cash_runs_title')}</Text>
            {cash.data.map(run => (
              <View key={run.id} style={styles.line}>
                <View style={styles.flex}>
                  <Text variant="body" numberOfLines={1}>#{run.id.slice(0, 8).toUpperCase()} · {run.restaurant?.name ?? '—'}</Text>
                  <Text variant="caption" color="inkMuted">
                    {time(run.delivered_at ?? run.updated_at)} · {run.payment_method === 'cash_on_delivery' ? t('mobile.orders.pay_cash') : t('mobile.orders.pay_card')}
                  </Text>
                </View>
                <View style={styles.amounts}>
                  <Text variant="bodyStrong" tabular>{run.payment_method === 'cash_on_delivery' ? mad(Number(run.total)) : '—'}</Text>
                  <Text variant="caption" color="success" tabular>+{mad(driverEarning(run))}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : !cash.isPending ? (
          <View style={styles.empty}>
            <View style={styles.badge}><Icon icon={Wallet} size="lg" color="inkSecondary" /></View>
            <Text variant="bodyStrong" align="center">{t('mobile.driver.cash_empty')}</Text>
          </View>
        ) : null}

        <Text variant="caption" color="inkMuted">{t('mobile.driver.cash_rule')}</Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4] },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.md, padding: 3 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: space[2], borderRadius: radii.md - 2 },
  segOn: { backgroundColor: colors.elevated },
  hero: { borderRadius: radii.lg, backgroundColor: colors.accent, padding: space[4], gap: 2 },
  row: { flexDirection: 'row', gap: space[3] },
  stat: { flex: 1, borderRadius: radii.md, backgroundColor: colors.surface, padding: space[3], gap: 2 },
  block: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[3] },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  amounts: { alignItems: 'flex-end' },
  flex: { flex: 1 },
  empty: { alignItems: 'center', gap: space[2], paddingTop: space[6] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
