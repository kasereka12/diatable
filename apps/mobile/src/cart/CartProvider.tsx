import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { Alert } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  cartReducer,
  computeCartTotals,
  initialCartModel,
  type CartAction,
  type CartModel,
  type CartTotals,
  type DeliveryMode,
} from '@diatable/core'

interface CartContextValue {
  model: CartModel
  totals: CartTotals
  add: (restaurant: { id: string; name: string }, item: { menuItemId: string; name: string; price: number }) => void
  setQuantity: (menuItemId: string, quantity: number) => void
  setDeliveryMode: (mode: DeliveryMode) => void
  clear: () => void
  /** Quantity of one dish currently in the cart (0 if absent). */
  quantityOf: (menuItemId: string) => number
}

const CartContext = createContext<CartContextValue | null>(null)

/**
 * The cart, driven by core's pure cartReducer (same rules as the web: one
 * restaurant at a time, switching restaurants asks for confirmation).
 * In memory for now; persisting it is part of the checkout step.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [model, dispatch] = useReducer(cartReducer, initialCartModel)

  // Adding a dish from another restaurant: the reducer keeps it pending until confirmed.
  const pending = model.pendingSwitch
  useEffect(() => {
    if (!pending) return
    Alert.alert(
      t('mobile.cart.switch_title'),
      t('mobile.cart.switch_body', { current: model.cart.restaurantName, next: pending.restaurantName }),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => dispatch({ type: 'cancelSwitch' }) },
        { text: t('mobile.cart.switch_confirm'), style: 'destructive', onPress: () => dispatch({ type: 'confirmSwitch' }) },
      ],
      { cancelable: true, onDismiss: () => dispatch({ type: 'cancelSwitch' }) },
    )
  }, [pending, model.cart.restaurantName, t])

  const value = useMemo<CartContextValue>(() => {
    const send = (action: CartAction) => dispatch(action)
    return {
      model,
      totals: computeCartTotals(model),
      add: (restaurant, item) =>
        send({ type: 'addItem', restaurantId: restaurant.id, restaurantName: restaurant.name, item }),
      setQuantity: (menuItemId, quantity) => send({ type: 'updateQuantity', menuItemId, quantity }),
      setDeliveryMode: mode => send({ type: 'setDeliveryMode', mode }),
      clear: () => send({ type: 'clear' }),
      quantityOf: id => model.cart.items.find(i => i.menuItemId === id)?.quantity ?? 0,
    }
  }, [model])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside <CartProvider>')
  return value
}
