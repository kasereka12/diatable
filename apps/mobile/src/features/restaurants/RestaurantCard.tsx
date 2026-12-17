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

/** Rating line: "4,7 ★ (32)", or "Nouveau" without reviews. */
function RatingLine({ restaurant: r }: { restaurant: Pick<RestaurantWithPlan, 'rating' | 'reviews'> }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  if (!(r.reviews > 0 && r.rating != null)) return <Text variant="label" color="accent">{t('mobile.home.new')}</Text>
  return (
    <View style={styles.rating}>
      <Text variant="label" tabular>{formatRating(r.rating, i18n.language)}</Text>
      <Icon icon={Star} size={12} color="ink" fill="ink" />
      <Text variant="meta" color="inkMuted" tabular>({r.reviews})</Text>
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
        </View>
        <Text variant="name" numberOfLines={1} style={styles.title}>{r.name}</Text>
        <Text variant="meta" color="inkMuted" numberOfLines={1}>
          {[originLabel(r), minutes].filter(Boolean).join(' · ')}
        </Text>
        <RatingLine restaurant={r} />
      </Animated.View>
    </Pressable>
  )
})

const useStyles = makeStyles(colors => ({
  closedCard: { opacity: 0.6 },
  listPhoto: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12 },
  // Square-ish badges on the photo, like Uber Eats offers.
  pill: {
    backgroundColor: colors.elevated,
    borderRadius: radii.xs - 2,
    paddingHorizontal: 7,
    paddingVertical: 3,
    ...shadowSoft,
  },
  pillsTopLeft: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  pillPromo: { backgroundColor: colors.accent },
  title: { marginTop: space[2] + 2 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
}))
