import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { getEffectivelyOpen, type RestaurantWithPlan } from '@diatable/core'
import { colors, layout, radii, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { BadgeCheck, ChefHat, Clock, Star } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { deliveryWindow, formatRating, originLabel } from './format'
import { RestaurantImage } from './RestaurantImage'

export interface RestaurantCardProps {
  restaurant: RestaurantWithPlan
  /** list: full width, 16:9 photo. featured: 280 pt rail card, 4:3 photo. */
  variant?: 'list' | 'featured'
}

export const FEATURED_CARD_WIDTH = 280

/**
 * A table, readable at a glance (§5): photo, origin label, name in Playfair,
 * then one meta line (rating · delivery window · status badge). No card
 * container and no shadow: it sits on the paper.
 *
 * Not pressable yet: the restaurant screen is the next step.
 */
export const RestaurantCard = memo(function RestaurantCard({ restaurant: r, variant = 'list' }: RestaurantCardProps) {
  const { t, i18n } = useTranslation()
  const featured = variant === 'featured'
  const closed = getEffectivelyOpen(r) === false
  const promoted = r.plan !== 'free'
  const { min, max } = deliveryWindow(r.prep_time_min)
  const hasRating = r.reviews > 0 && r.rating != null
  const rating = hasRating ? formatRating(r.rating as number, i18n.language) : null

  const a11y = [
    r.name,
    originLabel(r),
    hasRating ? t('mobile.home.rating_a11y', { rating, count: r.reviews }) : t('mobile.home.new'),
    t('mobile.home.delivery_range', { min, max }),
    r.type === 'homecook' ? t('mobile.home.badge_homecook') : r.is_verified ? t('mobile.home.badge_verified') : null,
    closed ? t('mobile.home.closed') : null,
    promoted ? t('mobile.home.promoted') : null,
  ].filter(Boolean).join(', ')

  return (
    <View
      style={featured ? styles.featured : undefined}
      accessible
      accessibilityLabel={a11y}
    >
      <RestaurantImage
        uri={r.image_url}
        name={r.name}
        aspectRatio={featured ? 4 / 3 : 16 / 9}
        closed={closed}
        closedLabel={t('mobile.home.closed')}
        monogramSize={featured ? 40 : 52}
      />
      <View style={styles.body}>
        <View style={styles.overlineRow}>
          <Text variant="overline" color="terracottaDeep" numberOfLines={1} style={styles.flex}>
            {originLabel(r)}
          </Text>
          {promoted && <Text variant="overline" color="inkMuted">{t('mobile.home.promoted')}</Text>}
        </View>
        <Text variant={featured ? 'nameSmall' : 'name'} numberOfLines={1}>{r.name}</Text>
        <View style={styles.meta}>
          {hasRating ? (
            <View style={styles.metaItem}>
              <Icon icon={Star} size={14} color="gold" fill="gold" />
              <Text variant="meta" tabular>{rating}</Text>
              <Text variant="meta" color="inkMuted" tabular>({r.reviews})</Text>
            </View>
          ) : (
            <Text variant="meta" color="terracottaDeep">{t('mobile.home.new')}</Text>
          )}
          <Dot />
          <View style={styles.metaItem}>
            <Icon icon={Clock} size={14} color="inkMuted" />
            <Text variant="meta" color="inkSoft" tabular>{t('mobile.home.delivery_range', { min, max })}</Text>
          </View>
          {r.type === 'homecook' ? (
            <Badge icon={ChefHat} label={t('mobile.home.badge_homecook')} tone="terracotta" />
          ) : r.is_verified ? (
            <Badge icon={BadgeCheck} label={t('mobile.home.badge_verified')} tone="ink" />
          ) : null}
        </View>
      </View>
    </View>
  )
})

function Dot() {
  return <Text variant="meta" color="rule">·</Text>
}

function Badge({ icon, label, tone }: { icon: typeof ChefHat; label: string; tone: 'terracotta' | 'ink' }) {
  const color = tone === 'terracotta' ? 'terracottaDeep' : 'inkSoft'
  return (
    <View style={[styles.badge, { borderColor: tone === 'terracotta' ? colors.terracotta : colors.rule }]}>
      <Icon icon={icon} size={12} color={color} />
      <Text variant="caption" color={color}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  featured: { width: FEATURED_CARD_WIDTH },
  body: { paddingTop: layout.photoGap, gap: space[1] },
  overlineRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space[2], rowGap: space[1], marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
    borderWidth: 1,
    marginStart: space[1],
  },
})
