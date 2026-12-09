import { track } from '../lib/analytics'
import { createContext, useContext, useReducer, useState, useCallback, type ReactNode } from 'react'
import {
  cartReducer,
  computeCartTotals,
  initialCartModel,
  type CartItem,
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

// Thin React layer over the pure cart reducer from @diatable/core.
// Only the drawer state (isCartOpen) lives here. Adding a dish does not open
// the drawer: the restaurant page shows the cart in its own panel / bottom bar.
export function CartProvider({ children }: { children: ReactNode }) {
  const [state,      dispatch]      = useReducer(cartReducer, initialCartModel)
  const [isCartOpen, setIsCartOpen] = useState(false)

  const { cart, deliveryMode, deliveryFeeOverride, pendingSwitch } = state
  const { itemCount, subtotal, deliveryFee, total } = computeCartTotals(state)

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
