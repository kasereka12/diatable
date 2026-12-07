import { useState } from 'react'
import { ActionSheetIOS, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import * as ImagePicker from 'expo-image-picker'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  applyAsDriver,
  DRIVER_DOCUMENTS_BUCKET,
  DRIVER_PHOTO_COLUMN,
  queryKeys,
  signDriverDocuments,
  submitDriverDocuments,
  VEHICLE_TYPES,
  type DeliveryDriver,
  type DriverPhotoKey,
  type PartnerStatus,
  type VehicleType,
} from '@diatable/core'
import { toMoroccanE164 } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Camera, Clock } from '@/ui/icons'
import { PhoneField } from '@/ui/PhoneField'
import { ActivationChecklist } from '@/features/trust/TrustViews'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/** Vehicle choice (chips), shared by the application and the profile edit. */
export function VehiclePicker({ value, onChange }: { value: VehicleType; onChange: (v: VehicleType) => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  return (
    <View style={styles.block}>
      <Text variant="meta" color="inkSecondary">{t('mobile.driver.vehicle')}</Text>
      <View style={styles.chips}>
        {VEHICLE_TYPES.filter(v => v === 'moto' || v === value).map(v => {
          const on = v === value
          return (
            <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
              <Text variant="bodyStrong" color={on ? 'onAccent' : 'ink'}>{t(`mobile.driver.vehicle_${v}`)}</Text>
            </Pressable>
          )
        })}
      </View>
      <Text variant="caption" color="inkMuted">{t('mobile.trust.moto_only')}</Text>
    </View>
  )
}

/**
 * "Become a driver" (signed in): name, phone, vehicle. Creates an inactive
 * external driver and switches the account to the driver role, then the
 * driver space asks for the documents.
 */
export function DriverApplication({ showBack }: { showBack?: boolean }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { session, profile } = useSession()
  const [name, setName] = useState(profile?.full_name?.trim() ?? '')
  // Phone accounts: start from the number they signed in with (national form, the field shows +212).
  const [phone, setPhone] = useState(session?.user.phone?.startsWith('212') ? `0${session.user.phone.slice(3)}` : '')
  const [vehicle, setVehicle] = useState<VehicleType>('moto')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (!name.trim()) { setError(t('mobile.driver.name_required')); return }
    const e164 = toMoroccanE164(phone)
    if (!e164) { setError(t('mobile.driver.apply_phone_required')); return }
    if (!session) return
    setBusy(true)
    try {
      await applyAsDriver(supabase, { id: session.user.id, email: session.user.email ?? null }, { full_name: name, phone: e164, vehicle_type: vehicle })
      // New role → the layouts move the user to the driver space, which asks for the documents.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile(session.user.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.driver(session.user.id) }),
      ])
    } catch {
      setError(t('mobile.driver.apply_error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      {showBack ? <ScreenHeader title={t('mobile.driver.apply_title')} /> : null}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {!showBack && <Text variant="display" accessibilityRole="header">{t('mobile.driver.apply_title')}</Text>}
          <Text variant="body" color="inkSecondary">{t('mobile.driver.apply_intro')}</Text>
          <TextField label={t('mobile.driver.full_name')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
          <PhoneField label={t('mobile.driver.phone')} value={phone} onChangeText={setPhone} />
          <VehiclePicker value={vehicle} onChange={setVehicle} />
          {error && <Text variant="meta" color="danger">{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button large label={t('mobile.driver.apply_submit')} loading={busy} onPress={() => void submit()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

type Picked = Partial<Record<DriverPhotoKey, string>>
const PHOTO_SLOTS: DriverPhotoKey[] = ['front', 'back', 'left', 'right']

async function pickPhoto(fromCamera: boolean): Promise<string | null> {
  const permission = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) return 'denied'
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, allowsEditing: false }
  const result = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
  return result.canceled ? null : result.assets[0]?.uri ?? null
}

/** Uploads one photo to the private driver-documents bucket (same path scheme as the web) and returns its path. */
async function uploadDoc(driverId: string, key: DriverPhotoKey, uri: string): Promise<string> {
  const body = await (await fetch(uri)).arrayBuffer()
  const path = `${driverId}/${key}_${Date.now()}.jpg`
  const { error } = await supabase.storage.from(DRIVER_DOCUMENTS_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: true })
  if (error) throw error
  return path
}

/** Driver file (same fields as the web): vehicle, plate, licence number, licence photo, 4 vehicle photos. */
export function DriverDocuments({ driver }: { driver: DeliveryDriver }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [brand, setBrand] = useState(driver.vehicle_brand ?? '')
  const [plate, setPlate] = useState(driver.vehicle_plate ?? '')
  const [license, setLicense] = useState(driver.license_number ?? '')
  const [picked, setPicked] = useState<Picked>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Photos already sent: private bucket, shown through short-lived signed URLs.
  const keys = ['license', ...PHOTO_SLOTS] as DriverPhotoKey[]
  const stored = keys.map(k => driver[DRIVER_PHOTO_COLUMN[k]])
  const signed = useQuery({
    queryKey: ['driverDocuments', driver.id, ...stored],
    queryFn: () => signDriverDocuments(supabase, stored),
    enabled: stored.some(Boolean),
    staleTime: 30 * 60_000,
  })
  const preview = (key: DriverPhotoKey) => picked[key] ?? signed.data?.[keys.indexOf(key)] ?? null
  const hasPhoto = (key: DriverPhotoKey) => !!picked[key] || !!driver[DRIVER_PHOTO_COLUMN[key]]

  const choose = (key: DriverPhotoKey) => {
    const run = async (camera: boolean) => {
      const uri = await pickPhoto(camera)
      if (uri === 'denied') {
        Alert.alert(t('mobile.driver.docs_title'), t('mobile.driver.photo_permission'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('mobile.driver.open_settings'), onPress: () => void Linking.openSettings() },
        ])
      } else if (uri) {
        setPicked(prev => ({ ...prev, [key]: uri }))
      }
    }
    const options = [t('mobile.driver.take_photo'), t('mobile.driver.choose_photo'), t('common.cancel')]
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 2 }, i => { if (i < 2) void run(i === 0) })
    } else {
      Alert.alert(t('mobile.driver.add_photo'), undefined, [
        { text: options[0], onPress: () => void run(true) },
        { text: options[1], onPress: () => void run(false) },
        { text: options[2], style: 'cancel' },
      ])
    }
  }

  const submit = async () => {
    setError(null)
    if (!brand.trim() || !plate.trim() || !license.trim()) { setError(t('mobile.driver.docs_missing_fields')); return }
    if (keys.some(k => !hasPhoto(k))) { setError(t('mobile.driver.docs_missing_photos')); return }
    setBusy(true)
    try {
      const urls: Partial<Record<(typeof DRIVER_PHOTO_COLUMN)[DriverPhotoKey], string>> = {}
      for (const [key, uri] of Object.entries(picked) as [DriverPhotoKey, string][]) {
        urls[DRIVER_PHOTO_COLUMN[key]] = await uploadDoc(driver.id, key, uri)
      }
      await submitDriverDocuments(supabase, driver.id, {
        vehicle_brand: brand.trim(),
        vehicle_plate: plate.trim(),
        license_number: license.trim(),
        ...urls,
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.driver(driver.profile_id ?? undefined) })
    } catch {
      setError(t('mobile.driver.docs_error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="display" accessibilityRole="header">{t('mobile.driver.docs_title')}</Text>
          <Text variant="body" color="inkSecondary">{t('mobile.driver.docs_intro')}</Text>
          <TextField label={t('mobile.driver.vehicle_brand')} value={brand} onChangeText={setBrand} />
          <TextField label={t('mobile.driver.vehicle_plate')} value={plate} onChangeText={setPlate} autoCapitalize="characters" />
          <TextField label={t('mobile.driver.license_number')} value={license} onChangeText={setLicense} autoCapitalize="characters" />

          <View style={styles.block}>
            <Text variant="meta" color="inkSecondary">{t('mobile.driver.license_photo')}</Text>
            <PhotoSlot uri={preview('license')} label={t('mobile.driver.license_photo')} wide onPress={() => choose('license')} />
          </View>
          <View style={styles.block}>
            <Text variant="meta" color="inkSecondary">{t('mobile.driver.vehicle_photos')}</Text>
            <View style={styles.grid}>
              {PHOTO_SLOTS.map(k => (
                <PhotoSlot key={k} uri={preview(k)} label={t(`mobile.driver.photo_${k}`)} onPress={() => choose(k)} />
              ))}
            </View>
          </View>
          {error && <Text variant="meta" color="danger">{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <Button large label={t('mobile.driver.docs_submit')} loading={busy} onPress={() => void submit()} />
          <Button variant="quiet" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function PhotoSlot({ uri, label, wide, onPress }: { uri: string | null; label: string; wide?: boolean; onPress: () => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.slot, wide && styles.slotWide]}>
      {uri ? (
        <Image source={{ uri }} style={styles.slotImage} contentFit="cover" />
      ) : (
        <View style={styles.slotEmpty}>
          <Icon icon={Camera} size="md" color="inkSecondary" />
          <Text variant="caption" color="inkSecondary">{wide ? t('mobile.driver.add_photo') : label}</Text>
        </View>
      )}
      {uri && !wide ? <View style={styles.slotLabel}><Text variant="caption" color="onPhoto">{label}</Text></View> : null}
    </Pressable>
  )
}

/** Documents sent, waiting for the admin to activate the account. */
export function DriverPending({ driver, status, onRefresh, refreshing }: { driver: DeliveryDriver; status?: PartnerStatus | null; onRefresh: () => void; refreshing: boolean }) {
  const styles = useStyles()
  const { t } = useTranslation()
  // Identity / deposit still to do: the checklist, with the vehicle file as sent.
  if (status && !status.ready) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="display" accessibilityRole="header">{t('mobile.trust.title')}</Text>
          <Text variant="body" color="inkSecondary">{t('mobile.trust.intro_driver')}</Text>
          <ActivationChecklist role="driver" status={status} vehicleSent vehicleValidated={driver.is_active} />
        </ScrollView>
        <View style={styles.footer}>
          <Button variant="secondary" label={t('mobile.driver.refresh')} loading={refreshing} onPress={onRefresh} />
          <Button variant="quiet" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
        </View>
      </SafeAreaView>
    )
  }
  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.screen, styles.center]}>
      <View style={styles.badge}><Icon icon={Clock} size="lg" color="accent" /></View>
      <Text variant="title" align="center">{t('mobile.driver.pending_title')}</Text>
      <Text variant="body" color="inkMuted" align="center">{t('mobile.driver.pending_body', { name: driver.full_name.split(' ')[0] ?? '' })}</Text>
      <Button large block={false} variant="secondary" label={t('mobile.driver.refresh')} loading={refreshing} onPress={onRefresh} />
      <Button variant="quiet" block={false} label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: space[4], paddingHorizontal: space[8] },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[6], gap: space[5] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3], gap: space[1] },
  block: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space[4], borderRadius: radii.pill, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  slot: { width: '47%', aspectRatio: 4 / 3, borderRadius: radii.md, overflow: 'hidden', backgroundColor: colors.surface },
  slotWide: { width: '100%', aspectRatio: 16 / 9 },
  slotImage: { width: '100%', height: '100%' },
  slotEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[1], borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, borderRadius: radii.md },
  slotLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 4, alignItems: 'center', backgroundColor: colors.scrim },
  badge: { width: 64, height: 64, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
