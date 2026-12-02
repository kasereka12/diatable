import { Alert, Linking, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { DriverOffer, DriverRun } from '@diatable/core'
import { makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { ChefHat, MapPin, Navigation, Phone } from '@/ui/icons'
import { Text } from '@/ui/Text'

/** Google Maps directions (opens the app if installed, the browser otherwise). */
export function openDirections(lat: number | null, lng: number | null, address: string | null) {
  const dest = lat != null && lng != null ? `${lat},${lng}` : address ? encodeURIComponent(address) : null
  if (!dest) return
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`)
}

function call(phone: string | null) {
  if (phone) void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`)
}

function formatMad(n: number) {
  return `${Number(n).toFixed(2).replace('.', ',')} MAD`
}

/** A run proposed to the driver: table, drop-off, distance, total, accept / decline (56 pt buttons). */
export function OfferCard({ offer, busy, onAccept, onDecline }: { offer: DriverOffer; busy: boolean; onAccept: () => void; onDecline: () => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const o = offer.order
  return (
    <View style={[styles.card, styles.offer]}>
      <View style={styles.head}>
        <Text variant="name" numberOfLines={1} style={styles.flex}>{o?.restaurant?.name?.trim() ?? '—'}</Text>
        {offer.distance_km != null && (
          <Text variant="label" color="accent">{t('mobile.driver.offer_distance', { km: String(offer.distance_km).replace('.', ',') })}</Text>
        )}
      </View>
      {o?.delivery_address ? (
        <View style={styles.line}>
          <Icon icon={MapPin} size="sm" color="inkMuted" />
          <Text variant="body" color="inkSecondary" style={styles.flex}>{o.delivery_address}</Text>
        </View>
      ) : null}
      {o ? <Text variant="bodyStrong" tabular>{formatMad(o.total)}</Text> : null}
      <View style={styles.row}>
        <View style={styles.flex}><Button large variant="secondary" label={t('mobile.driver.decline')} disabled={busy} onPress={onDecline} /></View>
        <View style={styles.flex}><Button large label={t('mobile.driver.accept')} loading={busy} onPress={onAccept} /></View>
      </View>
    </View>
  )
}

/** A run in progress: where to pick up, where to deliver, directions, calls, "Delivered". */
export function RunCard({ run, delivering, onDelivered }: { run: DriverRun; delivering: boolean; onDelivered: () => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const r = run.restaurant
  const ready = run.status === 'ready'

  const confirmDelivered = () => {
    Alert.alert(t('mobile.driver.delivered_confirm_title'), t('mobile.driver.delivered_confirm_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('mobile.driver.delivered_confirm_yes'), onPress: onDelivered },
    ])
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text variant="label" color="inkMuted">#{run.id.slice(0, 8).toUpperCase()}</Text>
        <View style={[styles.pill, ready && styles.pillReady]}>
          <Text variant="label" color={ready ? 'onAccent' : 'inkSecondary'}>{t(`mobile.driver.status_${run.status}`, { defaultValue: run.status })}</Text>
        </View>
      </View>

      <Stop
        icon={ChefHat}
        label={t('mobile.driver.pickup_at')}
        title={r?.name?.trim() ?? '—'}
        body={r?.location ?? null}
        actions={[
          { label: t('mobile.driver.route_table'), icon: Navigation, onPress: () => openDirections(r?.latitude ?? null, r?.longitude ?? null, r?.location ?? r?.name ?? null) },
          ...(r?.phone ? [{ label: t('mobile.driver.call_table'), icon: Phone, onPress: () => call(r.phone) }] : []),
        ]}
      />
      <View style={styles.divider} />
      <Stop
        icon={MapPin}
        label={t('mobile.driver.deliver_to')}
        title={run.customer_name?.trim() || t('mobile.driver.client')}
        body={run.delivery_address}
        note={run.delivery_notes}
        actions={[
          { label: t('mobile.driver.route_client'), icon: Navigation, onPress: () => openDirections(run.delivery_lat, run.delivery_lng, run.delivery_address) },
          ...(run.delivery_phone ? [{ label: t('mobile.driver.call_client'), icon: Phone, onPress: () => call(run.delivery_phone) }] : []),
        ]}
      />

      <View style={styles.head}>
        <Text variant="bodyStrong" tabular>{formatMad(run.total)}</Text>
      </View>
      <Button large label={t('mobile.driver.mark_delivered')} loading={delivering} onPress={confirmDelivered} />
    </View>
  )
}

function Stop({ icon, label, title, body, note, actions }: {
  icon: typeof MapPin
  label: string
  title: string
  body: string | null
  note?: string | null
  actions: { label: string; icon: typeof MapPin; onPress: () => void }[]
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  return (
    <View style={styles.stop}>
      <View style={styles.line}>
        <Icon icon={icon} size="sm" color="accent" />
        <Text variant="label" color="accent">{label}</Text>
      </View>
      <Text variant="bodyStrong">{title}</Text>
      {body ? <Text variant="body" color="inkSecondary">{body}</Text> : null}
      {note?.trim() ? <Text variant="meta" color="inkMuted">{t('mobile.driver.notes')} : {note.trim()}</Text> : null}
      <View style={styles.actions}>
        {actions.map(a => (
          <Pressable key={a.label} onPress={a.onPress} accessibilityRole="button" style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}>
            <Icon icon={a.icon} size="sm" color="ink" />
            <Text variant="meta">{a.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

/** A delivered run in the history. */
export function HistoryRow({ run }: { run: DriverRun }) {
  const styles = useStyles()
  const { i18n } = useTranslation()
  const date = new Date(run.created_at).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return (
    <View style={styles.history}>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>{run.restaurant?.name?.trim() ?? '—'}</Text>
        <Text variant="meta" color="inkMuted" numberOfLines={1}>{[run.customer_name, date].filter(Boolean).join(' · ')}</Text>
      </View>
      <Text variant="bodyStrong" color="accent" tabular>{formatMad(run.total)}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  card: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[3], backgroundColor: colors.background },
  offer: { borderColor: colors.accent, borderWidth: 1.5 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  row: { flexDirection: 'row', gap: space[3] },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  pill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surface },
  pillReady: { backgroundColor: colors.accent },
  stop: { gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space[3], borderRadius: radii.pill, backgroundColor: colors.surface },
  chipPressed: { backgroundColor: colors.surfacePressed },
  divider: { height: 1, backgroundColor: colors.line },
  history: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
}))
