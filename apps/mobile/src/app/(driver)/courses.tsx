import { Alert, Linking, RefreshControl, ScrollView, Switch, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { DriverOffer } from '@diatable/core'
import { OfferCard, RunCard } from '@/features/driver/RunCards'
import { useDriver, useDriverActions, useDriverGps, useDriverWork } from '@/features/driver/useDriver'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bike, MapPin, Power } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * Runs (driver home): availability switch, location sharing status, runs
 * proposed (accept / decline), then the runs in progress with directions,
 * calls and "Delivered". Large touch targets: used on the road.
 */
export default function DriverRunsScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const driver = useDriver()
  const d = driver.data
  const { runs, offers } = useDriverWork(d)
  const actions = useDriverActions(d)
  // A run in progress keeps the position shared with the app closed.
  const inRun = (runs.data?.active.length ?? 0) > 0
  const gps = useDriverGps(d?.is_active ? d.id : undefined, inRun)

  if (!d) return null
  const firstName = d.full_name.split(' ')[0] ?? ''
  const today = new Date().toLocaleDateString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const active = runs.data?.active ?? []
  const pendingOffers = offers.data ?? []
  const gpsKey = gps === 'idle' ? 'requesting' : gps
  const gpsOn = gps === 'active' || gps === 'background'

  const onAccept = (offer: DriverOffer) => actions.accept.mutate(offer, {
    onSuccess: result => { if (result === 'already_taken') Alert.alert(t('mobile.driver.offers_title'), t('mobile.driver.offer_taken')) },
    onError: () => Alert.alert(t('mobile.driver.offers_title'), t('mobile.driver.offer_error')),
  })
  const onDecline = (offer: DriverOffer) => actions.decline.mutate(offer, {
    onError: () => Alert.alert(t('mobile.driver.offers_title'), t('mobile.driver.offer_error')),
  })
  const onDelivered = (orderId: string) => actions.delivered.mutate(orderId, {
    onError: () => Alert.alert(t('mobile.driver.runs_title'), t('mobile.driver.delivered_error')),
  })

  const refreshing = runs.isRefetching || offers.isRefetching || driver.isRefetching
  const refresh = () => { void runs.refetch(); void offers.refetch(); void driver.refetch() }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <View>
          <Text variant="display" accessibilityRole="header">{t('mobile.driver.hello', { name: firstName })}</Text>
          <Text variant="meta" color="inkMuted" style={styles.capitalize}>{today}</Text>
        </View>

        {/* Availability */}
        <View style={styles.status}>
          <View style={[styles.statusIcon, { backgroundColor: d.is_available ? colors.success : colors.surface }]}>
            <Icon icon={Power} size="md" color={d.is_available ? 'onAccent' : 'inkSecondary'} />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{d.is_available ? t('mobile.driver.available') : t('mobile.driver.busy')}</Text>
            <Text variant="meta" color="inkMuted">{d.is_available ? t('mobile.driver.available_body') : t('mobile.driver.busy_body')}</Text>
          </View>
          <Switch
            value={d.is_available}
            onValueChange={v => actions.availability.mutate(v)}
            disabled={actions.availability.isPending}
            trackColor={{ true: colors.success, false: colors.line }}
            accessibilityLabel={t('mobile.driver.available')}
          />
        </View>

        {/* Location sharing */}
        <View style={styles.status}>
          <View style={[styles.statusIcon, { backgroundColor: gpsOn ? colors.success : colors.surface }]}>
            <Icon icon={MapPin} size="md" color={gpsOn ? 'onAccent' : gps === 'denied' ? 'danger' : 'inkSecondary'} />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{t(`mobile.driver.gps_${gpsKey}`)}</Text>
            <Text variant="meta" color="inkMuted">{t(`mobile.driver.gps_${gpsKey}_body`)}</Text>
          </View>
        </View>
        {(gps === 'denied' || gps === 'background_denied') && <Button variant="secondary" label={t('mobile.driver.open_settings')} onPress={() => void Linking.openSettings()} />}

        {/* Offers */}
        {pendingOffers.length > 0 && (
          <View style={styles.section}>
            <View style={styles.titleRow}>
              <View style={styles.dot} />
              <Text variant="title" accessibilityRole="header">{t('mobile.driver.offers_title')}</Text>
            </View>
            {pendingOffers.map(offer => (
              <OfferCard
                key={offer.id}
                offer={offer}
                busy={(actions.accept.isPending && actions.accept.variables?.id === offer.id) || (actions.decline.isPending && actions.decline.variables?.id === offer.id)}
                onAccept={() => onAccept(offer)}
                onDecline={() => onDecline(offer)}
              />
            ))}
          </View>
        )}

        {/* Runs in progress */}
        <View style={styles.section}>
          <Text variant="title" accessibilityRole="header">{t('mobile.driver.runs_title')}</Text>
          {active.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.badge}><Icon icon={Bike} size="lg" color="inkSecondary" /></View>
              <Text variant="bodyStrong" align="center">{t('mobile.driver.runs_empty')}</Text>
              <Text variant="meta" color="inkMuted" align="center">{t('mobile.driver.runs_empty_body')}</Text>
            </View>
          ) : (
            active.map(run => (
              <RunCard
                key={run.id}
                run={run}
                delivering={actions.delivered.isPending && actions.delivered.variables === run.id}
                onDelivered={() => onDelivered(run.id)}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4] },
  capitalize: { textTransform: 'capitalize' },
  flex: { flex: 1, gap: 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4] },
  statusIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space[3], marginTop: space[2] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  empty: { alignItems: 'center', gap: space[2], paddingVertical: space[6] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
