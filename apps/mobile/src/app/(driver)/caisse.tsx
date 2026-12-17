import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { driverEarning, type CashRun } from '@diatable/core'
import { useDriver } from '@/features/driver/useDriver'
import { useDriverCash, type CashPeriod } from '@/features/driver/useDriverCash'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { LoadError } from '@/ui/LoadError'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Wallet } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { Reveal } from '@/ui/Reveal'

/**
 * The driver's cash for today, the last 7 or the last 30 days. Pilot rule: the driver
 * takes the whole cash total, hands the food price to each restaurant and
 * keeps the delivery fee. Shows earned, collected, owed to restaurants (with
 * the split per restaurant) and every delivered run.
 */
export default function DriverCashScreen() {
  const styles = useStyles()
  const colors = useColors()
  const insets = useSafeAreaInsets()
  const { t, i18n } = useTranslation()
  const driver = useDriver()
  const [period, setPeriod] = useState<CashPeriod>('today')
  const cash = useDriverCash(driver.data?.id, period)
  const pull = usePullRefresh(cash.refetch)
  const s = cash.summary
  const mad = (n: number) => `${n.toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD`
  const time = (iso: string) => new Date(iso).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', period === 'today' ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <View style={styles.screen}>
      {/* Light status bar text over the dark band. */}
      <ScreenStatusBar style="light" />
      {/* Virtualised: a month can hold hundreds of runs, only the visible rows are drawn. */}
      <FlatList<CashRun>
        data={cash.data ?? []}
        keyExtractor={run => run.id}
        contentContainerStyle={styles.content}
        initialNumToRender={15}
        windowSize={7}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.ink} colors={[colors.ink]} />}
        ListHeaderComponent={
        <View style={styles.header}>
        <View style={[styles.band, { paddingTop: insets.top + space[4] }]}>
          <View style={styles.overscroll} />
          <Text variant="display" style={styles.white} accessibilityRole="header">{t('mobile.driver.cash_title')}</Text>
          <View style={styles.segment} accessibilityRole="tablist">
            {(['today', 'week', 'month'] as const).map(p => (
              <Pressable key={p} onPress={() => setPeriod(p)} accessibilityRole="tab" accessibilityState={{ selected: period === p }} style={[styles.segItem, period === p && styles.segOn]}>
                <Text variant="label" style={period === p ? styles.segTextOn : styles.soft}>{t(`mobile.driver.cash_${p}`)}</Text>
              </Pressable>
            ))}
          </View>
          <Reveal key={period}>
            <Text variant="meta" style={styles.soft}>{t('mobile.driver.cash_earned_long')}</Text>
            <Text variant="display" style={[styles.white, styles.big]} tabular>{mad(s.earned)}</Text>
            <Text variant="meta" style={styles.peach}>{t('mobile.driver.cash_runs', { count: s.runs })}</Text>
          </Reveal>
        </View>

        <View style={styles.row}>
          <View style={styles.stat}>
            <Text variant="caption" color="inkMuted">{t('mobile.driver.cash_collected')}</Text>
            <Text variant="title" tabular>{mad(s.collected)}</Text>
          </View>
          <View style={[styles.stat, styles.statOwed]}>
            <Text variant="caption" color="accent">{t('mobile.driver.cash_to_restaurants')}</Text>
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

        {cash.data && cash.data.length > 0 && (
          <View style={styles.block}>
            <Text variant="bodyStrong">{t('mobile.driver.cash_runs_title')}</Text>
          </View>
        )}
        </View>
        }
        renderItem={({ item: run }) => (
              <View style={styles.line}>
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
        )}
        ListEmptyComponent={cash.isPending ? undefined : cash.isError ? <LoadError onRetry={() => void cash.refetch()} retrying={cash.isRefetching} /> : (
          <View style={styles.empty}>
            <View style={styles.badge}><Icon icon={Wallet} size="lg" color="inkSecondary" /></View>
            <Text variant="bodyStrong" align="center">{t('mobile.driver.cash_empty')}</Text>
          </View>
        )}
        ListFooterComponent={<Text variant="caption" color="inkMuted" style={styles.rule}>{t('mobile.driver.cash_rule')}</Text>}
      />
    </View>
  )
}

// Flat black band: the driver space is dark, like the Uber Driver app.
const HEADER = '#000000'

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10] },
  header: { gap: space[4] },
  rule: { paddingTop: space[4] },
  band: { marginHorizontal: -layout.gutter, backgroundColor: HEADER, paddingHorizontal: layout.gutter, paddingBottom: space[5], gap: space[4], borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet },
  overscroll: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000, backgroundColor: HEADER },
  white: { color: '#ffffff' },
  soft: { color: '#9d9da4' },
  peach: { color: '#f0a37e' },
  big: { fontSize: 40, lineHeight: 46 },
  segment: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radii.md, padding: 4 },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 38, borderRadius: radii.md - 3 },
  segOn: { backgroundColor: '#ffffff' },
  segTextOn: { color: '#121212' },
  statOwed: { backgroundColor: colors.accentSoft },
  row: { flexDirection: 'row', gap: space[3] },
  stat: { flex: 1, borderRadius: radii.lg + 2, backgroundColor: colors.surface, padding: space[3] + 2, gap: 4 },
  block: { gap: space[3], paddingTop: space[2] },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  amounts: { alignItems: 'flex-end' },
  flex: { flex: 1 },
  empty: { alignItems: 'center', gap: space[2], paddingTop: space[6] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
