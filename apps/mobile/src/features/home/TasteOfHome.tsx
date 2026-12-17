import { Pressable, ScrollView, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { dishPrice, fetchPortionsLeft, fetchRestaurantListings, fetchTodayRendezvous, prepWindow, queryKeys } from '@diatable/core'
import { formatRating, minutesRange } from '@/features/home/format'
import { useOrigin } from '@/features/origin/useOrigin'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { prefetchRestaurant } from '@/lib/prefetch'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

/**
 * Two home sections that set DiaTable apart:
 * - "Aujourd'hui seulement": the weekly dishes whose day is today (set by the
 *   vendor on the dish, "rendez-vous" day). The first one is shown large,
 *   with the portions left when the cook limits them; the others follow;
 * - "Ce soir, comme à Dakar": tables of the customer's own cuisine.
 */
export function TasteOfHome() {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const { origin } = useOrigin()
  const now = new Date()
  const weekday = now.getDay()

  const home = useQuery({
    queryKey: queryKeys.restaurantListings({ cuisine: origin?.cuisine }, 0),
    queryFn: () => fetchRestaurantListings(supabase, { cuisine: origin?.cuisine }, 0),
    enabled: !!origin,
  })
  const rendezvous = useQuery({
    queryKey: ['rendezvous', weekday],
    queryFn: () => fetchTodayRendezvous(supabase, weekday),
    staleTime: 5 * 60_000,
  })
  const limitedIds = (rendezvous.data ?? []).filter(d => d.daily_portions != null).map(d => d.id)
  const portions = useQuery({
    queryKey: ['portions-left', limitedIds],
    queryFn: () => fetchPortionsLeft(supabase, limitedIds),
    enabled: limitedIds.length > 0,
    refetchInterval: 60_000,
  })

  const tables = (home.data?.data ?? []).slice(0, 8)
  const dishes = rendezvous.data ?? []
  if (tables.length === 0 && dishes.length === 0) return null

  return (
    <View style={styles.wrap}>
      {dishes[0] && (() => {
        const d = dishes[0]
        const left = portions.data?.[d.id]
        const soldOut = left === 0
        return (
          <Reveal>
            <Pressable onPressIn={() => d.restaurant && prefetchRestaurant(d.restaurant.id)} onPress={() => d.restaurant && router.push(`/restaurant/${d.restaurant.id}`)} accessibilityRole="button" style={styles.hero}>
              <RestaurantPhoto uri={d.image_url ?? d.restaurant?.image_url ?? null} name={d.name} style={styles.heroPhoto} initialSize={40} closed={soldOut} closedLabel={t('mobile.rendezvous.sold_out')} />
              <LinearGradient colors={['rgba(10,8,6,0.05)', 'rgba(10,8,6,0.85)']} style={styles.heroShade} />
              <View style={styles.heroText}>
                <View style={styles.heroBadge}><Text variant="label" color="onAccent">{t('mobile.rendezvous.today_only')}</Text></View>
                <Text variant="title" style={styles.heroTitle} numberOfLines={2}>{t('mobile.rendezvous.hero_title', { dish: d.name, day: t(`mobile.rendezvous.day_${weekday}`) })}</Text>
                <Text variant="meta" style={styles.heroMeta} numberOfLines={1}>
                  {d.restaurant?.name?.trim()} · {dishPrice(d)} MAD{left != null && !soldOut ? ` · ${t('mobile.rendezvous.left', { count: left })}` : ''}
                </Text>
              </View>
            </Pressable>
          </Reveal>
        )
      })()}
      {dishes.length > 1 && (
        <View style={styles.section}>
          <Text variant="title" style={styles.title}>{t('mobile.rendezvous.title', { day: t(`mobile.rendezvous.day_${weekday}`) })}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {dishes.slice(1).map(d => {
              const left = portions.data?.[d.id]
              const soldOut = left === 0
              return (
                <Pressable key={d.id} onPressIn={() => d.restaurant && prefetchRestaurant(d.restaurant.id)} onPress={() => d.restaurant && router.push(`/restaurant/${d.restaurant.id}`)} style={styles.dish} accessibilityRole="button">
                  <RestaurantPhoto uri={d.image_url ?? d.restaurant?.image_url ?? null} name={d.name} style={styles.dishPhoto} initialSize={22} closed={soldOut} closedLabel={t('mobile.rendezvous.sold_out')} />
                  <View style={styles.tag}><Text variant="caption" color="accent">{t('mobile.rendezvous.tag', { day: t(`mobile.rendezvous.day_${weekday}`) })}</Text></View>
                  <Text variant="bodyStrong" numberOfLines={1}>{d.name}</Text>
                  <Text variant="meta" color="inkMuted" numberOfLines={1}>{d.restaurant?.name?.trim()} · {dishPrice(d)} MAD</Text>
                  {left != null && !soldOut && <Text variant="meta" color={left <= 5 ? 'danger' : 'inkSecondary'}>{t('mobile.rendezvous.left', { count: left })}</Text>}
                </Pressable>
              )
            })}
          </ScrollView>
        </View>
      )}
      {origin && tables.length > 0 && (
        <View style={styles.section}>
          <View style={styles.titleRow}>
            <Text variant="title" numberOfLines={1} style={styles.flex}>{t('mobile.origin.rail_title', { country: t(`mobile.origin.country_${origin.code}`) })}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {tables.map(r => (
              <Pressable key={r.id} onPressIn={() => prefetchRestaurant(r.id)} onPress={() => router.push(`/restaurant/${r.id}`)} style={styles.tile} accessibilityRole="button">
                <RestaurantPhoto uri={r.image_url} name={r.name} style={styles.tilePhoto} initialSize={22} />
                <Text variant="bodyStrong" numberOfLines={1}>{r.name.trim()}</Text>
                <Text variant="meta" color="inkMuted" numberOfLines={1}>
                  {[r.reviews > 0 && r.rating != null ? `${formatRating(r.rating, i18n.language)} ★` : null, prepWindow(r.prep_time_min, r.prep_time_max) ? t('mobile.restaurant.minutes', minutesRange(prepWindow(r.prep_time_min, r.prep_time_max) as { min: number; max: number })) : r.location].filter(Boolean).join(' · ')}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { gap: space[5], marginTop: space[5] },
  hero: { marginHorizontal: layout.gutter, height: 210, borderRadius: radii.lg + 6, overflow: 'hidden' },
  heroPhoto: { width: '100%', height: '100%', borderRadius: 0 },
  heroShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroText: { position: 'absolute', left: space[4], right: space[4], bottom: space[4], gap: 6 },
  heroBadge: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  heroTitle: { color: '#ffffff', fontSize: 22, lineHeight: 27 },
  heroMeta: { color: '#e8e2dc' },
  section: { gap: space[3] },
  title: { paddingHorizontal: layout.gutter },
  rail: { gap: space[3], paddingHorizontal: layout.gutter },
  tile: { width: 160, gap: 2 },
  tilePhoto: { width: 160, height: 110, borderRadius: radii.lg, marginBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', paddingHorizontal: layout.gutter },
  flex: { flex: 1 },
  dish: { width: 200, gap: 2 },
  dishPhoto: { width: 200, height: 120, borderRadius: radii.md, marginBottom: 4 },
  tag: { alignSelf: 'flex-start', borderRadius: radii.xs, backgroundColor: colors.surface, paddingHorizontal: 6, paddingVertical: 2 },
}))
