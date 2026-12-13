import { useEffect, useState } from 'react'
import { Alert, Linking, Pressable, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { markPickedUp, reportHandoverProblem, type DriverOffer, type DriverRun, type HandoverProblem, driverEarning } from '@diatable/core'
import { withReason } from '@/lib/errorText'
import { tapFeedback } from '@/lib/haptics'
import { supabase } from '@/lib/supabase'
import { BottomSheet } from '@/ui/BottomSheet'
import { showToast } from '@/ui/Toast'
import { makeStyles, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Check, Navigation, Phone } from '@/ui/icons'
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

/** Seconds left before an offer lapses, ticking every second (null without expiry). */
function useSecondsLeft(expiresAt: string | null): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!expiresAt) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [expiresAt])
  if (!expiresAt) return null
  return Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 1000))
}

/** Two points joined by a rail: the table, then the customer. */
function Route({ from, fromMeta, to, toMeta }: { from: string; fromMeta: string | null; to: string; toMeta: string | null }) {
  const styles = useStyles()
  return (
    <View style={styles.route}>
      <View style={styles.rail}>
        <View style={styles.railDot} />
        <View style={styles.railLine} />
        <View style={[styles.railDot, styles.railDotEnd]} />
      </View>
      <View style={styles.stops}>
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>{from}</Text>
          {fromMeta ? <Text variant="meta" color="inkMuted" numberOfLines={1}>{fromMeta}</Text> : null}
        </View>
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>{to}</Text>
          {toMeta ? <Text variant="meta" color="inkMuted" numberOfLines={2}>{toMeta}</Text> : null}
        </View>
      </View>
    </View>
  )
}

/**
 * A run proposed to the driver: time left to answer, the route in two
 * points, what the driver earns and collects, accept / refuse (56 pt).
 */
export function OfferCard({ offer, busy, onAccept, onDecline }: { offer: DriverOffer; busy: boolean; onAccept: () => void; onDecline: () => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const o = offer.order
  const left = useSecondsLeft(offer.expires_at)
  const total = offer.expires_at ? Math.max(1, (new Date(offer.expires_at).getTime() - new Date(offer.created_at).getTime()) / 1000) : null
  const cash = o?.payment_method === 'cash_on_delivery'

  return (
    <View style={[styles.card, styles.offer]}>
      <View style={styles.head}>
        <Text variant="name">{t('mobile.driver.offer_new')}</Text>
        {left != null && (
          <Text variant="label" color={left < 60 ? 'danger' : 'inkSecondary'} tabular>
            {t('mobile.driver.offer_expires', { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` })}
          </Text>
        )}
      </View>
      {left != null && total != null && (
        <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.min(100, (left / total) * 100)}%` }]} /></View>
      )}
      <Route
        from={o?.restaurant?.name?.trim() ?? '—'}
        fromMeta={[o?.restaurant?.location, offer.distance_km != null ? t('mobile.driver.offer_from_you', { km: String(offer.distance_km).replace('.', ',') }) : null].filter(Boolean).join(' · ') || null}
        to={o?.customer_name?.trim() || t('mobile.driver.client')}
        toMeta={o?.delivery_address ?? null}
      />
      {o ? (
        <View style={styles.earn}>
          <Text variant="body">{t('mobile.driver.offer_earn')} <Text variant="bodyStrong" color="success" tabular>{formatMad(driverEarning(o))}</Text></Text>
          <Text variant="body">{cash ? t('mobile.driver.offer_collect') : t('mobile.driver.offer_paid')} {cash ? <Text variant="bodyStrong" tabular>{formatMad(o.total)}</Text> : null}</Text>
        </View>
      ) : null}
      <View style={styles.row}>
        <View style={styles.flex}><Button large variant="secondary" label={t('mobile.driver.decline')} disabled={busy} onPress={onDecline} /></View>
        <View style={{ flex: 2 }}><Button large label={t('mobile.driver.accept_run')} loading={busy} onPress={onAccept} /></View>
      </View>
    </View>
  )
}

// Picked-up runs (there is no "picked up" status in the database): kept on the
// device so a restart does not hide the hand-over button again.
const PICKED_KEY = 'diatable.driver.picked'
const pickedUp = new Set<string>()
let pickedLoaded: Promise<void> | null = null
function loadPicked() {
  pickedLoaded ??= AsyncStorage.getItem(PICKED_KEY)
    .then(v => { for (const id of (v ? (JSON.parse(v) as string[]) : [])) pickedUp.add(id) })
    .catch(() => {})
  return pickedLoaded
}
function forgetPicked(id: string) {
  pickedUp.delete(id)
  void AsyncStorage.setItem(PICKED_KEY, JSON.stringify([...pickedUp].slice(-50))).catch(() => {})
}

function savePicked(id: string) {
  pickedUp.add(id)
  // Keep the last 50 only: runs end, the list must not grow forever.
  void AsyncStorage.setItem(PICKED_KEY, JSON.stringify([...pickedUp].slice(-50))).catch(() => {})
}

/**
 * A run in progress: cash to collect in large, two steps (pick up at the
 * table, deliver to the customer) ticked as they go, the customer's note,
 * directions and calls, then the hand-over with the customer's code.
 */
export function RunCard({ run, first = true, before = null, hasOthers = false }: { run: DriverRun; first?: boolean; before?: string | null; hasOthers?: boolean }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [problemOpen, setProblemOpen] = useState(false)
  const report = useMutation({
    mutationFn: (reason: HandoverProblem) => reportHandoverProblem(supabase, run.id, reason),
    onSuccess: () => {
      setProblemOpen(false)
      showToast({ text: t('mobile.driver.problem_done') })
      void queryClient.invalidateQueries({ queryKey: ['driver'] })
    },
    onError: e => { setProblemOpen(false); Alert.alert(t('mobile.driver.problem_title'), withReason(t('mobile.driver.problem_error'), e)) },
  })
  const r = run.restaurant
  const ready = run.status === 'ready'
  const [pickedLocal, setPicked] = useState(() => pickedUp.has(run.id))
  const picked = pickedLocal || !!run.picked_up_at
  const cash = run.payment_method === 'cash_on_delivery'
  const markPicked = () => {
    savePicked(run.id)
    setPicked(true)
    tapFeedback()
    // The customer now sees "En route". If the server refuses, the button comes back and the driver is told.
    markPickedUp(supabase, run.id)
      .then(() => queryClient.invalidateQueries({ queryKey: ['driver'] }))
      .catch(() => {
        forgetPicked(run.id)
        setPicked(false)
        showToast({ text: t('common.action_failed') })
      })
  }

  useEffect(() => {
    let alive = true
    void loadPicked().then(() => { if (alive && pickedUp.has(run.id)) setPicked(true) })
    return () => { alive = false }
  }, [run.id])

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text variant="name">{t('mobile.driver.run_number', { id: run.id.slice(0, 8).toUpperCase() })}</Text>
        <View style={[styles.pill, ready && styles.pillReady]}>
          <Text variant="label" color={ready ? 'onAccent' : 'inkSecondary'}>{t(`mobile.driver.status_${run.status}`, { defaultValue: run.status })}</Text>
        </View>
      </View>

      {cash ? (
        <View style={styles.cash}>
          <Text variant="body" color="onAccent">{t('mobile.driver.collect_cash')}</Text>
          <Text variant="title" color="onAccent" tabular>{formatMad(run.total)}</Text>
        </View>
      ) : (
        <View style={styles.paid}><Text variant="meta" color="success">{t('mobile.driver.already_paid')}</Text></View>
      )}

      {/* 1. Pick up */}
      <View style={styles.step}>
        <View style={[styles.stepNum, picked ? styles.stepDone : styles.stepNow]}>
          {picked ? <Icon icon={Check} size={14} color="onAccent" /> : <Text variant="label" color="onAccent">1</Text>}
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{t('mobile.driver.step_pickup', { name: r?.name?.trim() ?? '—' })}</Text>
          {r?.location ? <Text variant="meta" color="inkMuted">{r.location}</Text> : null}
          {!picked && <Text variant="meta" color={ready ? 'success' : 'inkSecondary'}>{ready ? t('mobile.driver.pickup_ready') : t('mobile.driver.pickup_wait')}</Text>}
          {!picked && (
            <View style={styles.actions}>
              <Action icon={Navigation} label={t('mobile.driver.route')} onPress={() => openDirections(r?.latitude ?? null, r?.longitude ?? null, r?.location ?? r?.name ?? null)} />
              {r?.phone ? <Action icon={Phone} label={t('mobile.driver.call')} onPress={() => call(r.phone)} /> : null}
              <Action icon={Check} label={t('mobile.driver.picked_up')} onPress={markPicked} strong />
            </View>
          )}
        </View>
      </View>

      {/* 2. Deliver */}
      <View style={[styles.step, !picked && styles.stepLater]}>
        <View style={[styles.stepNum, picked ? styles.stepNow : styles.stepTodo]}>
          <Text variant="label" color={picked ? 'onAccent' : 'inkSecondary'}>2</Text>
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{t('mobile.driver.step_deliver', { name: run.customer_name?.trim() || t('mobile.driver.client') })}</Text>
          {first ? (
            <>
              {run.delivery_address ? <Text variant="meta" color="inkMuted">{run.delivery_address}</Text> : null}
              {run.delivery_notes?.trim() ? <View style={styles.note}><Text variant="meta">« {run.delivery_notes.trim()} »</Text></View> : null}
              <View style={styles.actions}>
                <Action icon={Navigation} label={t('mobile.driver.route')} onPress={() => openDirections(run.delivery_lat, run.delivery_lng, run.delivery_address)} />
                {run.delivery_phone ? <Action icon={Phone} label={t('mobile.driver.call')} onPress={() => call(run.delivery_phone)} /> : null}
              </View>
            </>
          ) : (
            // Not this run's turn yet: no address, directions or call, so runs
            // are delivered in the order received.
            <Text variant="meta" color="inkMuted">{t('mobile.driver.contact_when_turn')}</Text>
          )}
          {run.handover_deferred_at ? (
            <View style={styles.reported}>
              <Text variant="caption" color="danger">{t('mobile.driver.reported', { reason: t(`mobile.driver.problem_${run.handover_defer_reason ?? 'no_answer'}`) })}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {run.order_items?.length ? (
        <View style={styles.items}>
          {run.order_items.map((i, k) => (
            <Text key={k} variant="meta" color="inkSecondary">
              <Text variant="meta" color="accent">{i.quantity}× </Text>{i.name}{i.options?.length ? ` · ${i.options.map(o => o.name).join(', ')}` : ''}
            </Text>
          ))}
        </View>
      ) : null}

      {/* Hand-over only once the order is in the driver's hands. */}
      {picked && first ? (
        <View style={styles.handover}>
          <Button large label={t('mobile.driver.mark_delivered_code')} onPress={() => router.push(`/remise/${run.id}`)} />
          {/* The customer cannot be reached: report it, the run goes to the end of the queue. */}
          {!run.handover_deferred_at && hasOthers && (
            <Button variant="quiet" label={t('mobile.driver.problem_cta')} onPress={() => setProblemOpen(true)} />
          )}
          <BottomSheet visible={problemOpen} title={t('mobile.driver.problem_title')} subtitle={t('mobile.driver.problem_body')} onClose={() => setProblemOpen(false)}>
            {(['no_answer', 'absent', 'address'] as const).map(reason => (
              <Button
                key={reason}
                variant="secondary"
                label={t(`mobile.driver.problem_${reason}`)}
                loading={report.isPending && report.variables === reason}
                disabled={report.isPending}
                onPress={() => report.mutate(reason)}
              />
            ))}
          </BottomSheet>
        </View>
      ) : picked && before ? (
        <View style={styles.locked}>
          <Text variant="meta" color="inkMuted" align="center">{t('mobile.driver.handover_after', { id: before.slice(0, 8).toUpperCase() })}</Text>
        </View>
      ) : (
        <View style={styles.locked}>
          <Text variant="meta" color="inkMuted" align="center">{t('mobile.driver.handover_after_pickup')}</Text>
        </View>
      )}
    </View>
  )
}

function Action({ icon, label, onPress, strong }: { icon: typeof Phone; label: string; onPress: () => void; strong?: boolean }) {
  const styles = useStyles()
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.chip, strong && styles.chipStrong, pressed && styles.chipPressed]}>
      <Icon icon={icon} size="sm" color={strong ? 'onAccent' : 'ink'} />
      <Text variant="meta" color={strong ? 'onAccent' : 'ink'}>{label}</Text>
    </Pressable>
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
  offer: { borderColor: colors.accent, borderWidth: 2 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  row: { flexDirection: 'row', gap: space[3] },
  flex: { flex: 1, gap: 2 },
  pill: { borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surface },
  pillReady: { backgroundColor: colors.success },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.accent },
  route: { flexDirection: 'row', gap: space[3] },
  rail: { alignItems: 'center', paddingTop: 5 },
  railDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink },
  railDotEnd: { backgroundColor: colors.accent },
  railLine: { flex: 1, width: 2, backgroundColor: colors.line, marginVertical: 2, minHeight: 22 },
  stops: { flex: 1, gap: space[3] },
  earn: { borderRadius: radii.md, backgroundColor: colors.surface, padding: space[3], gap: 2 },
  cash: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radii.md, backgroundColor: colors.ink, paddingHorizontal: space[3], paddingVertical: space[3] },
  paid: { borderRadius: radii.md, backgroundColor: colors.surface, padding: space[3] },
  step: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  stepLater: { opacity: 0.55 },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: colors.success },
  stepNow: { backgroundColor: colors.accent },
  stepTodo: { backgroundColor: colors.surface },
  note: { alignSelf: 'flex-start', borderRadius: radii.sm, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 4, marginTop: 4 },
  items: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space[3], gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space[3], borderRadius: radii.pill, backgroundColor: colors.surface },
  chipStrong: { backgroundColor: colors.success },
  chipPressed: { opacity: 0.8 },
  locked: { borderRadius: radii.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, paddingVertical: space[4], paddingHorizontal: space[3] },
  reported: { alignSelf: 'flex-start', borderRadius: radii.sm, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3, marginTop: 6 },
  handover: { gap: space[1] },
  history: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
}))
