import { useMemo, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { Redirect, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DEFAULT_CITY,
  DEFAULT_DELIVERY_PRICING,
  deliverySlotAt,
  estimateDelivery,
  fetchDeliveryPricing,
  deliverySlots,
  fetchCartPrepWindow,
  getEffectivelyOpen,
  previewPromo,
  fetchDeliveryTimeSlots,
  minimumDeliveryFee,
  customerFees,
  fetchRestaurantListing,
  queryKeys,
  shiftWindow,
  type Order,
} from '@diatable/core'
import { toMoroccanE164 } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { useCart } from '@/cart/CartProvider'
import { CheckoutError, placeOrder, requestPaymentUrl, waitForPayment } from '@/features/checkout/checkoutApi'
import { useAddresses } from '@/features/addresses/useAddresses'
import { CARD_PAYMENT_ENABLED } from '@/features/checkout/paymentConfig'
import { useDeliveryAddress } from '@/features/checkout/useDeliveryAddress'
import { WhenPicker, type When } from '@/features/checkout/WhenPicker'
import { SaveAddressSheet } from '@/features/checkout/SaveAddressSheet'
import { PromoSheet } from '@/features/checkout/PromoSheet'
import { supabase } from '@/lib/supabase'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bookmark, Check, ChevronRight, CreditCard, MapPin, Tag, X } from '@/ui/icons'
import { ListSection } from '@/ui/ListRow'
import { PhoneField } from '@/ui/PhoneField'
import { ScreenHeader } from '@/ui/ScreenHeader'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'
import { TextField } from '@/ui/TextField'
import { tapFeedback } from '@/lib/haptics'
import { showToast } from '@/ui/Toast'
import { LegalConsent } from '@/features/legal/LegalConsent'

type Payment = 'cash_on_delivery' | 'card'
type Stage = { kind: 'form' } | { kind: 'paying'; order: Order } | { kind: 'not_paid'; order: Order } | { kind: 'done' }

/**
 * Checkout: delivery or pickup, located address in Casablanca (position or
 * typed + geocoded), contact, payment (cash or card via YouCan Pay), fee
 * estimate. The order is created by create-order, which recomputes every
 * amount; card payments are confirmed by the webhook before the cart is
 * emptied.
 */
export default function CheckoutScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { session, profile } = useSession()
  const cart = useCart()
  const delivery = useDeliveryAddress()

  const sessionPhone = session?.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : ''
  const [name, setName] = useState(profile?.full_name ?? '')
  const [phone, setPhone] = useState(sessionPhone.replace(/^\+212/, '0'))
  const [notes, setNotes] = useState('')
  const [payment, setPayment] = useState<Payment>('cash_on_delivery')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>({ kind: 'form' })
  const { addresses, save: saveAddress } = useAddresses()
  const [saveOpen, setSaveOpen] = useState(false)
  const [promoOpen, setPromoOpen] = useState(false)
  const [promoCode, setPromoCode] = useState<string | null>(null)
  const [when, setWhen] = useState<When>('now')
  const [slotDay, setSlotDay] = useState<0 | 1>(0)
  const [slotIso, setSlotIso] = useState<string | null>(null)

  const restaurantId = cart.model.cart.restaurantId
  const restaurant = useQuery({
    queryKey: queryKeys.vendeurListing(restaurantId),
    queryFn: () => fetchRestaurantListing(supabase, restaurantId as string),
    enabled: !!restaurantId,
  })
  const pricing = useQuery({ queryKey: queryKeys.deliveryPricing(), queryFn: () => fetchDeliveryPricing(supabase), staleTime: 30 * 60 * 1000 })
  const timeSlots = useQuery({ queryKey: queryKeys.deliveryTimeSlots(), queryFn: () => fetchDeliveryTimeSlots(supabase), staleTime: 30 * 60 * 1000 })
  // Preparation window of the cart: its slowest dish, as entered by the vendor.
  const cartItemIds = cart.model.cart.items.map(i => i.menuItemId).sort()
  const prep = useQuery({
    queryKey: ['cartPrepWindow', cartItemIds],
    queryFn: () => fetchCartPrepWindow(supabase, cartItemIds),
    enabled: cartItemIds.length > 0,
  })

  const isPickup = cart.model.deliveryMode === 'pickup'
  const r = restaurant.data
  const restaurantCoords = r?.latitude != null && r?.longitude != null ? { lat: r.latitude, lng: r.longitude } : null
  // Time-of-day surcharge in force now (Casablanca time), same rule as create-order.
  const slot = deliverySlotAt(timeSlots.data ?? [])
  const multiplier = slot?.multiplier ?? 1
  const estimate = !isPickup && pricing.data && restaurantCoords && delivery.address.coords
    ? estimateDelivery(pricing.data, restaurantCoords, delivery.address.coords, multiplier)
    : null
  const subtotal = cart.totals.subtotal
  // The customer pays a capped delivery fee plus a service fee (create-order's rule).
  const fees = !isPickup && estimate && pricing.data ? customerFees(pricing.data, estimate.fee, subtotal) : null
  const fee = isPickup ? 0 : fees?.delivery ?? null
  const serviceFee = fees?.service ?? 0
  // Promo code: checked for this cart and fee (create-order applies the same rule).
  const promo = useQuery({
    queryKey: ['promoPreview', promoCode, restaurantId, subtotal, fee ?? 0],
    queryFn: () => previewPromo(supabase, { code: promoCode as string, restaurantId: restaurantId as string, subtotal, deliveryFee: fee ?? 0 }),
    enabled: !!promoCode && !!restaurantId && !!session,
  })
  const discount = promo.data?.ok ? promo.data.discount : 0
  const total = Math.max(0, Math.round((subtotal + (fee ?? 0) + serviceFee - discount) * 100) / 100)
  const savedAddresses = addresses.data ?? []
  // Order for later: slots inside the opening hours, far enough for the kitchen and the ride.
  const closedNow = getEffectivelyOpen(r) === false
  const leadMin = (prep.data?.max ?? r?.prep_time_max ?? 30) + (isPickup ? 0 : estimate?.travelMin ?? 15)
  const slots = useMemo(() => deliverySlots(r?.hours, leadMin), [r?.hours, leadMin])
  const later = when === 'later' || closedNow
  const alreadySaved = savedAddresses.some(a => a.address.trim() === delivery.address.text.trim())

  if (!session) return <Redirect href="/connexion" />
  if (!restaurantId || cart.model.cart.items.length === 0) {
    if (stage.kind === 'form') return <Redirect href="/" />
  }

  // Leave first, then empty the cart: an empty cart on this screen would otherwise redirect Home.
  const finish = async (orderId?: string) => {
    setStage({ kind: 'done' })
    await queryClient.invalidateQueries({ queryKey: queryKeys.myOrders(session.user.id) })
    router.dismissAll()
    if (orderId) router.replace(`/commande-envoyee/${orderId}`)
    else router.navigate('/commandes')
    cart.clear()
  }

  /** User message; in development the server's answer is appended to help diagnose. */
  const messageFor = (e: unknown) => {
    const key = e instanceof CheckoutError ? e.messageKey : 'err_generic'
    const detail = e instanceof CheckoutError ? e.detail : e instanceof Error ? e.message : undefined
    return t(`mobile.checkout.${key}`) + (__DEV__ && detail ? `
(${detail})` : '')
  }

  async function pay(order: Order) {
    setStage({ kind: 'paying', order })
    try {
      const url = await requestPaymentUrl(order.id)
      await WebBrowser.openBrowserAsync(url)
      const paid = await waitForPayment(order.id)
      if (paid) await finish(order.id)
      else setStage({ kind: 'not_paid', order })
    } catch (e) {
      setError(messageFor(e))
      setStage({ kind: 'not_paid', order })
    }
  }

  async function submit() {
    setError(null)
    if (!name.trim()) return setError(t('mobile.checkout.err_name'))
    const e164 = toMoroccanE164(phone)
    if (!e164) return setError(t('mobile.checkout.err_phone'))

    setBusy(true)
    try {
      let located = delivery.address
      if (!isPickup) {
        located = await delivery.resolve()
        if (!located.coords) return setError(t('mobile.checkout.not_located'))
      }
      const order = await placeOrder({
        restaurantId: restaurantId as string,
        items: cart.model.cart.items,
        deliveryMode: cart.model.deliveryMode,
        paymentMethod: CARD_PAYMENT_ENABLED ? payment : 'cash_on_delivery',
        address: located.text,
        notes,
        phone: e164,
        name: name.trim(),
        zone: located.zone,
        coords: located.coords,
        promoCode: promo.data?.ok ? promo.data.code : null,
        scheduledFor: later ? slotIso : null,
      })
      if (CARD_PAYMENT_ENABLED && payment === 'card') await pay(order)
      else await finish(order.id)
    } catch (e) {
      if (e instanceof CheckoutError && e.messageKey === 'sign_in_needed') router.push('/connexion')
      setError(messageFor(e))
    } finally {
      setBusy(false)
    }
  }

  // Card payment: waiting for the webhook / payment not confirmed.
  if (stage.kind !== 'form') {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <View style={styles.center}>
          {stage.kind === 'done' ? (
            <ActivityIndicator color={colors.accent} size="large" />
          ) : stage.kind === 'paying' ? (
            <>
              <ActivityIndicator color={colors.accent} size="large" />
              <Text variant="title" align="center">{t('mobile.checkout.paying_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{t('mobile.checkout.verifying')}</Text>
            </>
          ) : (
            <>
              <Text variant="title" align="center">{t('mobile.checkout.not_paid_title')}</Text>
              <Text variant="body" color="inkMuted" align="center">{error ?? t('mobile.checkout.not_paid_body')}</Text>
              <Button block={false} label={t('mobile.checkout.retry_payment')} onPress={() => { setError(null); void pay(stage.order) }} />
              <Button variant="quiet" block={false} label={t('mobile.checkout.see_orders')} onPress={() => void finish()} />
            </>
          )}
        </View>
      </SafeAreaView>
    )
  }

  const outside = !isPickup && delivery.inArea === false

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScreenHeader title={t('mobile.checkout.title')} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text variant="meta" color="inkMuted">{t('mobile.checkout.from', { name: cart.model.cart.restaurantName })}</Text>

          <Segmented
            options={[{ value: 'delivery', label: t('mobile.restaurant.delivery') }, { value: 'pickup', label: t('mobile.restaurant.pickup') }]}
            value={cart.model.deliveryMode}
            onChange={cart.setDeliveryMode}
          />

          <WhenPicker
            when={later ? 'later' : 'now'}
            onWhen={setWhen}
            slots={slots}
            day={slotDay}
            onDay={d => { setSlotDay(d); setSlotIso(null) }}
            slot={slotIso}
            onSlot={setSlotIso}
            closedNow={closedNow}
          />

          {!isPickup && (
            <View style={styles.block}>
              <Text variant="title">{t('mobile.checkout.address')}</Text>
              {savedAddresses.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {savedAddresses.map(a => {
                    const on = a.address.trim() === delivery.address.text.trim()
                    return (
                      <Pressable
                        key={a.id}
                        onPress={() => delivery.choose({ text: a.address, coords: a.latitude != null && a.longitude != null ? { lat: Number(a.latitude), lng: Number(a.longitude) } : null, zone: a.zone })}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        style={[styles.chip, on && styles.chipOn]}
                      >
                        <Icon icon={MapPin} size={14} color={on ? 'onAccent' : 'inkSecondary'} />
                        <Text variant="label" color={on ? 'onAccent' : 'ink'}>{a.label}</Text>
                      </Pressable>
                    )
                  })}
                </ScrollView>
              )}
              <Button
                variant="secondary"
                icon={MapPin}
                label={delivery.locating ? t('mobile.checkout.locating') : t('mobile.checkout.use_location')}
                loading={delivery.locating}
                onPress={() => void delivery.locateMe()}
              />
              <TextField
                label={t('mobile.checkout.address_label')}
                placeholder={t('mobile.checkout.address_placeholder')}
                value={delivery.address.text}
                onChangeText={delivery.setText}
                autoComplete="street-address"
                textContentType="fullStreetAddress"
              />
              {delivery.address.coords && !outside && estimate && (
                <View style={styles.inline}>
                  <Icon icon={Check} size="sm" color="success" />
                  <Text variant="meta" color="success">{t('mobile.checkout.located', { distance: estimate.distanceKm.toFixed(1) })}</Text>
                </View>
              )}
              {session && delivery.address.coords && !alreadySaved && !outside && (
                <Pressable onPress={() => setSaveOpen(true)} accessibilityRole="button" style={({ pressed }) => [styles.saveRow, pressed && styles.pressed]}>
                  <Icon icon={Bookmark} size="sm" color="accent" />
                  <Text variant="bodyStrong" color="accent" style={styles.flex}>{t('mobile.addresses.save_this')}</Text>
                  <Icon icon={ChevronRight} size="sm" color="inkMuted" />
                </Pressable>
              )}
              {delivery.searching && !delivery.address.coords && (
                <Text variant="meta" color="inkMuted">{t('mobile.checkout.searching')}</Text>
              )}
              {outside && <Text variant="meta" color="danger">{t('mobile.checkout.outside_zone', { city: DEFAULT_CITY })}</Text>}
              <TextField
                label={t('mobile.checkout.notes_label')}
                placeholder={t('mobile.checkout.notes_placeholder')}
                value={notes}
                onChangeText={setNotes}
              />
            </View>
          )}

          <View style={styles.block}>
            <Text variant="title">{t('mobile.checkout.contact')}</Text>
            <TextField label={t('mobile.checkout.name_label')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" autoCapitalize="words" />
            <PhoneField label={t('mobile.checkout.phone_label')} placeholder="6 12 34 56 78" value={phone} onChangeText={setPhone} />
          </View>

          <View style={styles.block}>
            <Text variant="title">{t('mobile.checkout.payment')}</Text>
            <ListSection>
              <PaymentOption
                selected={payment === 'cash_on_delivery'}
                title={isPickup ? t('mobile.checkout.cash_pickup') : t('mobile.checkout.cash')}
                onPress={() => setPayment('cash_on_delivery')}
              />
              {CARD_PAYMENT_ENABLED && (
                <>
                  <View style={styles.divider} />
                  <PaymentOption
                    selected={payment === 'card'}
                    title={t('mobile.checkout.card')}
                    subtitle={t('mobile.checkout.card_hint')}
                    icon
                    onPress={() => setPayment('card')}
                  />
                </>
              )}
            </ListSection>
            {!CARD_PAYMENT_ENABLED && (
              <Text variant="caption" color="inkMuted">{t('mobile.checkout.card_soon')}</Text>
            )}
          </View>

          {promoCode && promo.data?.ok ? (
            <View style={styles.promoApplied}>
              <Icon icon={Tag} size="sm" color="success" />
              <Text variant="bodyStrong" color="success" style={styles.flex}>{t('mobile.checkout.promo_applied', { code: promo.data.code, amount: promo.data.discount })}</Text>
              <Pressable onPress={() => setPromoCode(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('mobile.checkout.promo_remove')}>
                <Icon icon={X} size="sm" color="inkSecondary" />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => (session ? setPromoOpen(true) : router.push('/connexion'))}
              accessibilityRole="button"
              style={({ pressed }) => [styles.promoRow, pressed && styles.pressed]}
            >
              <Icon icon={Tag} size="sm" color="ink" />
              <Text variant="bodyStrong" style={styles.flex}>{t('mobile.checkout.promo_have')}</Text>
              <Icon icon={ChevronRight} size="sm" color="inkMuted" />
            </Pressable>
          )}

          <View style={styles.summary}>
            <Text variant="title">{t('mobile.checkout.summary')}</Text>
            <Row label={t('mobile.checkout.subtotal')} value={`${subtotal} MAD`} />
            <Row
              label={t('mobile.checkout.delivery_fee')}
              value={isPickup ? '0 MAD' : fee != null ? `${fee} MAD` : t('mobile.checkout.fee_from', { fee: minimumDeliveryFee(pricing.data ?? DEFAULT_DELIVERY_PRICING, multiplier) })}
              muted={!isPickup && fee == null}
            />
            {serviceFee > 0 && <Row label={t('mobile.checkout.service_fee')} value={`${serviceFee} MAD`} />}
            {discount > 0 && <Row label={t('mobile.checkout.discount')} value={`-${discount} MAD`} />}
            {!isPickup && slot && serviceFee > 0 && (
              <Text variant="caption" color="accent">{t('mobile.checkout.surge', { label: slot.label, percent: Math.round((multiplier - 1) * 100) })}</Text>
            )}
            {prep.data && (isPickup || estimate) && (
              <Text variant="caption" color="inkMuted" tabular>
                {isPickup
                  ? t('mobile.checkout.eta_pickup', prep.data)
                  : t('mobile.checkout.eta', shiftWindow(prep.data, estimate?.travelMin ?? 0))}
              </Text>
            )}
            <View style={styles.totalRow}>
              <Text variant="bodyStrong">{t('mobile.checkout.total')}</Text>
              <Text variant="title" tabular>{total} MAD</Text>
            </View>
            <Text variant="caption" color="inkMuted">{t('mobile.checkout.fee_note')}</Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {error && <Text variant="meta" color="danger" accessibilityLiveRegion="polite">{error}</Text>}
          <Button
            large
            label={busy ? t('mobile.checkout.placing') : t('mobile.checkout.place', { total })}
            loading={busy}
            disabled={outside || (later && !slotIso)}
            onPress={() => void submit()}
          />
          <LegalConsent kind="order" />
        </View>
      </KeyboardAvoidingView>

      <SaveAddressSheet
        key={saveOpen ? 'save-open' : 'save-closed'}
        visible={saveOpen}
        address={delivery.address.text}
        firstOne={savedAddresses.length === 0}
        saving={saveAddress.isPending}
        onClose={() => setSaveOpen(false)}
        onSave={label => {
          const coords = delivery.address.coords
          saveAddress.mutate(
            { label, address: delivery.address.text.trim(), latitude: coords?.lat ?? null, longitude: coords?.lng ?? null, zone: delivery.address.zone },
            {
              onSuccess: () => { setSaveOpen(false); tapFeedback(); showToast({ text: t('mobile.toast.address_saved') }) },
              onError: () => { setSaveOpen(false); setError(t('mobile.addresses.save_error')) },
            },
          )
        }}
      />
      <PromoSheet
        key={promoOpen ? 'promo-open' : 'promo-closed'}
        visible={promoOpen}
        checking={!!promoCode && promo.isFetching}
        applied={!!promoCode && !!promo.data?.ok}
        error={promoCode && promo.data && !promo.data.ok ? t(`mobile.checkout.promo_${promo.data.reason}`) : promoCode && promo.isError ? t('mobile.checkout.promo_invalid') : null}
        onClose={() => { setPromoOpen(false); if (!promo.data?.ok) setPromoCode(null) }}
        onApply={code => setPromoCode(code.toUpperCase())}
      />
    </SafeAreaView>
  )
}

function PaymentOption({ selected, title, subtitle, icon, onPress }: { selected: boolean; title: string; subtitle?: string; icon?: boolean; onPress: () => void }) {
  const styles = useStyles()
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} style={styles.option}>
      <View style={[styles.radio, selected && styles.radioOn]}>{selected && <View style={styles.radioDot} />}</View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? <Text variant="meta" color="inkMuted">{subtitle}</Text> : null}
      </View>
      {icon && <Icon icon={CreditCard} size="md" color="inkSecondary" />}
    </Pressable>
  )
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <Text variant="body" color="inkSecondary">{label}</Text>
      <Text variant={muted ? 'meta' : 'bodyStrong'} color={muted ? 'inkMuted' : 'ink'} tabular>{value}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  chips: { gap: space[2], paddingVertical: 2 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space[3], height: 36, borderRadius: radii.pill, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
  promoRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radii.md, backgroundColor: colors.surface, paddingHorizontal: space[4], minHeight: 54 },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space[3], minHeight: 48 },
  pressed: { opacity: 0.7 },
  promoApplied: { flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[3], borderRadius: radii.md, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[2], paddingBottom: space[8], gap: space[6] },
  block: { gap: space[3] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  option: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], minHeight: 56 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.inkMuted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  divider: { height: 1, backgroundColor: colors.line, marginStart: space[4] },
  summary: { gap: space[2], padding: space[4], borderRadius: radii.lg, backgroundColor: colors.surface },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space[2], paddingTop: space[3], borderTopWidth: 1, borderTopColor: colors.line },
  footer: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[2], gap: space[2], borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[4], paddingHorizontal: space[8] },
}))
