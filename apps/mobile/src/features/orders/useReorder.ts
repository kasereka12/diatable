import { Alert } from 'react-native'
import { router } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { buildReorder, type OrderDetail } from '@diatable/core'
import { useCart } from '@/cart/CartProvider'
import { supabase } from '@/lib/supabase'

/**
 * "Order again": the same dishes and options at today's prices, in the
 * cart, then the cart opens. Dishes no longer available are left out and
 * named; a cart from another table is replaced only after confirmation.
 */
export function useReorder() {
  const { t } = useTranslation()
  const cart = useCart()

  return useMutation({
    mutationFn: async (order: OrderDetail) => ({ order, result: await buildReorder(supabase, order.order_items) }),
    onSuccess: ({ order, result }) => {
      const restaurant = order.restaurants
      if (!restaurant || result.items.length === 0) {
        Alert.alert(t('mobile.orders.reorder'), t('mobile.orders.reorder_none'))
        return
      }
      const apply = () => {
        cart.replace({ id: restaurant.id, name: restaurant.name.trim() }, result.items)
        router.push('/panier')
        if (result.skipped.length > 0) {
          Alert.alert(t('mobile.orders.reorder'), t('mobile.orders.reorder_partial', { names: result.skipped.join(', ') }))
        }
      }
      const current = cart.model.cart
      if (current.items.length > 0 && current.restaurantId !== restaurant.id) {
        Alert.alert(t('mobile.orders.reorder_replace_title'), t('mobile.orders.reorder_replace_body', { current: current.restaurantName }), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('mobile.orders.reorder_replace'), style: 'destructive', onPress: apply },
        ])
        return
      }
      apply()
    },
    onError: () => Alert.alert(t('mobile.orders.reorder'), t('mobile.orders.reorder_error')),
  })
}
