import { memo } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { getClosedReason, getEffectivelyOpen, nextOpeningToday, prepWindow, type RestaurantWithPlan } from '@diatable/core'
import { formatRating, minutesRange, originLabel } from '@/features/home/format'
import { makeStyles, radii, shadowSoft, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Star } from '@/ui/icons'
import { usePressFeedback } from '@/ui/motion'
import { Text } from '@/ui/Text'
import { prefetchRestaurant } from '@/lib/prefetch'
import { RestaurantPhoto } from './RestaurantPhoto'

export interface RestaurantCardProps {
  restaurant: RestaurantWithPlan
}

/** Rating chip: gold star + "4,7", or "Nouveau" without reviews. */
export function RatingChip({ restaurant: r }: { restaurant: Pick<RestaurantWithPlan, 'rating' | 'reviews'> }) {
  const styles = useStyles()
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
export const RestaurantCard = memo(function RestaurantCard({ restaurant: r }: RestaurantCardProps) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const press = usePressFeedback()
  const closed = getEffectivelyOpen(r) === false
  // Closed by its hours and opening later today: "Ouvre à 19:00".
  const opensAt = closed && getClosedReason(r) === 'horaires' ? nextOpeningToday(r.hours) : null
  const closedLabel = opensAt ? t('mobile.home.opens_at', { time: opensAt }) : t('mobile.home.closed')
  // Preparation window computed from the dishes; unknown: not shown.
  const prep = prepWindow(r.prep_time_min, r.prep_time_max)
  const minutes = prep ? t('mobile.restaurant.minutes', minutesRange(prep)) : null
  const homecook = r.type === 'homecook'
  const rating = r.reviews > 0 && r.rating != null ? t('mobile.home.rating_a11y', { rating: formatRating(r.rating, i18n.language), count: r.reviews }) : t('mobile.home.new')

  return (
    <Pressable
      onPress={() => router.push(`/restaurant/${r.id}`)}
      onPressIn={() => { press.onPressIn(); prefetchRestaurant(r.id) }}
      onPressOut={press.onPressOut}
      accessibilityRole="button"
      accessibilityLabel={[r.name, originLabel(r), rating, minutes, r.has_promo ? t('mobile.home.badge_promo') : null, homecook ? t('mobile.home.badge_homecook') : null, closed ? t('mobile.home.closed') : null].filter(Boolean).join(', ')}
      accessibilityHint={t('mobile.home.open_a11y', { name: r.name })}
    >
      <Animated.View style={[press.style, closed && styles.closedCard]}>
        <View>
          <RestaurantPhoto
            uri={r.image_url}
            name={r.name}
            style={styles.listPhoto}
            closed={closed}
            closedLabel={closedLabel}
            initialSize={56}
          />
          {(homecook || r.has_promo) && (
            <View style={styles.pillsTopLeft}>
              {r.has_promo && (
                <View style={[styles.pill, styles.pillPromo]}>
                  <Text variant="label" color="onAccent">{t('mobile.home.badge_promo')}</Text>
                </View>
              )}
              {homecook && (
                <View style={styles.pill}>
                  <Text variant="label">{t('mobile.home.badge_homecook')}</Text>
                </View>
              )}
            </View>
          )}
          {minutes && (
            <View style={[styles.pill, styles.pillBottomRight]}>
              <Text variant="label" tabular>{minutes}</Text>
            </View>
          )}
        </View>
        <View style={styles.titleRow}>
          <Text variant="name" numberOfLines={1} style={styles.flex}>{r.name}</Text>
          <RatingChip restaurant={r} />
        </View>
        <Text variant="meta" color="inkMuted" numberOfLines={1}>
          {originLabel(r)}
        </Text>
      </Animated.View>
    </Pressable>
  )
})

const useStyles = makeStyles(colors => ({
  closedCard: { opacity: 0.6 },
  listPhoto: { width: '100%', aspectRatio: 16 / 9, borderRadius: radii.lg },
  pill: {
    backgroundColor: colors.elevated,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    ...shadowSoft,
  },
  pillsTopLeft: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  pillPromo: { backgroundColor: colors.accent },
  pillBottomRight: { position: 'absolute', bottom: 10, right: 10 },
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
}))
