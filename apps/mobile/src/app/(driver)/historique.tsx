import { FlatList, RefreshControl, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { HistoryRow } from '@/features/driver/RunCards'
import { useDriver, useDriverWork } from '@/features/driver/useDriver'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { History } from '@/ui/icons'
import { LoadError } from '@/ui/LoadError'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

/** Delivered runs (last 30) with today's and total counts. */
export default function DriverHistoryScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const driver = useDriver()
  const { runs } = useDriverWork(driver.data)
  const pull = usePullRefresh(runs.refetch)
  const history = runs.data?.history ?? []
  const todayKey = new Date().toDateString()
  const today = history.filter(r => new Date(r.created_at).toDateString() === todayKey).length

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList
        data={history}
        keyExtractor={r => r.id}
        renderItem={({ item }) => <HistoryRow run={item} />}
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display" accessibilityRole="header">{t('mobile.driver.history_title')}</Text>
            <View style={styles.stats}>
              <Stat value={history.length} label={t('mobile.driver.stat_total')} />
              <Stat value={today} label={t('mobile.driver.stat_today')} />
              <Stat value={runs.data?.active.length ?? 0} label={t('mobile.driver.stat_active')} />
            </View>
          </View>
        }
        ListEmptyComponent={runs.isPending ? undefined : runs.isError && !runs.data ? <LoadError onRetry={() => void runs.refetch()} retrying={runs.isRefetching} /> : (
          <View style={styles.empty}>
            <View style={styles.badge}><Icon icon={History} size="lg" color="inkSecondary" /></View>
            <Text variant="bodyStrong" align="center">{t('mobile.driver.history_empty')}</Text>
            <Text variant="meta" color="inkMuted" align="center">{t('mobile.driver.history_empty_body')}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  const styles = useStyles()
  return (
    <View style={styles.stat}>
      <Text variant="title" tabular>{value}</Text>
      <Text variant="caption" color="inkMuted">{label}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10], flexGrow: 1 },
  header: { paddingTop: space[5], paddingBottom: space[3], gap: space[4] },
  stats: { flexDirection: 'row', gap: space[3] },
  stat: { flex: 1, borderRadius: radii.md, backgroundColor: colors.surface, padding: space[3], gap: 2 },
  divider: { height: 1, backgroundColor: colors.line },
  empty: { alignItems: 'center', gap: space[2], paddingTop: space[10] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
