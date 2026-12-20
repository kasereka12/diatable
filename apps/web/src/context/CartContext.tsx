import { track } from '../lib/analytics'
import { createContext, useContext, useEffect, useReducer, useState, useCallback, type ReactNode } from 'react'
import {
  cartReducer,
  computeCartTotals,
  initialCartModel,
  type CartItem,
  type CartModel,
  type CartState,
  type DeliveryMode,
  type PendingSwitch,
} from '@diatable/core'

interface CartContextValue {
  cart:                  CartState
  itemCount:             number
  subtotal:              number
  deliveryFee:           number
  total:                 number
  deliveryMode:          DeliveryMode
  setDeliveryMode:       (mode: DeliveryMode) => void
  deliveryFeeOverride:   number | null
  setDeliveryFeeOverride:(fee: number | null) => void
  /** item.price: unit price, options included. */
  addItem:               (restaurantId: string, restaurantName: string, item: Omit<CartItem, 'quantity'>, quantity?: number) => void
  removeItem:            (menuItemId: string) => void
  updateQuantity:        (menuItemId: string, quantity: number) => void
  clearCart:             () => void
  isCartOpen:            boolean
  setIsCartOpen:         (open: boolean) => void
  pendingSwitch:         PendingSwitch | null
  confirmSwitch:         () => void
  cancelSwitch:          () => void
}

const CartContext = createContext<CartContextValue | null>(null)

// The cart survives a page refresh: saved in this browser for 24 hours, like
// the app. Only dish ids, names, unit prices and quantities are stored, no
// personal data; prices are recomputed by create-order anyway.
const CART_KEY = 'diatable_cart_v1'
const CART_MAX_AGE_MS = 24 * 3600_000

interface SavedCart { savedAt: number; restaurantId: string; restaurantName: string; items: CartItem[]; deliveryMode: DeliveryMode }

function restoreCart(): CartModel {
  try {
    const raw = window.localStorage.getItem(CART_KEY)
    const saved = raw ? (JSON.parse(raw) as SavedCart) : null
    if (!saved || Date.now() - saved.savedAt > CART_MAX_AGE_MS || !saved.restaurantId || !Array.isArray(saved.items) || saved.items.length === 0) {
      return initialCartModel
    }
    const withItems = cartReducer(initialCartModel, { type: 'replace', restaurantId: saved.restaurantId, restaurantName: saved.restaurantName, items: saved.items })
    return saved.deliveryMode ? cartReducer(withItems, { type: 'setDeliveryMode', mode: saved.deliveryMode }) : withItems
  } catch {
    return initialCartModel
  }
}

// Thin React layer over the pure cart reducer from @diatable/core.
// Only the drawer state (isCartOpen) lives here. Adding a dish does not open
// the drawer: the restaurant page shows the cart in its own panel / bottom bar.
export function CartProvider({ children }: { children: ReactNode }) {
  const [state,      dispatch]      = useReducer(cartReducer, undefined, restoreCart)
  const [isCartOpen, setIsCartOpen] = useState(false)

  const { cart, deliveryMode, deliveryFeeOverride, pendingSwitch } = state
  const { itemCount, subtotal, deliveryFee, total } = computeCartTotals(state)

  useEffect(() => {
    try {
      const { restaurantId, restaurantName, items } = cart
      if (!restaurantId || items.length === 0) { window.localStorage.removeItem(CART_KEY); return }
      const saved: SavedCart = { savedAt: Date.now(), restaurantId, restaurantName, items, deliveryMode }
      window.localStorage.setItem(CART_KEY, JSON.stringify(saved))
    } catch { /* storage full or blocked: the cart just stays in memory */ }
  }, [cart, deliveryMode])

  const addItem = useCallback((restaurantId: string, restaurantName: string, item: Omit<CartItem, 'quantity'>, quantity?: number) => {
    dispatch({ type: 'addItem', restaurantId, restaurantName, item, quantity })
    track('add_to_cart', { currency: 'MAD', value: item.price * (quantity ?? 1), item_id: item.menuItemId, restaurant: restaurantName })
  }, [])

  const confirmSwitch = useCallback(() => {
    dispatch({ type: 'confirmSwitch' })
  }, [])

  const cancelSwitch = useCallback(() => { dispatch({ type: 'cancelSwitch' }) }, [])

  const removeItem = useCallback((menuItemId: string) => {
    dispatch({ type: 'removeItem', menuItemId })
  }, [])

  const updateQuantity = useCallback((menuItemId: string, quantity: number) => {
    dispatch({ type: 'updateQuantity', menuItemId, quantity })
  }, [])

  const clearCart = useCallback(() => {
    dispatch({ type: 'clear' })
    setIsCartOpen(false)
  }, [])

  const setDeliveryMode = useCallback((mode: DeliveryMode) => {
    dispatch({ type: 'setDeliveryMode', mode })
  }, [])

  const setDeliveryFeeOverride = useCallback((fee: number | null) => {
    dispatch({ type: 'setDeliveryFeeOverride', fee })
  }, [])

  return (
    <CartContext.Provider value={{
      cart, itemCount, subtotal, deliveryFee, total,
      deliveryMode, setDeliveryMode,
      deliveryFeeOverride, setDeliveryFeeOverride,
      addItem, removeItem, updateQuantity, clearCart,
      isCartOpen, setIsCartOpen,
      pendingSwitch, confirmSwitch, cancelSwitch,
    }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
