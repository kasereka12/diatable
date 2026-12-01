import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { POPULAR_CARD_WIDTH } from '@/features/restaurants/RestaurantCard'
import { colors, layout, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { RefreshCw, SearchX, WifiOff } from '@/ui/icons'
import { SkeletonBlock, useSkeletonPulse } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'

/** Skeleton of a list card: 16:9 photo, name + chip, meta line. */
export function ListCardSkeleton() {
  const opacity = useSkeletonPulse()
  return (
    <View style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SkeletonBlock height={0} radius={radii.lg} opacity={opacity} style={styles.photo} />
      <View style={styles.titleRow}>
        <SkeletonBlock width="55%" height={18} opacity={opacity} />
        <SkeletonBlock width={44} height={20} radius={radii.pill} opacity={opacity} />
      </View>
      <SkeletonBlock width="40%" height={13} opacity={opacity} style={styles.gap} />
    </View>
  )
}

/** Skeleton of the Popular rail and the bubbles. */
export function TopSkeleton() {
  const opacity = useSkeletonPulse()
  return (
    <View style={styles.top} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.rowPad}>
        {[0, 1, 2, 3, 4].map(i => <SkeletonBlock key={i} width={60} height={60} radius={30} opacity={opacity} />)}
      </View>
      <SkeletonBlock width={130} height={22} opacity={opacity} style={styles.pad} />
      <View style={styles.rowPad}>
        {[0, 1].map(i => <SkeletonBlock key={i} width={POPULAR_CARD_WIDTH} height={140} radius={radii.md} opacity={opacity} />)}
      </View>
    </View>
  )
}

/** Nothing matches: what happened and the action that fixes it. */
export function EmptyState({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={styles.state}>
      <View style={styles.badge}><Icon icon={SearchX} size="lg" color="inkSecondary" /></View>
      <Text variant="title" align="center">{t('mobile.home.empty_title')}</Text>
      <Text variant="body" color="inkMuted" align="center">
        {filtered ? t('mobile.home.empty_body_filtered') : t('mobile.home.empty_body')}
      </Text>
      {filtered && <Button variant="secondary" block={false} label={t('mobile.home.clear_filters')} onPress={onClear} />}
    </View>
  )
}

/** Load failed with nothing cached: offline vs server, and a retry. */
export function ErrorState({ online, onRetry, retrying }: { online: boolean; onRetry: () => void; retrying: boolean }) {
  const { t } = useTranslation()
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      <View style={styles.badge}><Icon icon={online ? RefreshCw : WifiOff} size="lg" color="inkSecondary" /></View>
      <Text variant="title" align="center">{t('mobile.home.error_title')}</Text>
      <Text variant="body" color="inkMuted" align="center">{online ? t('mobile.home.error_server') : t('mobile.home.error_offline')}</Text>
      <Button block={false} label={t('mobile.home.retry')} loading={retrying} onPress={onRetry} />
    </View>
  )
}

/** Refresh failed but cached tables are shown. */
export function StaleBanner() {
  const { t } = useTranslation()
  return (
    <View style={styles.banner} accessibilityLiveRegion="polite">
      <Icon icon={WifiOff} size="sm" color="inkSecondary" />
      <Text variant="meta" color="inkSecondary">{t('mobile.home.stale_banner')}</Text>
    </View>
  )
}

/** Next page failed: inline retry at the end of the list. */
export function LoadMoreError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={styles.loadMore}>
      <Text variant="meta" color="inkSecondary">{t('mobile.home.load_more_error')}</Text>
      <Button variant="quiet" block={false} label={t('mobile.home.retry')} onPress={onRetry} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: layout.gutter, marginBottom: space[6] },
  photo: { height: undefined, aspectRatio: 16 / 9 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space[3] },
  gap: { marginTop: space[2] },
  top: { gap: space[5] },
  rowPad: { flexDirection: 'row', gap: space[3], paddingHorizontal: layout.gutter, overflow: 'hidden' },
  pad: { marginHorizontal: layout.gutter },
  state: { paddingHorizontal: space[8], paddingVertical: space[10], gap: space[3], alignItems: 'center' },
  badge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: space[1] },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginHorizontal: layout.gutter, padding: space[3], borderRadius: radii.md, backgroundColor: colors.surface },
  loadMore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.gutter, paddingVertical: space[4] },
})
