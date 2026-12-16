import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { POSITIVE_DRIVER_TAGS, type DeliveryDriver, type DriverReviewTag, type VehicleType } from '@diatable/core'
import { formatMoroccanPhone } from '@/auth/phone'
import { signOut } from '@/auth/signIn'
import { VehiclePicker } from '@/features/driver/Onboarding'
import { useDriver, useDriverActions } from '@/features/driver/useDriver'
import { useQuery } from '@tanstack/react-query'
import { driverRatingQuery, useDriverCash } from '@/features/driver/useDriverCash'
import { useAvatar } from '@/features/profile/useAvatar'
import { usePartnerStatus } from '@/features/trust/useTrust'
import { fonts, layout, makeStyles, radii, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Reveal } from '@/ui/Reveal'
import { Button } from '@/ui/Button'
import { Camera, HandCoins, ShieldCheck, UserRoundPen, type LucideIcon } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/**
 * Driver profile: a warm dark header (photo, name, motorbike and plate, the
 * rating, runs and money of the last 30 days, the compliments received most),
 * the file and deposit tiles (independent drivers), the details, settings,
 * sign out. "Edit" opens the form.
 */
export default function DriverProfileScreen() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t, i18n } = useTranslation()
  const driver = useDriver()
  const avatar = useAvatar()
  const [editing, setEditing] = useState(false)
  const d = driver.data
  const month = useDriverCash(d?.id, 'month')
  const external = !!d && d.type !== 'restaurant'
  const trust = usePartnerStatus('driver', external)
  const summary = useQuery({ ...driverRatingQuery(d?.id), enabled: !!d })
  if (!d) return null

  if (editing) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <EditDriver driver={d} onDone={() => setEditing(false)} />
      </SafeAreaView>
    )
  }

  const letters = d.full_name.trim().split(/\s+/).slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('')
  const s = summary.data
  const tags = s ? (Object.entries(s.tags) as [DriverReviewTag, number][]).filter(([tag]) => POSITIVE_DRIVER_TAGS.includes(tag)).sort((a, b) => b[1] - a[1]).slice(0, 3) : []
  const vehicle = [d.vehicle_type ? t(`mobile.driver.vehicle_${d.vehicle_type}`) : null, d.vehicle_brand, d.vehicle_plate].filter(Boolean).join(' · ')

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      {/* Light status bar text over the dark band. */}
      <ScreenStatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + space[5] }]}>
        <View style={styles.overscroll} />
        <View style={styles.identity}>
          <Pressable onPress={avatar.change} disabled={avatar.busy} accessibilityRole="button" accessibilityLabel={t('mobile.avatar.change_a11y')} style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {avatar.url ? <Image source={{ uri: avatar.url }} style={styles.avatarImage} contentFit="cover" /> : <Text style={styles.avatarText}>{letters}</Text>}
            </View>
            <View style={styles.avatarBadge}><Icon icon={Camera} size={14} color="ink" /></View>
          </Pressable>
          <View style={styles.flex}>
            <Text variant="title" style={styles.white} numberOfLines={1} accessibilityRole="header">{d.full_name}</Text>
            {vehicle ? <Text variant="meta" style={styles.soft} numberOfLines={1}>{vehicle}</Text> : null}
          </View>
          <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={t('mobile.driver.edit_profile')} hitSlop={6} style={styles.edit}>
            <Icon icon={UserRoundPen} size="sm" color="onPhoto" />
          </Pressable>
        </View>

        <View style={styles.figures}>
          <Figure value={s?.average != null ? `${s.average.toFixed(1).replace('.', i18n.language === 'fr' ? ',' : '.')} ★` : '—'} label={s?.count ? t('mobile.driver.ratings_count', { count: s.count }) : t('mobile.driver.rating_none_short')} />
          <Figure value={String(month.summary.runs)} label={t('mobile.driver.runs_30d', { count: month.summary.runs })} />
          <Figure value={String(Math.round(month.summary.earned))} label={t('mobile.driver.earned_30d')} />
        </View>

        {tags.length > 0 && (
          <View style={styles.tags}>
            {tags.map(([tag, n]) => (
              <View key={tag} style={styles.tag}><Text variant="caption" style={styles.white}>{t(`mobile.driver_review.tag_${tag}`)} · {n}</Text></View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.body}>
        {external && (
          <View style={styles.tiles}>
            <Tile index={0} icon={ShieldCheck} title={t('mobile.trust.title')} sub={trust.data?.ready ? t('mobile.trust.file_complete') : t('mobile.trust.row_file')} highlight={!!trust.data && !trust.data.ready} onPress={() => router.push('/activation?role=driver')} />
            <Tile index={1} icon={HandCoins} title={t('mobile.trust.my_deposit')} sub={trust.data ? `${Math.round(trust.data.deposit_balance)} MAD` : t('mobile.trust.row_deposit')} onPress={() => router.push('/ma-caution?role=driver')} />
          </View>
        )}

        <ListSection>
          <ListRow title={t('mobile.driver.phone')} value={d.phone ? formatPhone(d.phone) : '—'} />
          <ListDivider />
          <ListRow title={t('mobile.driver.email')} value={d.email ?? '—'} />
          <ListDivider />
          <ListRow title={t('mobile.driver.documents')} value={t('mobile.driver.documents_ok')} />
        </ListSection>

        <ListSection>
          <ListRow title={t('mobile.notifications.title')} onPress={() => router.push('/notifications')} />
          <ListDivider />
          <ListRow title={t('mobile.profile.settings')} onPress={() => router.push('/parametres')} />
          <ListDivider />
          <ListRow title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>

        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
      </View>
    </ScrollView>
  )
}

function Figure({ value, label }: { value: string; label: string }) {
  const styles = useStyles()
  return (
    <View style={styles.figure}>
      <Text variant="title" style={styles.white} tabular>{value}</Text>
      <Text variant="caption" style={styles.soft} numberOfLines={1}>{label}</Text>
    </View>
  )
}

function Tile({ icon, title, sub, onPress, highlight, index }: { icon: LucideIcon; title: string; sub: string; onPress: () => void; highlight?: boolean; index: number }) {
  const styles = useStyles()
  return (
    <Reveal index={index} style={styles.tile}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${sub}`} style={({ pressed }) => [styles.tileInner, pressed && styles.tilePressed]}>
        <Icon icon={icon} size="md" color="ink" />
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
          <Text variant="caption" color={highlight ? 'accent' : 'inkMuted'} numberOfLines={1}>{sub}</Text>
        </View>
      </Pressable>
    </Reveal>
  )
}

function formatPhone(phone: string) {
  return phone.startsWith('+212') ? formatMoroccanPhone(phone) : phone
}

function EditDriver({ driver, onDone }: { driver: DeliveryDriver; onDone: () => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const { saveProfile } = useDriverActions(driver)
  const [name, setName] = useState(driver.full_name)
  const [phone, setPhone] = useState(driver.phone ?? '')
  const [email, setEmail] = useState(driver.email ?? '')
  const [vehicle, setVehicle] = useState<VehicleType>(driver.vehicle_type ?? 'moto')
  const [error, setError] = useState<string | null>(null)

  const save = () => {
    setError(null)
    if (!name.trim()) { setError(t('mobile.driver.name_required')); return }
    saveProfile.mutate(
      { full_name: name, phone, email, vehicle_type: vehicle },
      { onSuccess: onDone, onError: () => setError(t('mobile.driver.save_error')) },
    )
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text variant="display" accessibilityRole="header">{t('mobile.driver.edit_profile')}</Text>
        <TextField label={t('mobile.driver.full_name')} value={name} onChangeText={setName} autoComplete="name" />
        <TextField label={t('mobile.driver.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        <TextField label={t('mobile.driver.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <VehiclePicker value={vehicle} onChange={setVehicle} />
        {error && <Text variant="meta" color="danger">{error}</Text>}
      </ScrollView>
      <View style={styles.footer}>
        <Button large label={t('mobile.driver.save')} loading={saveProfile.isPending} onPress={save} />
        <Button variant="quiet" label={t('common.cancel')} onPress={onDone} />
      </View>
    </KeyboardAvoidingView>
  )
}

// Flat black band: the driver space is dark, like the Uber Driver app.
const HEADER = '#000000'

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: space[10] },
  white: { color: '#ffffff' },
  soft: { color: '#9d9da4' },
  header: { backgroundColor: HEADER, paddingHorizontal: layout.gutter, paddingBottom: space[5], gap: space[4], borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet },
  overscroll: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000, backgroundColor: HEADER },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  avatarWrap: { width: 64, height: 64 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#26262a', borderWidth: 0, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 28, color: '#ffffff' },
  avatarBadge: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff', borderWidth: 2, borderColor: HEADER, alignItems: 'center', justifyContent: 'center' },
  edit: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  figures: { flexDirection: 'row', gap: space[2] },
  figure: { flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  tag: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: radii.pill, paddingHorizontal: space[3], paddingVertical: 6 },
  body: { paddingHorizontal: layout.gutter, paddingTop: space[6], gap: space[5] },
  tiles: { flexDirection: 'row', gap: space[2] },
  tile: { flex: 1 },
  tileInner: { minHeight: 96, borderRadius: radii.lg + 2, backgroundColor: colors.surface, padding: space[3], justifyContent: 'space-between' },
  tilePressed: { backgroundColor: colors.surfacePressed },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3], gap: space[1] },
}))
