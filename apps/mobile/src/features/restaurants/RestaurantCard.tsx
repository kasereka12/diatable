import { memo } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { getEffectivelyOpen, type RestaurantWithPlan } from '@diatable/core'
import { deliveryWindow, formatRating, originLabel } from '@/features/home/format'
import { colors, radii, shadowSoft, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Star } from '@/ui/icons'
import { usePressFeedback } from '@/ui/motion'
import { Text } from '@/ui/Text'
import { RestaurantPhoto } from './RestaurantPhoto'

export const POPULAR_CARD_WIDTH = 228

export interface RestaurantCardProps {
  restaurant: RestaurantWithPlan
  /** list: full width, large photo. popular: 228 pt rail card. */
  variant?: 'list' | 'popular'
}

/** Rating chip: gold star + "4,7", or "Nouveau" without reviews. */
export function RatingChip({ restaurant: r }: { restaurant: Pick<RestaurantWithPlan, 'rating' | 'reviews'> }) {
  const { t, i18n } = useTranslation()
  const has = r.reviews > 0 && r.rating != null
  return (
    <View style={styles.chip}>
      {has && <Icon icon={Star} size={12} color="star" fill="star" />}
      <Text variant="label" tabular>{has ? formatRating(r.rating as number, i18n.language) : t('mobile.home.new')}</Text>
    </View>
  )
}

/** A table: tapping it opens its page (/restaurant/[id]). */
export const RestaurantCard = memo(function RestaurantCard({ restaurant: r, variant = 'list' }: RestaurantCardProps) {
  const { t, i18n } = useTranslation()
  const press = usePressFeedback()
  const closed = getEffectivelyOpen(r) === false
  const { min, max } = deliveryWindow(r.prep_time_min)
  const minutes = t('mobile.restaurant.minutes', { min, max })
  const homecook = r.type === 'homecook'
  const rating = r.reviews > 0 && r.rating != null ? t('mobile.home.rating_a11y', { rating: formatRating(r.rating, i18n.language), count: r.reviews }) : t('mobile.home.new')

  return (
    <Pressable
      onPress={() => router.push(`/restaurant/${r.id}`)}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={[r.name, originLabel(r), rating, minutes, homecook ? t('mobile.home.badge_homecook') : null, closed ? t('mobile.home.closed') : null].filter(Boolean).join(', ')}
      accessibilityHint={t('mobile.home.open_a11y', { name: r.name })}
      style={variant === 'popular' ? styles.popular : undefined}
    >
      <Animated.View style={press.style}>
        <View>
          <RestaurantPhoto
            uri={r.image_url}
            name={r.name}
            style={variant === 'popular' ? styles.popularPhoto : styles.listPhoto}
            closed={closed}
            closedLabel={t('mobile.home.closed')}
            initialSize={variant === 'popular' ? 40 : 56}
          />
          {homecook && (
            <View style={[styles.pill, styles.pillTopLeft]}>
              <Text variant="label">{t('mobile.home.badge_homecook')}</Text>
            </View>
          )}
          {variant === 'list' && (
            <View style={[styles.pill, styles.pillBottomRight]}>
              <Text variant="label" tabular>{minutes}</Text>
            </View>
          )}
        </View>
        <View style={styles.titleRow}>
          <Text variant={variant === 'popular' ? 'nameSmall' : 'name'} numberOfLines={1} style={styles.flex}>{r.name}</Text>
          {variant === 'list' && <RatingChip restaurant={r} />}
        </View>
        <Text variant="meta" color="inkMuted" numberOfLines={1}>
          {variant === 'popular' ? `${originLabel(r)} · ${minutes}` : originLabel(r)}
        </Text>
      </Animated.View>
    </Pressable>
  )
})

const styles = StyleSheet.create({
  popular: { width: POPULAR_CARD_WIDTH },
  popularPhoto: { width: POPULAR_CARD_WIDTH, height: 140, borderRadius: radii.md },
  listPhoto: { width: '100%', aspectRatio: 16 / 9, borderRadius: radii.lg },
  pill: {
    position: 'absolute',
    backgroundColor: colors.background,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    ...shadowSoft,
  },
  pillTopLeft: { top: 10, left: 10 },
  pillBottomRight: { bottom: 10, right: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[2] + 2 },
  flex: { flex: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
})
