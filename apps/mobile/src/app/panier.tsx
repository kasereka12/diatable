import { Alert, Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { cartLineId, customerFees, DEFAULT_DELIVERY_PRICING, deliverySlotAt, dishPrice, fetchDeliveryPricing, fetchDeliveryTimeSlots, getEffectivelyOpen, minimumDeliveryFee, optionsLabel, queryKeys, sortOptionGroups } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useCart } from '@/cart/CartProvider'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { useRestaurant } from '@/features/restaurants/useRestaurant'
import { tapFeedback } from '@/lib/haptics'
import { goBack } from '@/lib/navigation'
import { supabase } from '@/lib/supabase'
import { makeStyles, layout, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Info, Minus, Plus, ShoppingBag, Trash2, X } from '@/ui/icons'
import { Reveal } from '@/ui/Reveal'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'

/**
 * Cart (modal, Uber Eats-style, validated 2026-12-16): the table's name on
 * top, dishes with their photo and a pill stepper, "Ajouter des articles",
 * "Encore faim ?" with other dishes of the same table, delivery or pickup,
 * then the summary and a black button. The fees follow create-order's rule
 * (customerFees, as on /commander). Without an address the delivery is
 * counted at the customer cap, so the estimate never shows less than what
 * the checkout will ask; the exact amount comes with the address.
 */
export default function CartScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { model, totals, add, setQuantity, setDeliveryMode, clear, quantityOf } = useCart()
  const { session } = useSession()
  const items = model.cart.items
  const pickup = model.deliveryMode === 'pickup'
  const restaurantId = model.cart.restaurantId ?? ''

  const pricing = useQuery({ queryKey: queryKeys.deliveryPricing(), queryFn: () => fetchDeliveryPricing(supabase), staleTime: 30 * 60 * 1000 })
  const slots = useQuery({ queryKey: queryKeys.deliveryTimeSlots(), queryFn: () => fetchDeliveryTimeSlots(supabase), staleTime: 30 * 60 * 1000 })
  const rules = pricing.data ?? DEFAULT_DELIVERY_PRICING
  const minFee = minimumDeliveryFee(rules, deliverySlotAt(slots.data ?? [])?.multiplier ?? 1)
  const capFee = rules.customerDeliveryFee
  const fees = customerFees(rules, capFee, totals.subtotal, pickup)
  const estimate = totals.subtotal + fees.delivery + fees.service
  const change = (line: string, quantity: number) => { tapFeedback(); setQuantity(line, quantity) }

  // The table's menu (usually cached from its page): photos for the lines
  // and "Encore faim ?" suggestions. Only dishes that can be added in one
  // tap: no options, no weekly day, no daily portion limit, table open.
  const { restaurant, sections } = useRestaurant(restaurantId)
  const menu = sections.flatMap(s => s.items)
  const photoOf = (menuItemId: string) => menu.find(m => m.id === menuItemId)?.image_url ?? null
  const open = restaurant ? getEffectivelyOpen(restaurant) !== false : false
  const suggestions = open
    ? menu.filter(m => quantityOf(m.id) === 0 && sortOptionGroups(m.menu_option_groups).length === 0 && m.weekly_day == null && m.daily_portions == null).slice(0, 8)
    : []

  const deliveryLabel = pickup ? '0 MAD' : minFee < capFee ? t('mobile.cart.fee_range', { min: minFee, max: capFee }) : `${capFee} MAD`
  const backToTable = () => (restaurantId ? router.dismissTo(`/restaurant/${restaurantId}`) : router.dismissTo('/'))

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10} style={styles.headerBtn}>
          <Icon icon={X} size="md" color="ink" />
        </Pressable>
        <Text variant="nameSmall" numberOfLines={1} align="center" accessibilityRole="header" style={styles.flex}>
          {items.length ? model.cart.restaurantName : t('mobile.cart.title')}
        </Text>
        {items.length ? (
          <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel={t('mobile.cart.clear')} hitSlop={8} style={styles.headerBtn}>
            <Icon icon={Trash2} size="sm" color="inkMuted" />
          </Pressable>
        ) : <View style={styles.headerBtn} />}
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
            <View style={styles.pad}>
              {items.map((item, i) => {
                const line = cartLineId(item)
                return (
                  <Reveal key={line} style={[styles.line, i > 0 && styles.lineBorder]}>
                    <RestaurantPhoto uri={photoOf(item.menuItemId)} name={item.name} style={styles.thumb} initialSize={20} />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong" numberOfLines={2}>{item.name}</Text>
                      {item.options?.length ? <Text variant="meta" color="inkMuted" numberOfLines={2}>{optionsLabel(item.options)}</Text> : null}
                      <Text variant="body" tabular style={styles.linePrice}>{item.price * item.quantity} MAD</Text>
                    </View>
                    <View style={styles.stepper}>
                      <Pressable onPress={() => change(line, item.quantity - 1)} accessibilityRole="button" accessibilityLabel={item.quantity === 1 ? t('mobile.cart.remove', { name: item.name }) : t('mobile.cart.decrease', { name: item.name })} style={styles.stepBtn}>
                        <Icon icon={item.quantity === 1 ? Trash2 : Minus} size={16} color="ink" />
                      </Pressable>
                      <Text variant="label" tabular style={styles.qty}>{item.quantity}</Text>
                      <Pressable onPress={() => change(line, item.quantity + 1)} accessibilityRole="button" accessibilityLabel={t('mobile.cart.increase', { name: item.name })} style={styles.stepBtn}>
                        <Icon icon={Plus} size={16} color="ink" />
                      </Pressable>
                    </View>
                  </Reveal>
                )
              })}
              <View style={styles.addMoreRow}>
                <Pressable onPress={backToTable} accessibilityRole="button" style={({ pressed }) => [styles.addMore, pressed && styles.pressed]}>
                  <Icon icon={Plus} size={16} color="ink" />
                  <Text variant="label">{t('mobile.cart.add_more')}</Text>
                </Pressable>
              </View>
            </View>

            {suggestions.length > 0 && (
              <>
                <View style={styles.band} />
                <Text variant="title" style={[styles.pad, styles.sectionTitle]}>{t('mobile.cart.still_hungry')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions}>
                  {suggestions.map(m => (
                    <View key={m.id} style={styles.suggestion}>
                      <RestaurantPhoto uri={m.image_url} name={m.name} style={styles.suggestionPhoto} initialSize={18} />
                      <View style={styles.flex}>
                        <Text variant="label" numberOfLines={1}>{m.name}</Text>
                        <Text variant="meta" color="inkMuted" tabular>{dishPrice(m)} MAD</Text>
                      </View>
                      <Pressable
                        onPress={() => { tapFeedback(); add({ id: restaurantId, name: model.cart.restaurantName }, { menuItemId: m.id, name: m.name, price: dishPrice(m) }) }}
                        accessibilityRole="button"
                        accessibilityLabel={t('mobile.restaurant.add_a11y', { name: m.name, price: dishPrice(m) })}
                        hitSlop={6}
                        style={styles.suggestionAdd}
                      >
                        <Icon icon={Plus} size={16} color="ink" />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </>
            )}

            <View style={styles.band} />
            <View style={[styles.pad, styles.mode]}>
              <Segmented
                options={[{ value: 'delivery', label: t('mobile.restaurant.delivery') }, { value: 'pickup', label: t('mobile.restaurant.pickup') }]}
                value={model.deliveryMode}
                onChange={setDeliveryMode}
              />
            </View>

            <View style={[styles.pad, styles.summary]}>
              <Row label={t('mobile.cart.subtotal')} value={`${totals.subtotal} MAD`} strong />
              <Row
                label={t('mobile.cart.delivery_fee')}
                value={deliveryLabel}
                onInfo={pickup ? undefined : () => Alert.alert(t('mobile.cart.delivery_fee'), t('mobile.cart.delivery_fee_info', { max: capFee }))}
              />
              {fees.service > 0 && <Row label={t('mobile.checkout.service_fee')} value={`${fees.service} MAD`} />}
              <View style={styles.totalRow}>
                <Text variant="name">{t('mobile.cart.total_estimate')}</Text>
                <Text variant="name" tabular>{estimate} MAD</Text>
              </View>
              {!pickup && <Text variant="caption" color="inkMuted">{t('mobile.cart.exact_with_address')}</Text>}
            </View>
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

function Row({ label, value, strong, onInfo }: { label: string; value: string; strong?: boolean; onInfo?: () => void }) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <View style={styles.rowLabel}>
        <Text variant="body" color={strong ? 'ink' : 'inkMuted'}>{label}</Text>
        {onInfo ? (
          <Pressable onPress={onInfo} hitSlop={10} accessibilityRole="button" accessibilityLabel={label}>
            <Icon icon={Info} size={15} color="inkMuted" />
          </Pressable>
        ) : null}
      </View>
      <Text variant="body" color={strong ? 'ink' : 'inkMuted'} tabular>{value}</Text>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  pad: { paddingHorizontal: layout.gutter },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[2], height: 56 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { paddingBottom: space[6] },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] + 2 },
  lineBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  thumb: { width: 64, height: 64, borderRadius: 8 },
  linePrice: { marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.pill, height: 36 },
  stepBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 14, textAlign: 'center' },
  addMoreRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingBottom: space[4] },
  addMore: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: colors.surface },
  pressed: { opacity: 0.6 },
  band: { height: 8, backgroundColor: colors.surface },
  sectionTitle: { marginTop: space[4], marginBottom: space[3] },
  suggestions: { paddingHorizontal: layout.gutter, gap: 10, paddingBottom: space[4] },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 236, padding: space[2], borderWidth: 1, borderColor: colors.line, borderRadius: radii.sm },
  suggestionPhoto: { width: 52, height: 52, borderRadius: 6 },
  suggestionAdd: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  mode: { paddingTop: space[4] },
  summary: { paddingTop: space[5], gap: space[3] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: space[1] },
  footer: { paddingHorizontal: layout.gutter, paddingTop: space[3], paddingBottom: space[2], gap: space[2], borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.background },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8] },
  emptyBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
