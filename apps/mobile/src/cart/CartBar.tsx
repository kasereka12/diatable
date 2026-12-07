import { useEffect, useState } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { makeStyles, layout, motion, radii, shadowFloat, space } from '@/theme'
import { useReducedMotion } from '@/ui/motion'
import { Text } from '@/ui/Text'
import { useCart } from './CartProvider'

/**
 * Floating cart: appears with the first dish, shows count and total, opens
 * the cart. Positioned by the parent (above the tab bar or the screen edge).
 */
export function CartBar({ bottom }: { bottom: number }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const { totals } = useCart()
  const reduced = useReducedMotion()
  const visible = totals.itemCount > 0
  const [offset] = useState(() => new Animated.Value(visible ? 0 : 1))

  useEffect(() => {
    Animated.timing(offset, {
      toValue: visible ? 0 : 1,
      duration: reduced ? 0 : motion.slow,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [visible, offset, reduced])

  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[
        styles.wrap,
        { bottom, opacity: offset.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateY: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 90] }) }] },
      ]}
    >
      <Pressable
        onPress={() => router.push('/panier')}
        accessibilityRole="button"
        accessibilityLabel={`${t('mobile.cart.view')}, ${totals.itemCount}, ${totals.subtotal} MAD`}
        style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      >
        <View style={styles.count}>
          <Text variant="label" color="onAccent" tabular>{totals.itemCount}</Text>
        </View>
        <Text variant="button" style={[styles.label, styles.onInk]}>{t('mobile.cart.view')}</Text>
        <Text variant="button" style={styles.onInk} tabular>{totals.subtotal} MAD</Text>
      </Pressable>
    </Animated.View>
  )
}

const useStyles = makeStyles(colors => ({
  wrap: { position: 'absolute', left: layout.gutter, right: layout.gutter },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: 58,
    paddingHorizontal: space[4],
    borderRadius: radii.lg,
    // Ink bar (dark in light mode, light in dark mode): stands apart from the orange buttons.
    backgroundColor: colors.ink,
    ...shadowFloat,
  },
  pressed: { opacity: 0.9 },
  onInk: { color: colors.background },
  count: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
}))
