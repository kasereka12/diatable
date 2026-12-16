import { useState, type ReactElement } from 'react'
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { CANCELLABLE_ORDER_STATUSES, customerStep, customerSteps, isOrderActive, optionsLabel, type OrderDetail } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useStartConversation } from '@/features/messaging/useMessaging'
import { TrackingMap } from '@/features/orders/TrackingMap'
import { orderEta, orderLiveEta } from '@/features/orders/orderEta'
import { useMinuteTick } from '@/features/orders/useMinuteTick'
import { useOrder } from '@/features/orders/useOrder'
import { useReorder } from '@/features/orders/useReorder'
import { useDeliveryCode } from '@/features/driver/useDriverCash'
import { shareReceipt } from '@/features/orders/receipt'
import { tapFeedback } from '@/lib/haptics'
import { goBack } from '@/lib/navigation'
import { usePullRefresh } from '@/lib/usePullRefresh'
import { layout, makeStyles, radii, shadowSoft, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { ArrowLeft, Bike, ChevronDown, CircleHelp, FileText, MessageCircle, Star, X } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Text } from '@/ui/Text'

const locale = (lang: string) => (lang === 'en' ? 'en-GB' : 'fr-FR')
const clock = (d: Date, lang: string) => d.toLocaleTimeString(locale(lang), { hour: '2-digit', minute: '2-digit' })

/**
 * An order. Three moments, three layouts:
 * - in progress: the map on top, a sheet with the step, the expected time in
 *   large, the hand-over code, the driver, and the order folded in one line;
 * - delivered: "Was it good?" with the stars at hand, the dishes, three small
 *   actions (receipt, write, a problem) and one main action, order again;
 * - cancelled: the banner, the details, order again.
 */
export default function OrderDetailScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useSession()
  const { order, cancel } = useOrder(id)
  const pull = usePullRefresh(order.refetch)
  const startConversation = useStartConversation()
  const reorder = useReorder()

  if (!session) return <Redirect href="/" />
  const o = order.data

  if (!o) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <ScreenHeader title={t('mobile.orders.detail_title')} />
        {order.isPending ? (
          <ActivityIndicator color={colors.ink} style={styles.loading} />
        ) : (
          <View style={styles.center}>
            <Text variant="title" align="center">{order.isError ? t('mobile.orders.error') : t('mobile.orders.not_found')}</Text>
            {order.isError && <Button block={false} label={t('mobile.orders.retry')} onPress={() => void order.refetch()} />}
          </View>
        )}
      </SafeAreaView>
    )
  }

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
    const r = o.restaurants
    if (!r) return
    startConversation.mutate(
      { id: r.id, owner_id: r.owner_id },
      {
        onSuccess: conversationId => router.push({ pathname: '/conversation/[id]', params: { id: conversationId } }),
        onError: () => Alert.alert(t('mobile.messages.contact'), t('mobile.messages.contact_error')),
      },
    )
  }
  const refresh = <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.ink} colors={[colors.ink]} />
  const actions = { onCancel, onContact, contacting: startConversation.isPending, cancelling: cancel.isPending, onReorder: () => reorder.mutate(o), reordering: reorder.isPending }

  if (isOrderActive(o.status)) return <LiveOrder order={o} refresh={refresh} {...actions} />
  if (o.status === 'delivered') return <DeliveredOrder order={o} refresh={refresh} {...actions} />
  return <EndedOrder order={o} refresh={refresh} {...actions} />
}

interface ViewProps {
  order: OrderDetail
  refresh: ReactElement<typeof RefreshControl>
  onCancel: () => void
  onContact: () => void
  contacting: boolean
  cancelling: boolean
  onReorder: () => void
  reordering: boolean
}

/** In progress: map on top (delivery), sheet with time, code, driver, order folded. */
function LiveOrder({ order: o, refresh, onCancel, onContact, contacting, cancelling }: ViewProps) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const delivery = o.delivery_mode === 'delivery'
  const steps = customerSteps(o)
  const step = customerStep(o)
  const done = steps.indexOf(step) + 1
  const now = useMinuteTick()
  const live = orderLiveEta(o, now)
  const eta = live?.at ?? orderEta(o, now)
  const count = o.order_items.reduce((s, i) => s + i.quantity, 0)
  const spacer = <View style={{ height: insets.top + 64 }} />

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space[8] }} refreshControl={refresh}>
        {delivery ? <TrackingMap orderId={o.id} live height={insets.top + 300} flush fallback={spacer} /> : spacer}
        <View style={[styles.sheet, delivery && styles.sheetOverMap]}>
          <View style={styles.handle} />
          {/* Uber Eats-style: the step in large, the expected time under it. */}
          <Reveal style={styles.headline}>
            <Text variant="title" align="center" style={styles.stepTitle} accessibilityRole="header">{t(`mobile.orders.step_${step}`)}</Text>
            <Text variant="body" color="inkMuted" align="center">
              {o.scheduled_for && eta
                ? t('mobile.orders.planned_at', { time: clock(eta, i18n.language) })
                : eta
                  ? t(delivery ? 'mobile.orders.arrive_at' : 'mobile.orders.ready_at', { time: clock(eta, i18n.language) })
                  : o.restaurants?.name?.trim() ?? t('mobile.orders.detail_title')}
            </Text>
            {live?.late && (
              <Text variant="meta" color="accent" align="center" accessibilityLiveRegion="polite">{t('mobile.orders.late', { count: live.lateMin })}</Text>
            )}
          </Reveal>
          <View style={styles.bars} accessibilityLabel={t('mobile.orders.step_of', { step: done, total: steps.length })}>
            {steps.map((s, i) => <View key={s} style={[styles.bar, i < done ? styles.barDone : styles.barTodo]} />)}
          </View>

          {delivery && !!o.driver_id && <HandOverCode orderId={o.id} />}

          {o.driver_name ? (
            <Reveal index={1} style={styles.person}>
              <View style={styles.avatar}><Text variant="bodyStrong">{o.driver_name.trim().charAt(0).toUpperCase()}</Text></View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{o.driver_name}</Text>
                <Text variant="meta" color="inkMuted">{t('mobile.orders.your_driver')}</Text>
              </View>
              <Icon icon={Bike} size="md" color="ink" />
            </Reveal>
          ) : null}

          <Pressable onPress={() => { tapFeedback(); setOpen(v => !v) }} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.summary}>
            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={1}>{t('mobile.orders.summary_line', { name: o.restaurants?.name?.trim() ?? '—', count })}</Text>
              <Text variant="meta" color="inkMuted">{paymentLabel(o, t)} · {formatMad(o.total, i18n.language)}</Text>
            </View>
            <Text variant="label" color="inkSecondary">{open ? t('mobile.orders.hide_detail') : t('mobile.orders.show_detail')}</Text>
            <View style={open ? styles.chevronUp : undefined}><Icon icon={ChevronDown} size="sm" color="inkSecondary" /></View>
          </Pressable>
          {open && <Reveal><OrderLines order={o} withFields /></Reveal>}

          <View style={styles.row}>
            {o.restaurants?.owner_id ? (
              <QuickAction icon={MessageCircle} label={t('mobile.orders.write_table')} onPress={onContact} busy={contacting} />
            ) : null}
            <QuickAction icon={CircleHelp} label={t('mobile.orders.problem')} onPress={() => router.push({ pathname: '/contact', params: { order: o.id.slice(0, 8).toUpperCase() } })} />
          </View>

          {CANCELLABLE_ORDER_STATUSES.includes(o.status) && (
            <Button variant="quiet" label={t('mobile.orders.cancel')} loading={cancelling} onPress={onCancel} />
          )}
        </View>
      </ScrollView>
      <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={[styles.floatingBack, { top: insets.top + space[2] }]}>
        <Icon icon={ArrowLeft} size="md" color="ink" />
      </Pressable>
    </View>
  )
}

/** Delivered: rate first, then the dishes, small actions, "order again" at the bottom. */
function DeliveredOrder({ order: o, refresh, onContact, contacting, onReorder, reordering }: ViewProps) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  const name = o.restaurants?.name?.trim() ?? '—'
  const when = new Date(o.delivered_at ?? o.updated_at)
  const date = when.toLocaleDateString(locale(i18n.language), { day: 'numeric', month: 'short' })
  const rate = (n: number) => {
    tapFeedback()
    if (o.restaurants) router.push({ pathname: '/avis/ecrire', params: { id: o.restaurants.id, rating: String(n) } })
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={styles.roundBtn}>
          <Icon icon={ArrowLeft} size="md" color="ink" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content} refreshControl={refresh}>
        <Reveal style={styles.titleBlock}>
          <View style={styles.okBadge}><Text variant="label" color="success">{t('mobile.orders.delivered_at', { time: clock(when, i18n.language) })}</Text></View>
          <Text variant="display" accessibilityRole="header">{t('mobile.orders.was_it_good')}</Text>
          <Text variant="meta" color="inkMuted">{name} · {date} · {t('mobile.orders.order_number', { id: o.id.slice(0, 8).toUpperCase() })}</Text>
        </Reveal>

        {o.restaurants && (
          <Reveal index={1} style={styles.rateCard}>
            <Text variant="bodyStrong">{t('mobile.orders.rate_meal')}</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map(n => (
                <Pressable key={n} onPress={() => rate(n)} accessibilityRole="button" accessibilityLabel={t('mobile.orders.rate_stars', { count: n })} style={({ pressed }) => [styles.star, pressed && styles.starPressed]}>
                  <Icon icon={Star} size="md" color="star" fill="star" />
                </Pressable>
              ))}
            </View>
            {o.driver_id ? (
              <Pressable onPress={() => router.push(`/avis/livraison/${o.id}`)} accessibilityRole="link" hitSlop={6}>
                <Text variant="meta" color="inkSecondary">
                  {t('mobile.orders.rate_driver_q', { name: o.driver_name?.trim() || t('mobile.orders.the_driver') })} <Text variant="meta" color="accent">{t('mobile.driver_review.cta')}</Text>
                </Text>
              </Pressable>
            ) : null}
          </Reveal>
        )}

        <Reveal index={2}><OrderLines order={o} /></Reveal>

        <Reveal index={3} style={styles.row}>
          <QuickAction icon={FileText} label={t('mobile.orders.receipt_short')} onPress={() => void shareReceipt(o, t, i18n.language).catch(() => Alert.alert(t('mobile.receipt.cta'), t('mobile.receipt.error')))} />
          {o.restaurants?.owner_id ? <QuickAction icon={MessageCircle} label={t('mobile.orders.write_short')} onPress={onContact} busy={contacting} /> : null}
          <QuickAction icon={CircleHelp} label={t('mobile.orders.problem')} onPress={() => router.push({ pathname: '/contact', params: { order: o.id.slice(0, 8).toUpperCase() } })} />
        </Reveal>
      </ScrollView>
      {o.restaurants ? (
        <View style={styles.footer}>
          <Button large label={t('mobile.orders.reorder_total', { total: formatMad(o.total, i18n.language) })} loading={reordering} onPress={onReorder} />
        </View>
      ) : null}
    </SafeAreaView>
  )
}

/** Cancelled. */
function EndedOrder({ order: o, refresh, onReorder, reordering }: ViewProps) {
  const styles = useStyles()
  const { t } = useTranslation()
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.orders.detail_title')} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={refresh}>
        <View style={styles.cancelled}>
          <Icon icon={X} size="sm" color="danger" />
          <Text variant="bodyStrong" color="danger">{t('mobile.orders.cancelled_banner')}</Text>
        </View>
        <OrderLines order={o} withFields />
      </ScrollView>
      {o.restaurants ? (
        <View style={styles.footer}>
          <Button large label={t('mobile.orders.reorder')} loading={reordering} onPress={onReorder} />
        </View>
      ) : null}
    </SafeAreaView>
  )
}

/** Dishes, amounts and (optionally) the delivery and payment details. */
function OrderLines({ order: o, withFields }: { order: OrderDetail; withFields?: boolean }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  return (
    <View style={styles.lines}>
      {o.order_items.map(item => (
        <View key={item.id} style={styles.line}>
          <Text variant="bodyStrong" tabular>{item.quantity}×</Text>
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
      {withFields && (
        <View style={styles.fields}>
          {o.delivery_mode === 'delivery' && <Field label={t('mobile.orders.address')} value={o.delivery_address} />}
          <Field label={t('mobile.orders.phone')} value={o.delivery_phone} />
          <Field label={t('mobile.orders.notes')} value={o.delivery_notes} />
          <Field label={t('mobile.orders.payment')} value={paymentLabel(o, t)} />
          <Field label={t('mobile.orders.number')} value={o.id.slice(0, 8).toUpperCase()} />
        </View>
      )}
    </View>
  )
}

function QuickAction({ icon, label, onPress, busy }: { icon: typeof Star; label: string; onPress: () => void; busy?: boolean }) {
  const styles = useStyles()
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityState={{ busy: !!busy }} style={({ pressed }) => [styles.quick, (pressed || busy) && styles.quickPressed]}>
      <Icon icon={icon} size="md" color="ink" />
      <Text variant="label" align="center" numberOfLines={1}>{label}</Text>
    </Pressable>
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

/** The 4-digit code the customer gives the driver at the door (only once a driver has the order). */
function HandOverCode({ orderId }: { orderId: string }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const code = useDeliveryCode(orderId, true)
  if (!code.data) return null
  return (
    <Reveal style={styles.codeCard}>
      <View style={styles.flex} accessible accessibilityLabel={`${t('mobile.orders.code_title')} ${code.data.split('').join(' ')}`}>
        <Text variant="bodyStrong" style={styles.codeTitle}>{t('mobile.orders.code_title')}</Text>
        <Text variant="caption" style={styles.codeHint}>{t('mobile.orders.code_hint')}</Text>
      </View>
      <View style={styles.digits} accessible={false}>
        {code.data.split('').map((d, i) => (
          <View key={i} style={styles.digit}><Text variant="title" tabular style={styles.code}>{d}</Text></View>
        ))}
      </View>
    </Reveal>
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
  flex: { flex: 1, gap: 2 },
  sheet: { backgroundColor: colors.background, paddingHorizontal: layout.gutter, paddingTop: space[2], gap: space[4] },
  sheetOverMap: { marginTop: -radii.sheet, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, ...shadowSoft },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: space[1] },
  headline: { gap: 4, marginTop: space[1] },
  stepTitle: { fontSize: 26, lineHeight: 31 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  barDone: { backgroundColor: colors.action },
  barTodo: { backgroundColor: colors.surface },
  // Hand-over code: deep green block, digits on black tiles (same in both themes).
  codeCard: { flexDirection: 'row', alignItems: 'center', gap: space[3], backgroundColor: '#0f3b2e', borderRadius: radii.sm, paddingHorizontal: 14, paddingVertical: space[3] },
  codeTitle: { color: '#ffffff' },
  codeHint: { color: '#b9d3c8' },
  digits: { flexDirection: 'row', gap: 4 },
  digit: { width: 32, height: 40, borderRadius: 4, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' },
  code: { color: '#ffffff' },
  person: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[3], borderTopWidth: 1, borderTopColor: colors.line, minHeight: 56 },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  row: { flexDirection: 'row', gap: space[2] },
  quick: { flex: 1, minHeight: 76, borderRadius: radii.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: space[1], paddingHorizontal: space[2] },
  quickPressed: { backgroundColor: colors.surfacePressed },
  floatingBack: { position: 'absolute', left: layout.gutter, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center', ...shadowSoft },
  topBar: { paddingHorizontal: layout.gutter, paddingTop: space[2] },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[8], gap: space[5] },
  titleBlock: { gap: space[1] },
  okBadge: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  rateCard: { backgroundColor: colors.surface, borderRadius: radii.sm, padding: space[4], gap: space[3] },
  stars: { flexDirection: 'row', justifyContent: 'space-between' },
  star: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  starPressed: { transform: [{ scale: 0.92 }] },
  lines: { gap: space[3] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  divider: { height: 1, backgroundColor: colors.line },
  amount: { flexDirection: 'row', justifyContent: 'space-between' },
  fields: { gap: space[3], marginTop: space[2] },
  field: { gap: 2 },
  cancelled: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderRadius: radii.md, padding: space[3], backgroundColor: colors.surface },
  footer: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[2], borderTopWidth: 1, borderTopColor: colors.line },
}))
