import { Alert, Linking, RefreshControl, ScrollView, Switch, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { MAX_ACTIVE_RUNS, type DriverOffer } from '@diatable/core'
import { OfferCard, RunCard } from '@/features/driver/RunCards'
import { useDriver, useDriverActions, useDriverGps, useDriverWork } from '@/features/driver/useDriver'
import { useDriverCash } from '@/features/driver/useDriverCash'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bike, MapPin } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { useKeepAwake } from 'expo-keep-awake'
import { withReason } from '@/lib/errorText'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { TrustBanner } from '@/features/trust/TrustViews'
import { usePartnerStatus } from '@/features/trust/useTrust'

/**
 * Runs (driver home): one banner with availability, location sharing and
 * today's earnings, then the runs proposed (time left, route, earnings) and
 * the runs in progress (cash to collect, pick up then deliver, hand-over
 * with the code). Large touch targets: used on the road.
 */
export default function DriverRunsScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const driver = useDriver()
  const trust = usePartnerStatus('driver')
  const d = driver.data
  const { runs, offers } = useDriverWork(d)
  const actions = useDriverActions(d)
  // A run in progress keeps the position shared with the app closed.
  const inRun = (runs.data?.active.length ?? 0) > 0
  const gps = useDriverGps(d?.is_active ? d.id : undefined, inRun)
  const cash = useDriverCash(d?.is_active ? d.id : undefined, 'today')
  const pull = usePullRefresh(() => Promise.all([runs.refetch(), offers.refetch(), driver.refetch(), cash.refetch()]))

  if (!d) return null
  const firstName = d.full_name.split(' ')[0] ?? ''
  const today = new Date().toLocaleDateString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const active = runs.data?.active ?? []
  const pendingOffers = offers.data ?? []
  const gpsKey = gps === 'idle' ? 'requesting' : gps

  const onAccept = (offer: DriverOffer) => actions.accept.mutate(offer, {
    onSuccess: result => { if (result === 'already_taken') Alert.alert(t('mobile.driver.offers_title'), t('mobile.driver.offer_taken')) },
    onError: e => Alert.alert(
      t('mobile.driver.offers_title'),
      /driver_full/.test(String((e as { message?: string })?.message ?? '')) ? t('mobile.driver.full', { max: MAX_ACTIVE_RUNS }) : withReason(t('mobile.driver.offer_error'), e),
    ),
  })
  const onDecline = (offer: DriverOffer) => actions.decline.mutate(offer, {
    onError: e => Alert.alert(t('mobile.driver.offers_title'), withReason(t('mobile.driver.offer_error'), e)),
  })


  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {inRun && <StayAwake />}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <View>
          <Text variant="display" accessibilityRole="header">{t('mobile.driver.hello', { name: firstName })}</Text>
          <Text variant="meta" color="inkMuted" style={styles.capitalize}>{today}</Text>
        </View>
        {d.type !== 'restaurant' && <TrustBanner role="driver" status={trust.data} />}

        {/* Availability, location and today's earnings */}
        <View style={[styles.hero, { backgroundColor: d.is_available ? colors.success : colors.surface }]}>
          <View style={styles.heroTop}>
            <View style={styles.flex}>
              <Text variant="name" color={d.is_available ? 'onAccent' : 'ink'}>{d.is_available ? t('mobile.driver.available') : t('mobile.driver.busy')}</Text>
              <View style={styles.gpsRow}>
                <Icon icon={MapPin} size={14} color={d.is_available ? 'onAccent' : gps === 'denied' ? 'danger' : 'inkMuted'} />
                <Text variant="meta" color={d.is_available ? 'onAccent' : 'inkMuted'}>{t(`mobile.driver.gps_${gpsKey}`)}</Text>
              </View>
            </View>
            <Switch
              value={d.is_available}
              onValueChange={v => actions.availability.mutate(v)}
              disabled={actions.availability.isPending}
              trackColor={{ true: colors.onAccent, false: colors.line }}
              thumbColor={d.is_available ? colors.success : undefined}
              accessibilityLabel={t('mobile.driver.available')}
            />
          </View>
          <View style={styles.kpis}>
            <View style={[styles.kpi, { backgroundColor: d.is_available ? 'rgba(255,255,255,0.16)' : colors.background }]}>
              <Text variant="caption" color={d.is_available ? 'onAccent' : 'inkMuted'}>{t('mobile.driver.kpi_earned')}</Text>
              <Text variant="title" color={d.is_available ? 'onAccent' : 'ink'} tabular>{`${cash.summary.earned.toFixed(0)} MAD`}</Text>
            </View>
            <View style={[styles.kpi, { backgroundColor: d.is_available ? 'rgba(255,255,255,0.16)' : colors.background }]}>
              <Text variant="caption" color={d.is_available ? 'onAccent' : 'inkMuted'}>{t('mobile.driver.kpi_runs')}</Text>
              <Text variant="title" color={d.is_available ? 'onAccent' : 'ink'} tabular>{cash.summary.runs}</Text>
            </View>
          </View>
          {!d.is_available && <Text variant="meta" color="inkMuted">{t('mobile.driver.busy_body')}</Text>}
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
          <Text variant="title" accessibilityRole="header">{t('mobile.driver.runs_title')} <Text variant="title" color={active.length >= MAX_ACTIVE_RUNS ? 'danger' : 'inkMuted'}>{active.length}/{MAX_ACTIVE_RUNS}</Text></Text>
          {active.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.badge}><Icon icon={Bike} size="lg" color="inkSecondary" /></View>
              <Text variant="bodyStrong" align="center">{t('mobile.driver.runs_empty')}</Text>
              <Text variant="meta" color="inkMuted" align="center">{t('mobile.driver.runs_empty_body')}</Text>
            </View>
          ) : (
            active.map((run, i) => (
              <RunCard key={run.id} run={run} first={i === 0} before={i > 0 ? active[0].id : null} hasOthers={active.length > 1} />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

/** Keeps the screen on while mounted (only during a run). */
function StayAwake() {
  useKeepAwake()
  return null
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4] },
  capitalize: { textTransform: 'capitalize' },
  flex: { flex: 1, gap: 2 },
  hero: { borderRadius: radii.lg, padding: space[4], gap: space[3] },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  gpsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kpis: { flexDirection: 'row', gap: space[2] },
  kpi: { flex: 1, borderRadius: radii.md, paddingHorizontal: space[3], paddingVertical: space[2] },
  section: { gap: space[3], marginTop: space[2] },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  empty: { alignItems: 'center', gap: space[2], paddingVertical: space[6] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
