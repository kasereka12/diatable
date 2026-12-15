import { useState } from 'react'
import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native'
import { Redirect } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { toastActionFailed } from '@/lib/actionFailed'
import { useSession } from '@/auth/SessionProvider'
import { useAddresses } from '@/features/addresses/useAddresses'
import { MapPicker } from '@/features/addresses/MapPicker'
import { mapsAvailable } from '@/lib/maps'
import { showToast } from '@/ui/Toast'
import type { CustomerAddress } from '@diatable/core'
import { layout, makeStyles, space, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Check, MapPin, Trash2 } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

/**
 * Saved delivery addresses: added from the checkout, removed here, and
 * placed exactly on the map (tap an address).
 */
export default function AddressesScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { session } = useSession()
  const { addresses, remove, movePoint } = useAddresses()
  const [placing, setPlacing] = useState<CustomerAddress | null>(null)

  if (!session) return <Redirect href="/connexion" />

  const onDelete = (id: string, label: string) => {
    Alert.alert(t('mobile.addresses.delete_title', { label }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('mobile.addresses.delete'), style: 'destructive', onPress: () => remove.mutate(id, { onError: toastActionFailed }) },
    ])
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.addresses.title')} />
      {addresses.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : (
        <FlatList
          data={addresses.data ?? []}
          keyExtractor={a => a.id}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable
                onPress={() => mapsAvailable && setPlacing(item)}
                disabled={!mapsAvailable}
                accessibilityRole="button"
                accessibilityHint={mapsAvailable ? t('mobile.map_picker.open') : undefined}
                style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
              >
                <View style={styles.badge}><Icon icon={MapPin} size="md" color="accent" /></View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{item.label}</Text>
                  <Text variant="meta" color="inkMuted" numberOfLines={2}>{item.address}</Text>
                  {mapsAvailable && (
                    item.latitude != null
                      ? <View style={styles.placed}><Icon icon={Check} size={12} color="success" /><Text variant="caption" color="success">{t('mobile.map_picker.placed')}</Text></View>
                      : <Text variant="caption" color="accent">{t('mobile.map_picker.open')}</Text>
                  )}
                </View>
              </Pressable>
              <Pressable
                onPress={() => onDelete(item.id, item.label)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('mobile.addresses.delete_a11y', { label: item.label })}
              >
                <Icon icon={Trash2} size="md" color="inkMuted" />
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.bigBadge}><Icon icon={MapPin} size="lg" color="inkSecondary" /></View>
              <Text variant="title" align="center">{t('mobile.addresses.empty_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.addresses.empty_body')}</Text>
            </View>
          }
        />
      )}

      <MapPicker
        visible={!!placing}
        initial={placing?.latitude != null && placing.longitude != null ? { lat: Number(placing.latitude), lng: Number(placing.longitude) } : null}
        onClose={() => setPlacing(null)}
        onConfirm={point => {
          if (!placing || !point.coords) return
          // The saved text is kept: it may hold the flat or floor.
          movePoint.mutate(
            { id: placing.id, point: { latitude: point.coords.lat, longitude: point.coords.lng, ...(placing.address.trim() ? {} : { address: point.text }), zone: point.zone ?? placing.zone } },
            { onSuccess: () => showToast({ text: t('mobile.map_picker.saved') }), onError: toastActionFailed },
          )
          setPlacing(null)
        }}
      />
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: space[10] },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingVertical: space[4] },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[4] },
  pressed: { opacity: 0.7 },
  placed: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  flex: { flex: 1 },
  divider: { height: 1, backgroundColor: colors.line },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space[3], paddingHorizontal: space[8], paddingTop: space[10] },
  bigBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
