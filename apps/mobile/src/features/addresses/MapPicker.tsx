import { useEffect, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Location from 'expo-location'
import MapView, { type Region } from 'react-native-maps'
import { useTranslation } from 'react-i18next'
import { DEFAULT_CITY, SERVICE_AREAS, serviceAreaAt } from '@diatable/core'
import { formatAddress, type LocatedAddress } from '@/features/checkout/useDeliveryAddress'
import { useUserLocation } from '@/location/LocationProvider'
import { makeStyles, radii, shadowFloat, shadowSoft, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { LocateFixed, MapPin, X } from '@/ui/icons'
import { Text } from '@/ui/Text'

type LatLng = { lat: number; lng: number }

const CLOSE = { latitudeDelta: 0.004, longitudeDelta: 0.004 }
const CITY = { latitudeDelta: 0.12, longitudeDelta: 0.12 }
const GEOCODE_AFTER_MS = 400

/**
 * Full-screen map to place an address exactly: the pin stays in the middle,
 * the customer moves the map under it, the address below follows. Gives the
 * driver the door, not a street name. Uses Google Maps on Android (same key
 * as the tracking map, free) and Apple Maps on iOS; the address text comes
 * from the phone's geocoder.
 */
export function MapPicker({ visible, initial, onClose, onConfirm }: {
  visible: boolean
  /** Where to start: the address already found, else the user, else the city. */
  initial: LatLng | null
  onClose: () => void
  onConfirm: (point: LocatedAddress) => void
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {visible && <PickerBody initial={initial} onClose={onClose} onConfirm={onConfirm} />}
    </Modal>
  )
}

function PickerBody({ initial, onClose, onConfirm }: Omit<Parameters<typeof MapPicker>[0], 'visible'>) {
  const styles = useStyles()
  const { t } = useTranslation()
  const location = useUserLocation()
  const map = useRef<MapView>(null)
  const start = initial ?? location.coords
  const [center, setCenter] = useState<LatLng>(start ?? SERVICE_AREAS[0].center)
  const [found, setFound] = useState<{ text: string; zone: string | null } | null>(null)
  const [moving, setMoving] = useState(false)

  // The address under the pin, once the map stops.
  useEffect(() => {
    let cancelled = false
    const id = setTimeout(() => {
      Location.reverseGeocodeAsync({ latitude: center.lat, longitude: center.lng })
        .then(([geo]) => { if (!cancelled) setFound(formatAddress(geo)) })
        .catch(() => { if (!cancelled) setFound({ text: '', zone: null }) })
    }, GEOCODE_AFTER_MS)
    return () => { cancelled = true; clearTimeout(id) }
  }, [center])

  const inArea = serviceAreaAt(center.lat, center.lng) !== null
  const onRegion = (r: Region) => {
    setMoving(false)
    setCenter({ lat: r.latitude, lng: r.longitude })
  }

  const goToMe = async () => {
    if (location.status !== 'granted') await location.request()
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      map.current?.animateToRegion({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, ...CLOSE }, 400)
    } catch {
      // No position: the customer moves the map by hand.
    }
  }

  const text = found?.text || t('mobile.map_picker.unnamed')

  return (
    <View style={styles.screen}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: center.lat, longitude: center.lng, ...(start ? CLOSE : CITY) }}
        onRegionChange={() => { if (!moving) setMoving(true) }}
        onRegionChangeComplete={onRegion}
        showsUserLocation={location.status === 'granted'}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
      />

      {/* The pin: its tip is the chosen point (the map's centre). */}
      <View pointerEvents="none" style={styles.pinWrap}>
        <View style={[styles.pin, moving && styles.pinLifted]}>
          <Icon icon={MapPin} size={40} color="accent" />
        </View>
        <View style={styles.pinShadow} />
      </View>

      <SafeAreaView edges={['top']} style={styles.top} pointerEvents="box-none">
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={8} style={styles.round}>
          <Icon icon={X} size="md" color="ink" />
        </Pressable>
        <View style={styles.titlePill}>
          <Text variant="label">{t('mobile.map_picker.title')}</Text>
        </View>
        <View style={styles.roundSpacer} />
      </SafeAreaView>

      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <Pressable onPress={() => void goToMe()} accessibilityRole="button" accessibilityLabel={t('mobile.map_picker.my_position')} style={[styles.round, styles.meButton]}>
          <Icon icon={LocateFixed} size="md" color="accent" />
        </Pressable>
        <Text variant="caption" color="inkMuted">{t('mobile.map_picker.hint')}</Text>
        <Text variant="bodyStrong" numberOfLines={2}>{found ? text : t('mobile.map_picker.searching')}</Text>
        {!inArea && <Text variant="meta" color="danger">{t('mobile.checkout.outside_zone', { city: DEFAULT_CITY })}</Text>}
        <Button
          label={t('mobile.map_picker.confirm')}
          large
          disabled={!inArea || moving || !found}
          onPress={() => onConfirm({ text: found?.text ?? '', zone: found?.zone ?? null, coords: center })}
        />
      </SafeAreaView>
    </View>
  )
}

const PIN = 40

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  pinWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  // Lift the icon by its height so its tip sits on the centre.
  pin: { transform: [{ translateY: -PIN / 2 }] },
  pinLifted: { transform: [{ translateY: -PIN / 2 - 8 }] },
  pinShadow: { position: 'absolute', width: 10, height: 4, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.25)' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[4], paddingTop: space[2] },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center', ...shadowSoft },
  roundSpacer: { width: 44 },
  titlePill: { paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radii.pill, backgroundColor: colors.elevated, ...shadowSoft },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: space[2], padding: space[5], paddingTop: space[5], borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, backgroundColor: colors.background, ...shadowFloat },
  meButton: { position: 'absolute', right: space[4], top: -44 - space[4] },
}))
