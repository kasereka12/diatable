import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { nextVendorStatus, optionsLabel, type VendorOrder } from '@diatable/core'
import { useVendorOrders, useVendorOrderStatus, useVendorTable } from '@/features/vendor/useVendor'
import { AssignDriverSheet } from '@/features/vendor/AssignDriverSheet'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { Reveal } from '@/ui/Reveal'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bell, Bike, CalendarClock, KeyRound, ReceiptText } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { useKeepAwake } from 'expo-keep-awake'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { tapFeedback } from '@/lib/haptics'
import { TrustBanner } from '@/features/trust/TrustViews'
import { usePartnerStatus } from '@/features/trust/useTrust'

type Tab = 'active' | 'done'

/**
 * Vendor home (Uber Eats merchant-style, validated 2026-12-16): white
 * header with the open state and today's figures, new orders on top in a
 * black-outlined card (accept in black / refuse),
 * then the orders in progress with one button for the next step
 * (preparing, ready, handed over for a pickup). Delivery runs are closed by
 * the driver with the customer's code, or here by the restaurant with that
 * same code. "Done" lists today's finished ones.
 */
export default function VendorOrdersScreen() {
  const styles = useStyles()
  const colors = useColors()
  const insets = useSafeAreaInsets()
  const { t, i18n } = useTranslation()
  const { restaurant } = useVendorTable()
  const isHomecook = restaurant.type === 'homecook'
  const trust = usePartnerStatus('homecook', isHomecook)
  const orders = useVendorOrders(restaurant.id)
  const pull = usePullRefresh(orders.refetch)
  const status = useVendorOrderStatus(restaurant.id)
  const [tab, setTab] = useState<Tab>('active')
  // Order whose driver is being chosen (bottom sheet).
  const [assignFor, setAssignFor] = useState<VendorOrder | null>(null)
  // A kitchen screen: never goes to sleep while the orders are shown.
  useKeepAwake()
  // Clock for the 'il y a X min' labels, ticking every 30 s.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  const active = orders.data?.active ?? []
  const fresh = active.filter(o => o.status === 'pending')
  const going = active.filter(o => o.status !== 'pending')
  const done = orders.data?.done ?? []
  // Today's figures: orders received (not refused), what the vendor earns on the delivered ones.
  const todayCount = active.length + done.filter(o => o.status !== 'cancelled').length
  const todayEarned = done.filter(o => o.status === 'delivered').reduce((sum, o) => sum + Number(o.vendor_subtotal ?? o.subtotal ?? o.total), 0)
  const locale = i18n.language === 'en' ? 'en-GB' : 'fr-FR'
  const mad = (n: number) => `${Number(n).toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD`

  const move = (order: VendorOrder, next: VendorOrder['status']) =>
    status.mutate({ order, status: next }, { onError: () => Alert.alert(t('mobile.vendor.tab_orders'), t('mobile.vendor.status_error')) })

  /** This order's answer is being sent (optionally: this answer). */
  const sending = (order: VendorOrder, next?: VendorOrder['status']) =>
    status.isPending && status.variables?.order.id === order.id && (!next || status.variables.status === next)

  const refuse = (order: VendorOrder) =>
    Alert.alert(t('mobile.vendor.refuse_title'), t('mobile.vendor.refuse_body'), [
      { text: t('common.back'), style: 'cancel' },
      { text: t('mobile.vendor.refuse'), style: 'destructive', onPress: () => move(order, 'cancelled') },
    ])

  const when = (o: VendorOrder) => {
    if (!o.scheduled_for) return null
    const d = new Date(o.scheduled_for)
    const today = new Date().toDateString() === d.toDateString()
    const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
    return today ? t('mobile.vendor.scheduled_today', { time }) : t('mobile.vendor.scheduled_on', { date: d.toLocaleDateString(locale, { weekday: 'long' }), time })
  }

  // "il y a 4 min" since the order arrived.
  const ago = (iso: string) => {
    const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000))
    return min < 60 ? t('mobile.vendor.ago_min', { count: min }) : t('mobile.vendor.ago_h', { h: Math.floor(min / 60), m: String(min % 60).padStart(2, '0') })
  }
  const notes = (o: VendorOrder) => o.order_items.filter(i => i.notes?.trim()).map(i => i.notes!.trim()).join(' · ') || o.delivery_notes?.trim() || null
  const pillStyle = (s: VendorOrder['status']) => (s === 'ready' ? styles.pillReady : s === 'preparing' ? styles.pillCooking : styles.pill)
  const pillColor = (s: VendorOrder['status']) => (s === 'ready' ? 'success' : s === 'preparing' ? 'ink' : 'inkSecondary') as 'success' | 'ink' | 'inkSecondary'

  /** One dish per line, quantity in bold, options after. */
  const renderItems = (o: VendorOrder) => (
    <View style={styles.items}>
      {o.order_items.map(i => (
        <Text key={i.id} variant="body" color="ink">
          <Text variant="bodyStrong">{i.quantity}× </Text>
          {i.name}
          {i.options?.length ? <Text variant="meta" color="inkMuted">{`  ${optionsLabel(i.options)}`}</Text> : null}
        </Text>
      ))}
    </View>
  )

  return (
    <View style={styles.screen}>
      <ScreenStatusBar style="auto" />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.ink} colors={[colors.ink]} />}
      >
        <View style={[styles.band, { paddingTop: insets.top + space[4] }]}>
          <View style={styles.row}>
            <RestaurantPhoto uri={restaurant.image_url} name={restaurant.name} style={styles.bandPhoto} initialSize={20} />
            <View style={styles.flex}>
              <Text variant="title" numberOfLines={1} accessibilityRole="header">{restaurant.name}</Text>
              <View style={styles.row}>
                <View style={[styles.stateDot, { backgroundColor: restaurant.is_open ? colors.success : colors.inkMuted }]} />
                <Text variant="label" color={restaurant.is_open ? 'success' : 'inkMuted'}>{restaurant.is_open ? t('mobile.vendor.open_live') : t('mobile.vendor.closed')}</Text>
              </View>
            </View>
          </View>
          <View style={styles.kpis}>
            <Kpi value={String(todayCount)} label={t('mobile.vendor.kpi_orders', { count: todayCount })} />
            <Kpi value={String(Math.round(todayEarned))} label={t('mobile.vendor.kpi_earned')} />
            <Kpi value={String(active.length)} label={t('mobile.vendor.kpi_active')} />
          </View>
        </View>
        {isHomecook && <TrustBanner role="homecook" status={trust.data} />}

        {fresh.map((o, i) => (
          <Reveal key={o.id} index={i} style={styles.fresh}>
            <View style={styles.row}>
              <View style={styles.newBadge}>
                <Icon icon={Bell} size={14} color="onAccent" />
                <Text variant="label" color="onAccent">{t('mobile.vendor.new_order')}</Text>
              </View>
              <View style={styles.flex} />
              <Text variant="label" color="inkMuted">{ago(o.created_at)}</Text>
            </View>
            <View style={styles.between}>
              <Text variant="name" color="ink" numberOfLines={1} style={styles.flex}>{o.customer_name?.trim() || t('mobile.driver.client')}</Text>
              <Text variant="name" tabular>{mad(o.total)}</Text>
            </View>
            {when(o) && <Text variant="bodyStrong" color="accent">{when(o)}</Text>}
            {renderItems(o)}
            {notes(o) && <View style={styles.note}><Text variant="meta" color="inkSecondary">« {notes(o)} »</Text></View>}
            <Text variant="meta" color="inkMuted">{o.payment_method === 'cash_on_delivery' ? t('mobile.orders.pay_cash') : t('mobile.orders.pay_card')} · {o.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : t('mobile.orders.delivery')}</Text>
            <View style={[styles.row, styles.buttons]}>
              {/* Disabled while the answer is being sent: a slow network must not lead to double taps. */}
              <Pressable onPress={() => refuse(o)} disabled={sending(o)} style={[styles.ghost, styles.flex, sending(o) && styles.sending]} accessibilityRole="button" accessibilityState={{ disabled: sending(o), busy: sending(o, 'cancelled') }}>
                {sending(o, 'cancelled') ? <ActivityIndicator color={colors.ink} /> : <Text variant="button" color="ink">{t('mobile.vendor.refuse')}</Text>}
              </Pressable>
              <Pressable onPress={() => { tapFeedback(); move(o, 'confirmed') }} disabled={sending(o)} style={[styles.accept, { flex: 2 }, sending(o) && styles.sending]} accessibilityRole="button" accessibilityState={{ disabled: sending(o), busy: sending(o, 'confirmed') }}>
                {sending(o, 'confirmed') ? <ActivityIndicator color={colors.onAction} /> : <Text variant="button" color="onAction">{o.estimated_prep_min ? t('mobile.vendor.accept_in', { min: o.estimated_prep_min }) : t('mobile.vendor.accept')}</Text>}
              </Pressable>
            </View>
          </Reveal>
        ))}

        <View style={styles.segment} accessibilityRole="tablist">
          {(['active', 'done'] as const).map(k => (
            <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={[styles.segItem, tab === k && styles.segOn]}>
              <Text variant="label" color={tab === k ? 'onAction' : 'ink'}>{k === 'active' ? t('mobile.vendor.in_progress', { count: going.length }) : t('mobile.vendor.done_today', { count: done.length })}</Text>
            </Pressable>
          ))}
        </View>

        {(tab === 'active' ? going : done).map((o, i) => {
          const next = nextVendorStatus(o)
          return (
            <Reveal key={o.id} index={i} style={styles.card}>
              <View style={styles.between}>
                <View style={styles.flex}>
                  <Text variant="name" numberOfLines={1}>{o.customer_name?.trim() || t('mobile.driver.client')}</Text>
                  <Text variant="meta" color="inkMuted">#{o.id.slice(0, 8).toUpperCase()} · {ago(o.created_at)}</Text>
                </View>
                <View style={pillStyle(o.status)}><Text variant="label" color={pillColor(o.status)}>{t(`mobile.vendor.status_${o.status}`)}</Text></View>
              </View>
              {when(o) && (
                <View style={styles.row}>
                  <Icon icon={CalendarClock} size="sm" color="accent" />
                  <Text variant="label" color="accent">{when(o)}</Text>
                </View>
              )}
              {renderItems(o)}
              {notes(o) && <View style={styles.note}><Text variant="meta" color="inkSecondary">« {notes(o)} »</Text></View>}
              <View style={styles.between}>
                <Text variant="meta" color="inkMuted" style={styles.flex} numberOfLines={1}>
                  {o.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : o.driver_name ? t('mobile.vendor.driver', { name: o.driver_name }) : t('mobile.vendor.no_driver')}
                </Text>
                <Text variant="bodyStrong" tabular>{mad(o.total)}</Text>
              </View>
              {tab === 'active' && (next
                ? <Button label={t(`mobile.vendor.to_${next}`)} variant={next === 'ready' ? 'primary' : 'secondary'} loading={status.isPending && status.variables?.order.id === o.id} onPress={() => move(o, next)} />
                : o.status === 'ready' && <Text variant="meta" color="inkMuted">{t(o.delivery_mode === 'delivery' && !o.driver_id ? 'mobile.vendor.need_driver' : 'mobile.vendor.wait_driver')}</Text>)}
              {tab === 'active' && o.delivery_mode === 'delivery' && o.status === 'ready' && !!o.driver_id && (
                <Button
                  icon={KeyRound}
                  variant="secondary"
                  label={t('mobile.vendor.close_with_code')}
                  onPress={() => router.push({ pathname: '/remise/[id]', params: { id: o.id, as: 'vendor', r: restaurant.id } })}
                />
              )}
              {tab === 'active' && o.delivery_mode === 'delivery' && (o.status === 'preparing' || o.status === 'ready') && (
                <Button
                  icon={Bike}
                  variant={o.status === 'ready' && !o.driver_id ? 'primary' : 'secondary'}
                  label={o.driver_id ? t('mobile.assign.change') : t('mobile.assign.open')}
                  onPress={() => setAssignFor(o)}
                />
              )}
            </Reveal>
          )
        })}

        {orders.isError && !orders.data && (
          <View style={styles.empty}>
            <Text variant="bodyStrong" align="center">{t('mobile.vendor.orders_error')}</Text>
            <Button block={false} label={t('mobile.home.retry')} onPress={() => void orders.refetch()} />
          </View>
        )}

        {(tab === 'active' ? going.length + fresh.length : done.length) === 0 && !orders.isPending && !orders.isError && (
          <View style={styles.empty}>
            <View style={styles.badge}><Icon icon={ReceiptText} size="lg" color="inkSecondary" /></View>
            <Text variant="bodyStrong" align="center">{tab === 'active' ? t('mobile.vendor.empty') : t('mobile.vendor.empty_done')}</Text>
            {tab === 'active' && <Text variant="meta" color="inkMuted" align="center">{t('mobile.vendor.empty_body')}</Text>}
          </View>
        )}
      </ScrollView>
      <AssignDriverSheet order={assignFor} restaurantId={restaurant.id} onClose={() => setAssignFor(null)} />
    </View>
  )
}

function Kpi({ value, label }: { value: string; label: string }) {
  const styles = useStyles()
  return (
    <View style={styles.kpi}>
      <Text variant="title" tabular>{value}</Text>
      <Text variant="caption" color="inkMuted" numberOfLines={1}>{label}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingBottom: space[10], gap: space[4] },
  band: { gap: space[4] },
  bandPhoto: { width: 52, height: 52, borderRadius: radii.sm },
  stateDot: { width: 8, height: 8, borderRadius: 4 },
  kpis: { flexDirection: 'row', gap: space[2] },
  kpi: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.sm, padding: space[3], gap: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  items: { gap: 2 },
  note: { borderRadius: radii.sm, backgroundColor: colors.surface, paddingHorizontal: space[3], paddingVertical: space[2] },
  buttons: { marginTop: space[1] },
  pillCooking: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3, borderWidth: 1, borderColor: colors.ink },
  pillReady: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3, borderWidth: 1, borderColor: colors.success },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[2] },
  state: { borderRadius: radii.pill, paddingHorizontal: space[3], paddingVertical: 4 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  // New order: outlined in black, an orange tag; accept in black.
  fresh: { borderRadius: radii.md - 2, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.background, padding: 14, gap: space[3] - 2 },
  newBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.accent, borderRadius: radii.xs - 2, paddingHorizontal: 7, paddingVertical: 3 },
  ghost: { height: 52, borderRadius: radii.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  accept: { height: 52, borderRadius: radii.sm, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  sending: { opacity: 0.7 },
  segment: { flexDirection: 'row', gap: space[2], marginTop: space[1] },
  segItem: { height: 36, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.action },
  card: { borderRadius: radii.md - 2, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.background, padding: space[4], gap: space[3] },
  pill: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3 },
  empty: { alignItems: 'center', gap: space[2], paddingTop: space[8] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
