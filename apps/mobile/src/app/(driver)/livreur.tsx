import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { fetchDriverRatingSummary, POSITIVE_DRIVER_TAGS, type DeliveryDriver, type DriverReviewTag, type VehicleType } from '@diatable/core'
import { supabase } from '@/lib/supabase'
import { formatMoroccanPhone } from '@/auth/phone'
import { signOut } from '@/auth/signIn'
import { VehiclePicker } from '@/features/driver/Onboarding'
import { useDriver, useDriverActions } from '@/features/driver/useDriver'
import { layout, makeStyles, space } from '@/theme'
import { Button } from '@/ui/Button'
import { BadgeCheck, Bell, Bike, HandCoins, Mail, Phone, Settings, ShieldCheck, Star } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'

/** Driver profile: details, vehicle, validated file, edit, app settings, sign out. */
export default function DriverProfileScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const driver = useDriver()
  const [editing, setEditing] = useState(false)
  const d = driver.data
  if (!d) return null

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {editing ? (
        <EditDriver driver={d} onDone={() => setEditing(false)} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="display" accessibilityRole="header">{t('mobile.driver.profile_title')}</Text>
          <Text variant="title">{d.full_name}</Text>
          <RatingCard driverId={d.id} />
          <ListSection>
            <ListRow icon={Phone} title={t('mobile.driver.phone')} subtitle={d.phone ? formatPhone(d.phone) : '—'} />
            <ListDivider afterIcon />
            <ListRow icon={Mail} title={t('mobile.driver.email')} subtitle={d.email ?? '—'} />
            <ListDivider afterIcon />
            <ListRow icon={Bike} title={t('mobile.driver.vehicle')} subtitle={[d.vehicle_type ? t(`mobile.driver.vehicle_${d.vehicle_type}`) : null, d.vehicle_brand, d.vehicle_plate].filter(Boolean).join(' · ')} />
            <ListDivider afterIcon />
            <ListRow icon={BadgeCheck} title={t('mobile.driver.documents')} subtitle={t('mobile.driver.documents_ok')} />
          </ListSection>
          <Button large variant="secondary" label={t('mobile.driver.edit_profile')} onPress={() => setEditing(true)} />
          {d.type !== 'restaurant' && <ListSection>
            <ListRow icon={ShieldCheck} title={t('mobile.trust.title')} subtitle={t('mobile.trust.row_file')} onPress={() => router.push('/activation?role=driver')} />
            <ListDivider afterIcon />
            <ListRow icon={HandCoins} title={t('mobile.trust.my_deposit')} subtitle={t('mobile.trust.row_deposit')} onPress={() => router.push('/ma-caution?role=driver')} />
          </ListSection>}
          <ListSection>
            <ListRow icon={Bell} title={t('mobile.notifications.title')} onPress={() => router.push('/notifications')} />
            <ListDivider afterIcon />
            <ListRow icon={Settings} title={t('mobile.profile.settings')} onPress={() => router.push('/parametres')} />
          </ListSection>
          <Button large variant="quiet" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
        </ScrollView>
      )}
    </SafeAreaView>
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

/** The driver's average rating and the tags customers gave most. */
function RatingCard({ driverId }: { driverId: string }) {
  const { t, i18n } = useTranslation()
  const summary = useQuery({ queryKey: ['driver-rating', driverId], queryFn: () => fetchDriverRatingSummary(supabase, driverId) })
  const s = summary.data
  if (!s) return null
  const top = (Object.entries(s.tags) as [DriverReviewTag, number][]).sort((a, b) => b[1] - a[1]).slice(0, 3)
  return (
    <ListSection>
      <ListRow
        icon={Star}
        title={s.average != null ? t('mobile.driver.rating_value', { rating: s.average.toFixed(1).replace('.', i18n.language === 'fr' ? ',' : '.'), count: s.count }) : t('mobile.driver.rating_none')}
        subtitle={top.length ? top.map(([tag, n]) => `${POSITIVE_DRIVER_TAGS.includes(tag) ? '' : '⚠ '}${t(`mobile.driver_review.tag_${tag}`)} (${n})`).join(' · ') : undefined}
      />
    </ListSection>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4] },
  footer: { paddingHorizontal: layout.gutter, paddingVertical: space[3], gap: space[1] },
}))
