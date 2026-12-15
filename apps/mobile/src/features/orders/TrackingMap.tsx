import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import Constants from 'expo-constants'
import MapView, { Marker } from 'react-native-maps'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchOrderTracking, type LatLng } from '@diatable/core'
import { supabase } from '@/lib/supabase'
import { makeStyles, radii, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Bike, ChefHat, House, type LucideIcon } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * Android needs a Google Maps key at build time (app.config.js); without one
 * MapView crashes the app, so the screen shows its fallback instead.
 */
const mapsAvailable = Platform.OS !== 'android' || Constants.expoConfig?.extra?.androidMapsKey === true

/** The driver's position is refreshed this often while the order moves. */
const REFRESH_MS = 10_000

/**
 * Live map of a delivery: the table, the delivery point and, once a driver
 * has taken the order, the driver (refreshed every 10 s). Positions come
 * from order_tracking, which only answers the order's own customer.
 */
export function TrackingMap({ orderId, live, height = 240, flush = false, fallback = null }: {
  orderId: string
  live: boolean
  height?: number
  /** Edge to edge, no rounded corners, caption over the map (screen hero). */
  flush?: boolean
  /** Shown instead while there is nothing to draw (no position yet). */
  fallback?: ReactNode
}) {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const map = useRef<MapView>(null)

  const tracking = useQuery({
    queryKey: ['orderTracking', orderId],
    queryFn: () => fetchOrderTracking(supabase, orderId),
    refetchInterval: live ? REFRESH_MS : false,
    staleTime: 0,
  })
  const data = tracking.data

  const points = useMemo(
    () => [data?.driver, data?.restaurant, data?.destination].filter((p): p is LatLng & object => !!p),
    [data],
  )
  // Frame once, and again only when a point appears (e.g. the driver is assigned),
  // not on every move: the customer may be panning the map.
  const fitKey = [!!data?.driver, !!data?.restaurant, !!data?.destination].join('|')

  // Keep everyone in view when the set of points changes.
  useEffect(() => {
    if (points.length === 0) return
    const id = setTimeout(() => {
      map.current?.fitToCoordinates(points.map(p => ({ latitude: p.lat, longitude: p.lng })), {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated: true,
      })
    }, 250)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey])

  if (!mapsAvailable || !data || (!data.restaurant && !data.destination)) return <>{fallback}</>
  const first = data.driver ?? data.destination ?? data.restaurant
  if (!first) return <>{fallback}</>

  const minutesAgo = data.driver?.updatedAt ? Math.max(0, Math.round((Date.now() - new Date(data.driver.updatedAt).getTime()) / 60_000)) : null

  return (
    <View style={flush ? styles.flush : styles.wrap}>
      <MapView
        ref={map}
        style={[styles.map, { height }]}
        initialRegion={{ latitude: first.lat, longitude: first.lng, latitudeDelta: 0.05, longitudeDelta: 0.05 }}
        toolbarEnabled={false}
        showsPointsOfInterests={false}
        accessibilityLabel={t('mobile.tracking.map_a11y')}
      >
        {data.restaurant && (
          <Marker coordinate={{ latitude: data.restaurant.lat, longitude: data.restaurant.lng }} title={t('mobile.tracking.restaurant')} tracksViewChanges={false}>
            <Pin icon={ChefHat} color={colors.ink} />
          </Marker>
        )}
        {data.destination && (
          <Marker coordinate={{ latitude: data.destination.lat, longitude: data.destination.lng }} title={t('mobile.tracking.you')} tracksViewChanges={false}>
            <Pin icon={House} color={colors.success} />
          </Marker>
        )}
        {data.driver && (
          <Marker coordinate={{ latitude: data.driver.lat, longitude: data.driver.lng }} title={t('mobile.tracking.driver')} tracksViewChanges={false}>
            <Pin icon={Bike} color={colors.accent} large />
          </Marker>
        )}
      </MapView>
      <View style={flush ? styles.captionOver : styles.caption}>
        <Text variant="meta" color={data.driver ? 'accent' : 'inkMuted'}>
          {data.driver
            ? minutesAgo != null && minutesAgo >= 1
              ? t('mobile.tracking.driver_updated', { count: minutesAgo })
              : t('mobile.tracking.driver_live')
            : live ? t('mobile.tracking.waiting_driver') : t('mobile.tracking.ended')}
        </Text>
      </View>
    </View>
  )
}

function Pin({ icon, color, large }: { icon: LucideIcon; color: string; large?: boolean }) {
  const size = large ? 40 : 32
  return (
    <View style={[pinStyles.pin, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Icon icon={icon} size={large ? 20 : 16} color="onAccent" />
    </View>
  )
}

const pinStyles = StyleSheet.create({
  pin: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
})

const useStyles = makeStyles(colors => ({
  wrap: { borderRadius: radii.lg, overflow: 'hidden', backgroundColor: colors.surface },
  map: { height: 240, width: '100%' },
  caption: { paddingHorizontal: space[4], paddingVertical: space[3] },
  flush: { backgroundColor: colors.surface },
  // Over the map, above the sheet that overlaps its bottom edge.
  captionOver: { position: 'absolute', right: space[4], bottom: radii.sheet + space[3], backgroundColor: colors.elevated, borderRadius: radii.pill, paddingHorizontal: space[3], paddingVertical: 6 },
}))
