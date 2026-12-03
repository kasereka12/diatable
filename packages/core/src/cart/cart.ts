import type { CartItem } from '../types/supabase'

// Pure cart logic shared by every DiaTable app. UI state (drawer open/closed)
// stays in each app. Actions that change nothing return the same state object,
// so React's useReducer can skip the re-render.

export type DeliveryMode = 'delivery' | 'pickup'

export interface CartState {
  restaurantId:   string | null
  restaurantName: string
  items:          CartItem[]
}

/** Item waiting for the user to confirm emptying a cart from another restaurant. */
export interface PendingSwitch {
  restaurantId:   string
  restaurantName: string
  item:           CartItem
}

export interface CartModel {
  cart:                CartState
  pendingSwitch:       PendingSwitch | null
  deliveryMode:        DeliveryMode
  deliveryFeeOverride: number | null
}

export const EMPTY_CART: CartState = { restaurantId: null, restaurantName: '', items: [] }

export const initialCartModel: CartModel = {
  cart:                EMPTY_CART,
  pendingSwitch:       null,
  deliveryMode:        'delivery',
  deliveryFeeOverride: null,
}

/** A line's identity: the dish, plus its options (sorted ids) when it has some. */
export function cartLineId(item: Pick<CartItem, 'menuItemId' | 'options' | 'lineId'>): string {
  if (item.lineId) return item.lineId
  const ids = (item.options ?? []).map(o => o.id).sort()
  return ids.length ? `${item.menuItemId}|${ids.join(',')}` : item.menuItemId
}

export type CartAction =
  | { type: 'addItem'; restaurantId: string; restaurantName: string; item: Omit<CartItem, 'quantity'>; quantity?: number }
  /** menuItemId: the line id (cartLineId), which is the dish id for a dish without options. */
  | { type: 'removeItem'; menuItemId: string }
  /** quantity <= 0 removes the item. menuItemId: the line id (cartLineId). */
  | { type: 'updateQuantity'; menuItemId: string; quantity: number }
  /** Replaces the whole cart (order again). */
  | { type: 'replace'; restaurantId: string; restaurantName: string; items: CartItem[] }
  | { type: 'confirmSwitch' }
  | { type: 'cancelSwitch' }
  /** Empties the cart and resets delivery mode + fee override (pendingSwitch is kept). */
  | { type: 'clear' }
  | { type: 'setDeliveryMode'; mode: DeliveryMode }
  | { type: 'setDeliveryFeeOverride'; fee: number | null }

function removeFromCart(prev: CartState, lineId: string): CartState {
  const newItems = prev.items.filter(i => cartLineId(i) !== lineId)
  return newItems.length === 0 ? EMPTY_CART : { ...prev, items: newItems }
}

export function cartReducer(state: CartModel, action: CartAction): CartModel {
  switch (action.type) {
    case 'addItem': {
      const { restaurantId, restaurantName } = action
      const add = Math.max(1, Math.floor(action.quantity ?? 1))
      const item = { ...action.item, lineId: cartLineId(action.item) }
      const prev = state.cart
      // Cart already holds another restaurant: keep it, ask for confirmation.
      if (prev.restaurantId && prev.restaurantId !== restaurantId) {
        return { ...state, pendingSwitch: { restaurantId, restaurantName, item: { ...item, quantity: add } } }
      }
      const existing = prev.items.find(i => cartLineId(i) === item.lineId)
      if (existing) {
        return {
          ...state,
          cart: {
            ...prev,
            restaurantId,
            restaurantName,
            items: prev.items.map(i =>
              cartLineId(i) === item.lineId ? { ...i, quantity: i.quantity + add } : i
            ),
          },
        }
      }
      return {
        ...state,
        cart: {
          ...prev,
          restaurantId,
          restaurantName,
          items: [...prev.items, { ...item, quantity: add }],
        },
      }
    }

    case 'confirmSwitch': {
      if (!state.pendingSwitch) return state
      const { restaurantId, restaurantName, item } = state.pendingSwitch
      return {
        ...state,
        cart: { restaurantId, restaurantName, items: [item] },
        pendingSwitch: null,
      }
    }

    case 'cancelSwitch':
      return state.pendingSwitch === null ? state : { ...state, pendingSwitch: null }

    case 'removeItem':
      return { ...state, cart: removeFromCart(state.cart, action.menuItemId) }

    case 'updateQuantity': {
      const { menuItemId, quantity } = action
      if (quantity <= 0) return { ...state, cart: removeFromCart(state.cart, menuItemId) }
      return {
        ...state,
        cart: {
          ...state.cart,
          items: state.cart.items.map(i => cartLineId(i) === menuItemId ? { ...i, quantity } : i),
        },
      }
    }

    case 'replace': {
      const items = action.items
        .filter(i => i.quantity > 0)
        .map(i => ({ ...i, lineId: cartLineId(i) }))
      return {
        ...state,
        pendingSwitch: null,
        cart: items.length ? { restaurantId: action.restaurantId, restaurantName: action.restaurantName, items } : EMPTY_CART,
      }
    }

    case 'clear':
      return { ...state, cart: EMPTY_CART, deliveryMode: 'delivery', deliveryFeeOverride: null }

    case 'setDeliveryMode':
      return state.deliveryMode === action.mode ? state : { ...state, deliveryMode: action.mode }

    case 'setDeliveryFeeOverride':
      return Object.is(state.deliveryFeeOverride, action.fee) ? state : { ...state, deliveryFeeOverride: action.fee }

    default:
      return state
  }
}

export interface CartTotals {
  itemCount:   number
  subtotal:    number
  deliveryFee: number
  total:       number
}

export function computeCartTotals(model: Pick<CartModel, 'cart' | 'deliveryMode' | 'deliveryFeeOverride'>): CartTotals {
  const { cart, deliveryMode, deliveryFeeOverride } = model
  const itemCount   = cart.items.reduce((s, i) => s + i.quantity, 0)
  const subtotal    = cart.items.reduce((s, i) => s + i.price * i.quantity, 0)
  const deliveryFee = deliveryMode === 'pickup' ? 0 : (deliveryFeeOverride !== null ? deliveryFeeOverride : 0)
  const total       = subtotal + deliveryFee
  return { itemCount, subtotal, deliveryFee, total }
}
