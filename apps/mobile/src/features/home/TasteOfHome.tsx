import { Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { dishPrice, fetchPortionsLeft, fetchRestaurantListings, fetchTodayRendezvous, queryKeys } from '@diatable/core'
import { useOrigin } from '@/features/origin/useOrigin'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Text } from '@/ui/Text'

function dayPeriodKey(h: number) {
  if (h >= 5 && h < 11) return 'morning'
  if (h >= 11 && h < 15) return 'noon'
  if (h >= 15 && h < 18) return 'afternoon'
  if (h >= 18 && h < 23) return 'evening'
  return 'night'
}

/**
 * Two home sections that set DiaTable apart:
 * - "Ce soir, comme à Dakar": tables of the customer's own cuisine first;
 * - "Le rendez-vous du vendredi": the dishes whose day is today, with the
 *   portions left when the cook limits them.
 */
export function TasteOfHome() {
  const styles = useStyles()
  const { t } = useTranslation()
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
      {origin && tables.length > 0 && (
        <View style={styles.section}>
          <Text variant="title" style={styles.title}>{t(`mobile.origin.greeting_${dayPeriodKey(now.getHours())}`, { city: origin.city })}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {tables.map(r => (
              <Pressable key={r.id} onPress={() => router.push(`/restaurant/${r.id}`)} style={styles.tile} accessibilityRole="button">
                <RestaurantPhoto uri={r.image_url} name={r.name} style={styles.tilePhoto} initialSize={22} />
                <Text variant="bodyStrong" numberOfLines={1}>{r.name.trim()}</Text>
                <Text variant="meta" color="inkMuted" numberOfLines={1}>{r.location}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {dishes.length > 0 && (
        <View style={styles.section}>
          <Text variant="title" style={styles.title}>{t('mobile.rendezvous.title', { day: t(`mobile.rendezvous.day_${weekday}`) })}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {dishes.map(d => {
              const left = portions.data?.[d.id]
              const soldOut = left === 0
              return (
                <Pressable key={d.id} onPress={() => d.restaurant && router.push(`/restaurant/${d.restaurant.id}`)} style={styles.dish} accessibilityRole="button">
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
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { gap: space[5], marginTop: space[2] },
  section: { gap: space[3] },
  title: { paddingHorizontal: layout.gutter },
  rail: { gap: space[3], paddingHorizontal: layout.gutter },
  tile: { width: 150, gap: 2 },
  tilePhoto: { width: 150, height: 96, borderRadius: radii.md, marginBottom: 4 },
  dish: { width: 200, gap: 2 },
  dishPhoto: { width: 200, height: 120, borderRadius: radii.md, marginBottom: 4 },
  tag: { alignSelf: 'flex-start', borderRadius: radii.xs, backgroundColor: colors.surface, paddingHorizontal: 6, paddingVertical: 2 },
}))
