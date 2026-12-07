import { ActivityIndicator, Alert, RefreshControl, ScrollView, View } from 'react-native'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { CANCELLABLE_ORDER_STATUSES, customerStep, customerSteps, isOrderActive, optionsLabel, type OrderDetail } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useStartConversation } from '@/features/messaging/useMessaging'
import { TrackingMap } from '@/features/orders/TrackingMap'
import { useOrder } from '@/features/orders/useOrder'
import { useReorder } from '@/features/orders/useReorder'
import { useDeliveryCode } from '@/features/driver/useDriverCash'
import { shareReceipt } from '@/features/orders/receipt'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bike, Check, FileText, MessageCircle, RefreshCw, Star, X } from '@/ui/icons'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'
import { usePullRefresh } from '@/lib/usePullRefresh'

/**
 * An order's detail: live progress, the dishes and totals, delivery and
 * payment, then "Contact the table" and, while still allowed (received or
 * confirmed), "Cancel order".
 */
export default function OrderDetailScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t, i18n } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useSession()
  const { order, cancel } = useOrder(id)
  const pull = usePullRefresh(order.refetch)
  const startConversation = useStartConversation()
  const reorder = useReorder()

  if (!session) return <Redirect href="/" />

  const o = order.data

  const onCancel = () => {
    Alert.alert(t('mobile.orders.cancel_confirm_title'), t('mobile.orders.cancel_confirm_body'), [
      { text: t('common.back'), style: 'cancel' },
      {
        text: t('mobile.orders.cancel_confirm_yes'),
        style: 'destructive',
        onPress: () => cancel.mutate(undefined, { onError: () => Alert.alert(t('mobile.orders.cancel'), t('mobile.orders.cancel_error')) }),
      },
    ])
  }

  const onContact = () => {
    const r = o?.restaurants
    if (!r) return
    startConversation.mutate(
      { id: r.id, owner_id: r.owner_id },
      {
        onSuccess: conversationId => router.push({ pathname: '/conversation/[id]', params: { id: conversationId } }),
        onError: () => Alert.alert(t('mobile.messages.contact'), t('mobile.messages.contact_error')),
      },
    )
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.orders.detail_title')} />
      {order.isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : !o ? (
        <View style={styles.center}>
          <Text variant="title" align="center">{order.isError ? t('mobile.orders.error') : t('mobile.orders.not_found')}</Text>
          {order.isError && <Button block={false} label={t('mobile.orders.retry')} onPress={() => void order.refetch()} />}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        >
          <Header order={o} />
          {o.scheduled_for && isOrderActive(o.status) ? <ScheduledBanner iso={o.scheduled_for} /> : null}
          <Progress order={o} />
          {o.delivery_mode === 'delivery' && isOrderActive(o.status) && !!o.driver_id && <HandOverCode orderId={o.id} />}
          {o.delivery_mode === 'delivery' && isOrderActive(o.status) && <TrackingMap orderId={o.id} live />}

          <Section title={t('mobile.orders.items')}>
            {o.order_items.map(item => (
              <View key={item.id} style={styles.line}>
                <Text variant="bodyStrong" color="accent" tabular>{item.quantity}×</Text>
                <View style={styles.flex}>
                  <Text variant="body">{item.name}</Text>
                  {item.options?.length ? <Text variant="meta" color="inkMuted">{optionsLabel(item.options)}</Text> : null}
                  {item.notes ? <Text variant="meta" color="inkMuted">« {item.notes} »</Text> : null}
                </View>
                <Text variant="body" tabular>{formatMad(Number(item.price) * item.quantity, i18n.language)}</Text>
              </View>
            ))}
            <View style={styles.divider} />
            <Amount label={t('mobile.orders.subtotal')} value={formatMad(o.subtotal, i18n.language)} />
            {o.delivery_mode === 'delivery' && <Amount label={t('mobile.orders.delivery_fee')} value={formatMad(o.delivery_fee, i18n.language)} />}
            {Number(o.service_fee) > 0 && <Amount label={t('mobile.orders.service_fee')} value={formatMad(Number(o.service_fee), i18n.language)} />}
            {Number(o.discount) > 0 && <Amount label={o.promo_code ? t('mobile.orders.discount_code', { code: o.promo_code }) : t('mobile.checkout.discount')} value={`-${formatMad(Number(o.discount), i18n.language)}`} />}
            <Amount label={t('mobile.orders.total')} value={formatMad(o.total, i18n.language)} strong />
          </Section>

          <Section title={o.delivery_mode === 'pickup' ? t('mobile.orders.pickup') : t('mobile.orders.delivery')}>
            {o.delivery_mode === 'delivery' && <Field label={t('mobile.orders.address')} value={o.delivery_address} />}
            <Field label={t('mobile.orders.phone')} value={o.delivery_phone} />
            <Field label={t('mobile.orders.notes')} value={o.delivery_notes} />
            {o.driver_name ? <Field label={t('mobile.orders.driver')} value={o.driver_name} /> : null}
            <Field label={t('mobile.orders.payment')} value={paymentLabel(o, t)} />
          </Section>

          <View style={styles.actions}>
            {(o.status === 'delivered' || o.status === 'cancelled') && o.restaurants ? (
              <Button icon={RefreshCw} label={t('mobile.orders.reorder')} loading={reorder.isPending} onPress={() => reorder.mutate(o)} />
            ) : null}
            {o.status === 'delivered' && o.restaurants ? (
              <Button variant="secondary" icon={Star} label={t('mobile.orders.rate')} onPress={() => router.push({ pathname: '/avis/ecrire', params: { id: o.restaurants?.id as string } })} />
            ) : null}
            {o.status === 'delivered' && o.driver_id ? (
              <Button variant="secondary" icon={Bike} label={t('mobile.driver_review.cta')} onPress={() => router.push(`/avis/livraison/${o.id}`)} />
            ) : null}
            {o.status === 'delivered' ? (
              <Button
                variant="secondary"
                icon={FileText}
                label={t('mobile.receipt.cta')}
                onPress={() => void shareReceipt(o, t, i18n.language).catch(() => Alert.alert(t('mobile.receipt.cta'), t('mobile.receipt.error')))}
              />
            ) : null}
            {o.restaurants?.owner_id ? (
              <Button variant="secondary" icon={MessageCircle} label={t('mobile.orders.contact_table')} loading={startConversation.isPending} onPress={onContact} />
            ) : null}
            {CANCELLABLE_ORDER_STATUSES.includes(o.status) && (
              <Button variant="quiet" label={t('mobile.orders.cancel')} loading={cancel.isPending} onPress={onCancel} />
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  )
}

function Header({ order: o }: { order: OrderDetail }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const name = o.restaurants?.name?.trim() ?? '—'
  const date = new Date(o.created_at).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  })
  return (
    <View style={styles.header}>
      <RestaurantPhoto uri={o.restaurants?.image_url ?? null} name={name} style={styles.thumb} initialSize={24} />
      <View style={styles.flex}>
        <Text variant="name" numberOfLines={1}>{name}</Text>
        <Text variant="meta" color="inkMuted">{t('mobile.orders.order_number', { id: o.id.slice(0, 8).toUpperCase() })}</Text>
        <Text variant="meta" color="inkMuted">{date}</Text>
      </View>
    </View>
  )
}

function Progress({ order: o }: { order: OrderDetail }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  if (o.status === 'cancelled') {
    return (
      <View style={[styles.banner, styles.bannerMuted]}>
        <Icon icon={X} size="sm" color="danger" />
        <Text variant="bodyStrong" color="danger">{t('mobile.orders.cancelled_banner')}</Text>
      </View>
    )
  }
  if (o.status === 'delivered') {
    return (
      <View style={[styles.banner, styles.bannerMuted]}>
        <Icon icon={Check} size="sm" color="success" />
        <Text variant="bodyStrong" color="success">{t('mobile.orders.delivered_banner')}</Text>
      </View>
    )
  }
  // Delivery: … En préparation → En attente de récupération → En route.
  const steps = customerSteps(o)
  const step = steps.indexOf(customerStep(o))
  const labels = steps.map(s => t(`mobile.orders.step_${s}`))
  return (
    <View style={styles.progress} accessible accessibilityLabel={labels[step]}>
      <View style={styles.bars}>
        {labels.map((_, i) => <View key={i} style={[styles.bar, i <= step && styles.barDone]} />)}
      </View>
      <View style={styles.stepRow}>
        {customerStep(o) === 'on_the_way' && <Icon icon={Bike} size="sm" color="accent" />}
        <Text variant="bodyStrong" color="accent">{labels[step]}</Text>
      </View>
      {isOrderActive(o.status) && o.estimated_delivery_at ? (
        <Text variant="meta" color="inkMuted">
          {t('mobile.orders.eta', { time: new Date(o.estimated_delivery_at).toLocaleTimeString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' }) })}
        </Text>
      ) : null}
    </View>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles()
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  )
}

function Amount({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const styles = useStyles()
  return (
    <View style={styles.amount}>
      <Text variant={strong ? 'bodyStrong' : 'body'} color={strong ? 'ink' : 'inkSecondary'}>{label}</Text>
      <Text variant={strong ? 'bodyStrong' : 'body'} tabular>{value}</Text>
    </View>
  )
}

function Field({ label, value }: { label: string; value: string | null }) {
  const styles = useStyles()
  if (!value?.trim()) return null
  return (
    <View style={styles.field}>
      <Text variant="caption" color="inkMuted">{label}</Text>
      <Text variant="body">{value}</Text>
    </View>
  )
}

/** Order for later: when it is wanted. */
function ScheduledBanner({ iso }: { iso: string }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'en' ? 'en-GB' : 'fr-FR'
  const d = new Date(iso)
  const end = new Date(d.getTime() + 30 * 60_000)
  const time = (x: Date) => x.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  const day = new Date().toDateString() === d.toDateString() ? t('mobile.checkout.when_today') : d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <View style={[styles.banner, styles.bannerMuted]}>
      <Text variant="bodyStrong">{t('mobile.orders.scheduled', { day, from: time(d), to: time(end) })}</Text>
    </View>
  )
}

/** The 4-digit code the customer gives the driver at the door (only once a driver has the order). */
function HandOverCode({ orderId }: { orderId: string }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const code = useDeliveryCode(orderId, true)
  if (!code.data) return null
  return (
    <View style={styles.codeCard} accessibilityLabel={`${t('mobile.orders.code_title')} ${code.data.split('').join(' ')}`}>
      <Text variant="meta" color="inkMuted">{t('mobile.orders.code_title')}</Text>
      <Text variant="display" tabular style={styles.code}>{code.data.split('').join(' ')}</Text>
      <Text variant="meta" color="inkSecondary">{t('mobile.orders.code_body')}</Text>
    </View>
  )
}

function formatMad(n: number, language: string): string {
  const s = Number(n).toFixed(2)
  return `${language === 'fr' ? s.replace('.', ',') : s} MAD`
}

function paymentLabel(o: OrderDetail, t: (k: string) => string): string {
  const method = o.payment_method === 'card' ? t('mobile.orders.pay_card') : o.payment_method === 'mobile_payment' ? t('mobile.orders.pay_mobile') : t('mobile.orders.pay_cash')
  if (o.payment_method === 'cash_on_delivery') return method
  const status = o.payment_status === 'paid' ? t('mobile.orders.paid') : o.payment_status === 'refunded' ? t('mobile.orders.refunded') : t('mobile.orders.unpaid')
  return `${method} · ${status}`
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: space[10] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8] },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[10], gap: space[5] },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  thumb: { width: 60, height: 60, borderRadius: radii.md },
  flex: { flex: 1 },
  progress: { gap: space[2] },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.surface },
  barDone: { backgroundColor: colors.accent },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderRadius: radii.md, padding: space[3] },
  bannerMuted: { backgroundColor: colors.surface },
  section: { gap: space[3] },
  sectionBody: { borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[3] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  divider: { height: 1, backgroundColor: colors.line },
  amount: { flexDirection: 'row', justifyContent: 'space-between' },
  field: { gap: 2 },
  actions: { gap: space[2] },
  codeCard: { borderRadius: radii.lg, borderWidth: 2, borderColor: colors.ink, padding: space[4], gap: space[1] },
  code: { letterSpacing: 8, fontSize: 34, lineHeight: 42 },
}))
