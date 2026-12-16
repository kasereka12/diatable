import { track } from '@/lib/analytics'
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Alert } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  cartReducer,
  computeCartTotals,
  initialCartModel,
  type CartAction,
  type CartItem,
  type CartModel,
  type CartOption,
  type CartTotals,
  type DeliveryMode,
} from '@diatable/core'

interface CartContextValue {
  model: CartModel
  totals: CartTotals
  /** price: the unit price, options included. */
  add: (restaurant: { id: string; name: string }, item: { menuItemId: string; name: string; price: number; options?: CartOption[] }, quantity?: number) => void
  /** Replaces the cart (order again). */
  replace: (restaurant: { id: string; name: string }, items: CartItem[]) => void
  /** lineId: cartLineId(item), the dish id for a dish without options. */
  setQuantity: (lineId: string, quantity: number) => void
  setDeliveryMode: (mode: DeliveryMode) => void
  clear: () => void
  /** Quantity of one dish in the cart, all its option choices together (0 if absent). */
  quantityOf: (menuItemId: string) => number
}

const CartContext = createContext<CartContextValue | null>(null)

/** The cart saved on the phone, so it survives the app being closed or recreated. */
const CART_KEY = 'diatable.cart'
/** A saved cart older than this is dropped (menus and prices change). */
const CART_MAX_AGE_MS = 24 * 60 * 60 * 1000

interface SavedCart { savedAt: number; restaurantId: string; restaurantName: string; items: CartItem[]; deliveryMode: DeliveryMode }

/**
 * The cart, driven by core's pure cartReducer (same rules as the web: one
 * restaurant at a time, switching restaurants asks for confirmation).
 * Saved on the phone (AsyncStorage) for 24 hours: Android may close the app
 * in the background or recreate the screen, and the cart must still be there.
 * Prices are recomputed by create-order anyway.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [model, dispatch] = useReducer(cartReducer, initialCartModel)

  // Restore the saved cart once, then save every change.
  const restored = useRef(false)
  useEffect(() => {
    AsyncStorage.getItem(CART_KEY)
      .then(raw => {
        const saved = raw ? (JSON.parse(raw) as SavedCart) : null
        if (!saved || Date.now() - saved.savedAt > CART_MAX_AGE_MS || !saved.items?.length) return
        dispatch({ type: 'replace', restaurantId: saved.restaurantId, restaurantName: saved.restaurantName, items: saved.items })
        dispatch({ type: 'setDeliveryMode', mode: saved.deliveryMode })
      })
      .catch(() => { /* no saved cart: start empty */ })
      .finally(() => { restored.current = true })
  }, [])
  useEffect(() => {
    if (!restored.current) return
    const { restaurantId, restaurantName, items } = model.cart
    if (!restaurantId || items.length === 0) {
      AsyncStorage.removeItem(CART_KEY).catch(() => {})
      return
    }
    const saved: SavedCart = { savedAt: Date.now(), restaurantId, restaurantName, items, deliveryMode: model.deliveryMode }
    AsyncStorage.setItem(CART_KEY, JSON.stringify(saved)).catch(() => {})
  }, [model.cart, model.deliveryMode])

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
      add: (restaurant, item, quantity) => {
        track('add_to_cart', { currency: 'MAD', value: item.price * (quantity ?? 1), item_id: item.menuItemId, restaurant: restaurant.name })
        send({ type: 'addItem', restaurantId: restaurant.id, restaurantName: restaurant.name, item, quantity })
      },
      replace: (restaurant, items) => send({ type: 'replace', restaurantId: restaurant.id, restaurantName: restaurant.name, items }),
      setQuantity: (lineId, quantity) => send({ type: 'updateQuantity', menuItemId: lineId, quantity }),
      setDeliveryMode: mode => send({ type: 'setDeliveryMode', mode }),
      clear: () => send({ type: 'clear' }),
      quantityOf: id => model.cart.items.filter(i => i.menuItemId === id).reduce((n, i) => n + i.quantity, 0),
    }
  }, [model])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside <CartProvider>')
  return value
}
