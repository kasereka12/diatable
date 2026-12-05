import { useState } from 'react'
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
  const orders = useVendorOrders(restaurant.id)
  const status = useVendorOrderStatus(restaurant.id)
  const [tab, setTab] = useState<Tab>('active')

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

  const items = (o: VendorOrder) => o.order_items.map(i => `${i.quantity}× ${i.name}${i.options?.length ? ` (${optionsLabel(i.options)})` : ''}`).join(', ')

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <View style={styles.head}>
          <Text variant="display" accessibilityRole="header" numberOfLines={1} style={styles.flex}>{restaurant.name}</Text>
          <View style={[styles.state, { backgroundColor: restaurant.is_open ? colors.success : colors.surface }]}>
            <Text variant="label" color={restaurant.is_open ? 'onAccent' : 'inkSecondary'}>{restaurant.is_open ? t('mobile.vendor.open') : t('mobile.vendor.closed')}</Text>
          </View>
        </View>

        {fresh.map(o => (
          <View key={o.id} style={styles.fresh}>
            <View style={styles.row}>
              <Icon icon={Bell} size="sm" color="onAccent" />
              <Text variant="name" color="onAccent" style={styles.flex}>{t('mobile.vendor.new_order')} · #{o.id.slice(0, 8).toUpperCase()}</Text>
            </View>
            {when(o) && <Text variant="bodyStrong" color="onAccent">{when(o)}</Text>}
            <Text variant="body" color="onAccent">{items(o)}</Text>
            <Text variant="meta" color="onAccent">{mad(o.total)} · {o.payment_method === 'cash_on_delivery' ? t('mobile.orders.pay_cash') : t('mobile.orders.pay_card')} · {o.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : t('mobile.orders.delivery')}</Text>
            <View style={styles.row}>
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
              <View style={styles.row}>
                <Text variant="nameSmall" style={styles.flex} numberOfLines={1}>#{o.id.slice(0, 8).toUpperCase()} · {o.customer_name?.trim() || t('mobile.driver.client')}</Text>
                <View style={styles.pill}><Text variant="label" color="inkSecondary">{t(`mobile.vendor.status_${o.status}`)}</Text></View>
              </View>
              {when(o) && (
                <View style={styles.row}>
                  <Icon icon={CalendarClock} size="sm" color="accent" />
                  <Text variant="meta" color="accent">{when(o)}</Text>
                </View>
              )}
              <Text variant="body" color="inkSecondary">{items(o)}</Text>
              {o.order_items.some(i => i.notes) && <Text variant="meta" color="inkMuted">« {o.order_items.filter(i => i.notes).map(i => i.notes).join(' · ')} »</Text>}
              <Text variant="meta" color="inkMuted">
                {mad(o.total)} · {o.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : o.driver_name ? t('mobile.vendor.driver', { name: o.driver_name }) : t('mobile.vendor.no_driver')}
              </Text>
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
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[2] },
  state: { borderRadius: radii.pill, paddingHorizontal: space[3], paddingVertical: 4 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  fresh: { borderRadius: radii.lg, backgroundColor: colors.accent, padding: space[4], gap: space[2] },
  ghost: { height: 48, borderRadius: radii.md, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  accept: { height: 48, borderRadius: radii.md, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.md, padding: 3, marginTop: space[2] },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: space[2], borderRadius: radii.md - 2 },
  segOn: { backgroundColor: colors.elevated },
  card: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[2] },
  pill: { borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: space[2], paddingVertical: 3 },
  empty: { alignItems: 'center', gap: space[2], paddingTop: space[8] },
  badge: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
