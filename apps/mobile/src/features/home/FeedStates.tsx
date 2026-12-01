import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { layout, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { RefreshCw, WifiOff } from '@/ui/icons'
import { SkeletonBlock, useSkeletonPulse } from '@/ui/Skeleton'
import { Text } from '@/ui/Text'
import { FEATURED_CARD_WIDTH } from './RestaurantCard'

/** Skeleton in the exact shape of a list card (§3.9): 16:9 photo, origin, name, meta. */
export function ListCardSkeleton() {
  const opacity = useSkeletonPulse()
  return (
    <View style={styles.listCard} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SkeletonBlock height={0} radius={radii.md} opacity={opacity} style={styles.photo169} />
      <SkeletonBlock width="45%" height={11} opacity={opacity} style={styles.gapTop} />
      <SkeletonBlock width="70%" height={20} opacity={opacity} style={styles.gapSmall} />
      <SkeletonBlock width="55%" height={13} opacity={opacity} style={styles.gapSmall} />
    </View>
  )
}

/** Skeleton for the Featured rail: two 4:3 cards, the second cut by the edge. */
export function FeaturedSkeleton() {
  const opacity = useSkeletonPulse()
  return (
    <View style={styles.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1].map(i => (
        <View key={i} style={{ width: FEATURED_CARD_WIDTH }}>
          <SkeletonBlock height={(FEATURED_CARD_WIDTH * 3) / 4} radius={radii.md} opacity={opacity} />
          <SkeletonBlock width="40%" height={11} opacity={opacity} style={styles.gapTop} />
          <SkeletonBlock width="65%" height={17} opacity={opacity} style={styles.gapSmall} />
        </View>
      ))}
    </View>
  )
}

/** Nothing matches (§3.9): a Playfair italic line, why, and the action that fixes it. */
export function EmptyState({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={styles.state}>
      <Text variant="titleItalic">{t('mobile.home.empty_title')}</Text>
      <Text variant="body" color="inkSoft">
        {filtered ? t('mobile.home.empty_body_filtered') : t('mobile.home.empty_body')}
      </Text>
      {filtered && (
        <Button variant="secondary" block={false} label={t('mobile.home.clear_filters')} onPress={onClear} />
      )}
    </View>
  )
}

/** Load failed with nothing cached: offline vs server, and a retry. */
export function ErrorState({ online, onRetry, retrying }: { online: boolean; onRetry: () => void; retrying: boolean }) {
  const { t } = useTranslation()
  return (
    <View style={styles.state} accessibilityLiveRegion="polite">
      {!online && <Icon icon={WifiOff} size="lg" color="terracotta" />}
      <Text variant="titleItalic">{t('mobile.home.error_title')}</Text>
      <Text variant="body" color="inkSoft">{online ? t('mobile.home.error_server') : t('mobile.home.error_offline')}</Text>
      <Button block={false} icon={RefreshCw} label={t('mobile.home.retry')} loading={retrying} onPress={onRetry} />
    </View>
  )
}

/** Refresh failed but cached tables are shown: a quiet line, not a takeover. */
export function StaleBanner() {
  const { t } = useTranslation()
  return (
    <View style={styles.banner} accessibilityLiveRegion="polite">
      <Icon icon={WifiOff} size="sm" color="inkSoft" />
      <Text variant="caption" color="inkSoft">{t('mobile.home.stale_banner')}</Text>
    </View>
  )
}

/** Next page failed: inline retry at the end of the list. */
export function LoadMoreError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <View style={styles.loadMore}>
      <Text variant="meta" color="inkSoft">{t('mobile.home.load_more_error')}</Text>
      <Button variant="quiet" block={false} label={t('mobile.home.retry')} onPress={onRetry} />
    </View>
  )
}

const styles = StyleSheet.create({
  listCard: { paddingHorizontal: layout.gutter },
  photo169: { height: undefined, aspectRatio: 16 / 9 },
  gapTop: { marginTop: layout.photoGap + 2 },
  gapSmall: { marginTop: space[2] },
  rail: { flexDirection: 'row', gap: space[4], paddingHorizontal: layout.gutter, overflow: 'hidden' },
  state: { paddingHorizontal: layout.gutter, paddingVertical: space[8], gap: space[3], alignItems: 'flex-start' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginHorizontal: layout.gutter,
    paddingVertical: space[2],
  },
  loadMore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.gutter, paddingVertical: space[4] },
})
