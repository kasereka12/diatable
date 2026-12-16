import { Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { cartLineId, customerFees, DEFAULT_DELIVERY_PRICING, deliverySlotAt, fetchDeliveryPricing, fetchDeliveryTimeSlots, minimumDeliveryFee, optionsLabel, queryKeys } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useCart } from '@/cart/CartProvider'
import { tapFeedback } from '@/lib/haptics'
import { goBack } from '@/lib/navigation'
import { supabase } from '@/lib/supabase'
import { makeStyles, layout, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Minus, Plus, ShoppingBag, Trash2, X } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'

/**
 * Cart (modal): white cards on a soft grey ground. The table, the dishes
 * with large steppers, delivery or pickup, then a ticket-like summary. The
 * fees follow create-order's rule (customerFees, as on /commander). Without
 * an address the delivery is counted at the customer cap, so the estimate
 * never shows less than what the checkout will ask; the exact amount comes
 * with the address on /commander.
 */
export default function CartScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { model, totals, setQuantity, setDeliveryMode, clear } = useCart()
  const { session } = useSession()
  const items = model.cart.items
  const pickup = model.deliveryMode === 'pickup'

  const pricing = useQuery({ queryKey: queryKeys.deliveryPricing(), queryFn: () => fetchDeliveryPricing(supabase), staleTime: 30 * 60 * 1000 })
  const slots = useQuery({ queryKey: queryKeys.deliveryTimeSlots(), queryFn: () => fetchDeliveryTimeSlots(supabase), staleTime: 30 * 60 * 1000 })
  const rules = pricing.data ?? DEFAULT_DELIVERY_PRICING
  const minFee = minimumDeliveryFee(rules, deliverySlotAt(slots.data ?? [])?.multiplier ?? 1)
  const capFee = rules.customerDeliveryFee
  const fees = customerFees(rules, capFee, totals.subtotal, pickup)
  const estimate = totals.subtotal + fees.delivery + fees.service
  const change = (line: string, quantity: number) => { tapFeedback(); setQuantity(line, quantity) }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header" style={styles.flex}>{t('mobile.cart.title')}</Text>
        <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10} style={styles.close}>
          <Icon icon={X} size="md" color="ink" />
        </Pressable>
      </View>

      {items.length === 0 ? (
        <Reveal style={styles.empty}>
          <View style={styles.emptyBadge}><Icon icon={ShoppingBag} size="lg" color="inkSecondary" /></View>
          <Text variant="title" align="center">{t('mobile.cart.empty_title')}</Text>
          <Text variant="body" color="inkMuted" align="center">{t('mobile.cart.empty_body')}</Text>
          <Button block={false} label={t('mobile.cart.browse')} onPress={() => router.dismissTo('/')} />
        </Reveal>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <Reveal style={styles.card}>
              <View style={styles.table}>
                <View style={styles.tableMark}><Text variant="bodyStrong" color="accent">{model.cart.restaurantName?.trim().charAt(0).toUpperCase()}</Text></View>
                <Text variant="name" numberOfLines={1} style={styles.flex}>{model.cart.restaurantName}</Text>
                <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel={t('mobile.cart.clear')} hitSlop={8} style={styles.trash}>
                  <Icon icon={Trash2} size="sm" color="inkMuted" />
                </Pressable>
              </View>
              {items.map(item => {
                const line = cartLineId(item)
                return (
                  <Reveal key={line} style={styles.line}>
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{item.name}</Text>
                      {item.options?.length ? <Text variant="meta" color="inkMuted">{optionsLabel(item.options)}</Text> : null}
                      <Text variant="bodyStrong" tabular style={styles.linePrice}>{item.price * item.quantity} MAD</Text>
                    </View>
                    <View style={styles.stepper}>
                      <Pressable onPress={() => change(line, item.quantity - 1)} accessibilityRole="button" accessibilityLabel={t('mobile.cart.decrease', { name: item.name })} style={styles.stepBtn}>
                        <Icon icon={Minus} size={18} color="ink" />
                      </Pressable>
                      <Text variant="bodyStrong" tabular style={styles.qty}>{item.quantity}</Text>
                      <Pressable onPress={() => change(line, item.quantity + 1)} accessibilityRole="button" accessibilityLabel={t('mobile.cart.increase', { name: item.name })} style={styles.stepBtn}>
                        <Icon icon={Plus} size={18} color="ink" />
                      </Pressable>
                    </View>
                  </Reveal>
                )
              })}
            </Reveal>

            <Reveal index={1} style={styles.card}>
              <Segmented
                options={[{ value: 'delivery', label: t('mobile.restaurant.delivery') }, { value: 'pickup', label: t('mobile.restaurant.pickup') }]}
                value={model.deliveryMode}
                onChange={setDeliveryMode}
              />
            </Reveal>

            <Reveal index={2} style={[styles.card, styles.ticket]}>
              <Row label={t('mobile.cart.subtotal')} value={`${totals.subtotal} MAD`} />
              <Row label={t('mobile.cart.delivery_fee')} value={pickup ? '0 MAD' : minFee < capFee ? t('mobile.cart.fee_range', { min: minFee, max: capFee }) : `${capFee} MAD`} />
              {fees.service > 0 && <Row label={t('mobile.checkout.service_fee')} value={`${fees.service} MAD`} />}
              <View style={styles.dashed} />
              <View style={styles.totalRow}>
                <Text variant="name">{t('mobile.cart.total_estimate')}</Text>
                <Text variant="display" tabular style={styles.total}>{estimate} MAD</Text>
              </View>
              {!pickup && <Text variant="caption" color="inkMuted">{t('mobile.cart.exact_with_address')}</Text>}
            </Reveal>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              large
              label={session ? t('mobile.cart.to_checkout') : t('mobile.cart.checkout')}
              onPress={() => router.push(session ? '/commander' : '/connexion')}
            />
            {!session && <Text variant="caption" color="inkMuted" align="center">{t('mobile.checkout.sign_in_needed')}</Text>}
          </View>
        </>
      )}
    </SafeAreaView>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <Text variant="body" color="inkSecondary">{label}</Text>
      <Text variant="bodyStrong" color="inkSecondary" tabular>{value}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: layout.gutter, paddingTop: space[4], paddingBottom: space[3] },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: layout.gutter, paddingBottom: space[6], gap: space[3] },
  card: { backgroundColor: colors.background, borderRadius: radii.lg + 4, paddingHorizontal: space[4], paddingVertical: space[2] },
  table: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  tableMark: { width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  trash: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: 1, borderBottomColor: colors.line },
  linePrice: { marginTop: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.pill, height: 44 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 20, textAlign: 'center' },
  ticket: { paddingVertical: space[4], gap: space[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dashed: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.line, marginVertical: space[1] },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  total: { fontSize: 24, lineHeight: 30 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[2], gap: space[2], backgroundColor: colors.background, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8] },
  emptyBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
}))

