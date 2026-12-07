import { useEffect, useState } from 'react'
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { nextVendorStatus, optionsLabel, type VendorOrder } from '@diatable/core'
import { useVendorOrders, useVendorOrderStatus, useVendorTable } from '@/features/vendor/useVendor'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bell, CalendarClock, ReceiptText } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { useKeepAwake } from 'expo-keep-awake'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { TrustBanner } from '@/features/trust/TrustViews'
import { usePartnerStatus } from '@/features/trust/useTrust'

type Tab = 'active' | 'done'

/**
 * Vendor home: new orders on top in the accent colour (accept / refuse),
 * then the orders in progress with one button for the next step
 * (preparing, ready, handed over for a pickup). Delivery runs are closed by
 * the driver with the customer's code. "Done" lists today's finished ones.
 */
export default function VendorOrdersScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { restaurant } = useVendorTable()
  const isHomecook = restaurant.type === 'homecook'
  const trust = usePartnerStatus('homecook', isHomecook)
  const orders = useVendorOrders(restaurant.id)
  const pull = usePullRefresh(orders.refetch)
  const status = useVendorOrderStatus(restaurant.id)
  const [tab, setTab] = useState<Tab>('active')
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
  const locale = i18n.language === 'en' ? 'en-GB' : 'fr-FR'
  const mad = (n: number) => `${Number(n).toFixed(2).replace('.', i18n.language === 'fr' ? ',' : '.')} MAD`

  const move = (order: VendorOrder, next: VendorOrder['status']) =>
    status.mutate({ order, status: next }, { onError: () => Alert.alert(t('mobile.vendor.tab_orders'), t('mobile.vendor.status_error')) })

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
  const pillColor = (s: VendorOrder['status']) => (s === 'ready' ? 'success' : s === 'preparing' ? 'accent' : 'inkSecondary') as 'success' | 'accent' | 'inkSecondary'

  /** One dish per line, quantity in the accent colour, options after. */
  const renderItems = (o: VendorOrder, light = false) => (
    <View style={styles.items}>
      {o.order_items.map(i => (
        <Text key={i.id} variant="body" color={light ? 'onAccent' : 'ink'}>
          <Text variant="bodyStrong" color={light ? 'onAccent' : 'accent'}>{i.quantity}× </Text>
          {i.name}
          {i.options?.length ? <Text variant="meta" color={light ? 'onAccent' : 'inkMuted'}>{`  ${optionsLabel(i.options)}`}</Text> : null}
        </Text>
      ))}
    </View>
  )

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <View style={styles.head}>
          <Text variant="display" accessibilityRole="header" numberOfLines={1} style={styles.flex}>{restaurant.name}</Text>
          <View style={[styles.state, { backgroundColor: restaurant.is_open ? colors.success : colors.surface }]}>
            <Text variant="label" color={restaurant.is_open ? 'onAccent' : 'inkSecondary'}>{restaurant.is_open ? t('mobile.vendor.open') : t('mobile.vendor.closed')}</Text>
          </View>
        </View>
        {isHomecook && <TrustBanner role="homecook" status={trust.data} />}

        {fresh.map(o => (
          <View key={o.id} style={styles.fresh}>
            <View style={styles.row}>
              <Icon icon={Bell} size="sm" color="onAccent" />
              <Text variant="name" color="onAccent" style={styles.flex}>{t('mobile.vendor.new_order')}</Text>
              <Text variant="meta" color="onAccent">{ago(o.created_at)}</Text>
            </View>
            <View style={styles.between}>
              <Text variant="bodyStrong" color="onAccent" numberOfLines={1} style={styles.flex}>{o.customer_name?.trim() || t('mobile.driver.client')}</Text>
              <Text variant="name" color="onAccent" tabular>{mad(o.total)}</Text>
            </View>
            {when(o) && <Text variant="bodyStrong" color="onAccent">{when(o)}</Text>}
            {renderItems(o, true)}
            {notes(o) && <View style={styles.noteLight}><Text variant="meta" color="onAccent">« {notes(o)} »</Text></View>}
            <Text variant="meta" color="onAccent">{o.payment_method === 'cash_on_delivery' ? t('mobile.orders.pay_cash') : t('mobile.orders.pay_card')} · {o.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : t('mobile.orders.delivery')}</Text>
            <View style={[styles.row, styles.buttons]}>
              <Pressable onPress={() => refuse(o)} style={[styles.ghost, styles.flex]} accessibilityRole="button">
                <Text variant="button" color="onAccent">{t('mobile.vendor.refuse')}</Text>
              </Pressable>
              <Pressable onPress={() => move(o, 'confirmed')} style={[styles.accept, { flex: 2 }]} accessibilityRole="button">
                <Text variant="button" color="ink">{o.estimated_prep_min ? t('mobile.vendor.accept_in', { min: o.estimated_prep_min }) : t('mobile.vendor.accept')}</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <View style={styles.segment} accessibilityRole="tablist">
          {(['active', 'done'] as const).map(k => (
            <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={[styles.segItem, tab === k && styles.segOn]}>
              <Text variant="bodyStrong" color={tab === k ? 'ink' : 'inkMuted'}>{k === 'active' ? t('mobile.vendor.in_progress', { count: going.length }) : t('mobile.vendor.done_today', { count: done.length })}</Text>
            </Pressable>
          ))}
        </View>

        {(tab === 'active' ? going : done).map(o => {
          const next = nextVendorStatus(o)
          return (
            <View key={o.id} style={styles.card}>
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
                  <Text variant="meta" color="accent">{when(o)}</Text>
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
                : o.status === 'ready' && <Text variant="meta" color="inkMuted">{t('mobile.vendor.wait_driver')}</Text>)}
            </View>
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
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[4] },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  items: { gap: 2 },
  note: { borderRadius: radii.sm, backgroundColor: colors.surface, paddingHorizontal: space[3], paddingVertical: space[2] },
  noteLight: { borderRadius: radii.sm, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: space[3], paddingVertical: space[2] },
  buttons: { marginTop: space[1] },
  pillCooking: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3, borderWidth: 1, borderColor: colors.accent },
  pillReady: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3, borderWidth: 1, borderColor: colors.success },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[2] },
  state: { borderRadius: radii.pill, paddingHorizontal: space[3], paddingVertical: 4 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  fresh: { borderRadius: radii.lg, backgroundColor: colors.accent, padding: space[4], gap: space[3] },
  ghost: { height: 48, borderRadius: radii.md, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  accept: { height: 48, borderRadius: radii.md, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.md, padding: 3, marginTop: space[2] },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: space[2], borderRadius: radii.md - 2 },
  segOn: { backgroundColor: colors.elevated },
  card: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[3] },
  pill: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3 },
  empty: { alignItems: 'center', gap: space[2], paddingTop: space[8] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
