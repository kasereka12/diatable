import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { cartLineId, optionsLabel } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useCart } from '@/cart/CartProvider'
import { makeStyles, layout, radii, space } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Minus, Plus, ShoppingBag, X } from '@/ui/icons'
import { Segmented } from '@/ui/Segmented'
import { Text } from '@/ui/Text'
import { goBack } from '@/lib/navigation'

/**
 * Cart (modal). Quantities, delivery or pickup, subtotal. Checkout itself
 * (address, delivery fee, payment, create-order) happens on /commander.
 */
export default function CartScreen() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { model, totals, setQuantity, setDeliveryMode, clear } = useCart()
  const { session } = useSession()
  const items = model.cart.items
  const pickup = model.deliveryMode === 'pickup'

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant="display" accessibilityRole="header">{t('mobile.cart.title')}</Text>
          {items.length > 0 && <Text variant="meta" color="inkMuted">{t('mobile.cart.from', { name: model.cart.restaurantName })}</Text>}
        </View>
        <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={10} style={styles.close}>
          <Icon icon={X} size="md" color="ink" />
        </Pressable>
      </View>

      {items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyBadge}><Icon icon={ShoppingBag} size="lg" color="inkSecondary" /></View>
          <Text variant="title" align="center">{t('mobile.cart.empty_title')}</Text>
          <Text variant="body" color="inkMuted" align="center">{t('mobile.cart.empty_body')}</Text>
          <Button block={false} label={t('mobile.cart.browse')} onPress={() => router.dismissTo('/')} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            {items.map(item => (
              <View key={cartLineId(item)} style={styles.line}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{item.name}</Text>
                  {item.options?.length ? <Text variant="meta" color="inkSecondary">{optionsLabel(item.options)}</Text> : null}
                  <Text variant="meta" color="inkMuted" tabular>{item.price} MAD</Text>
                </View>
                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => setQuantity(cartLineId(item), item.quantity - 1)}
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.cart.decrease', { name: item.name })}
                    hitSlop={6}
                    style={styles.stepBtn}
                  >
                    <Icon icon={Minus} size={16} color="ink" />
                  </Pressable>
                  <Text variant="bodyStrong" tabular style={styles.qty}>{item.quantity}</Text>
                  <Pressable
                    onPress={() => setQuantity(cartLineId(item), item.quantity + 1)}
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.cart.increase', { name: item.name })}
                    hitSlop={6}
                    style={styles.stepBtn}
                  >
                    <Icon icon={Plus} size={16} color="ink" />
                  </Pressable>
                </View>
                <Text variant="bodyStrong" tabular style={styles.lineTotal}>{item.price * item.quantity} MAD</Text>
              </View>
            ))}

            <View style={styles.mode}>
              <Segmented
                options={[{ value: 'delivery', label: t('mobile.restaurant.delivery') }, { value: 'pickup', label: t('mobile.restaurant.pickup') }]}
                value={model.deliveryMode}
                onChange={setDeliveryMode}
              />
            </View>

            <View style={styles.summary}>
              <Row label={t('mobile.cart.subtotal')} value={`${totals.subtotal} MAD`} />
              <Row label={t('mobile.cart.delivery_fee')} value={pickup ? '0 MAD' : t('mobile.cart.fee_next_step')} muted={!pickup} />
            </View>

            <Button variant="quiet" block={false} label={t('mobile.cart.clear')} onPress={clear} />
          </ScrollView>

          <View style={styles.footer}>
            <Button
              large
              label={`${t('mobile.cart.checkout')} · ${totals.subtotal} MAD`}
              onPress={() => router.push(session ? '/commander' : '/connexion')}
            />
            {!session && <Text variant="caption" color="inkMuted" align="center">{t('mobile.checkout.sign_in_needed')}</Text>}
          </View>
        </>
      )}
    </SafeAreaView>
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
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingHorizontal: layout.gutter, paddingTop: space[4], paddingBottom: space[2] },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: layout.gutter, paddingBottom: space[6] },
  line: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.pill, padding: 3 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 28, textAlign: 'center' },
  lineTotal: { minWidth: 72, textAlign: 'right' },
  mode: { marginTop: space[5] },
  summary: { marginTop: space[5], gap: space[2], paddingVertical: space[4], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footer: { paddingHorizontal: layout.gutter, paddingTop: space[3], gap: space[2], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8] },
  emptyBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}))
