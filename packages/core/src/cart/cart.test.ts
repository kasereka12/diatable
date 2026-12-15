import { describe, expect, it } from 'vitest'
import type { CartItem } from '../types/supabase'
import { cartLineId, cartReducer, computeCartTotals, EMPTY_CART, initialCartModel, type CartModel } from './cart'

const yassa: Omit<CartItem, 'quantity'> = { menuItemId: 'yassa', name: 'Yassa', price: 60 }
const mafe: Omit<CartItem, 'quantity'> = { menuItemId: 'mafe', name: 'Mafé', price: 55 }
const add = (state: CartModel, item: Omit<CartItem, 'quantity'>, restaurantId = 'fatou', quantity?: number) =>
  cartReducer(state, { type: 'addItem', restaurantId, restaurantName: restaurantId, item, quantity })

describe('cart: adding dishes', () => {
  it('starts the cart on the restaurant of the first dish', () => {
    const s = add(initialCartModel, yassa)
    expect(s.cart.restaurantId).toBe('fatou')
    expect(s.cart.items).toEqual([{ ...yassa, lineId: 'yassa', quantity: 1 }])
  })

  it('adds to the same line for the same dish', () => {
    const s = add(add(initialCartModel, yassa), yassa, 'fatou', 2)
    expect(s.cart.items).toHaveLength(1)
    expect(s.cart.items[0].quantity).toBe(3)
  })

  it('makes another line for the same dish with other options, whatever their order', () => {
    const big = { ...yassa, options: [{ id: 'L', group: 'Taille', name: 'Grande', price: 10 }, { id: 'sauce', group: 'Extras', name: 'Sauce', price: 5 }] }
    const sameReversed = { ...yassa, options: [...big.options].reverse() }
    let s = add(initialCartModel, yassa)
    s = add(s, big)
    s = add(s, sameReversed)
    expect(s.cart.items.map(i => [i.lineId, i.quantity])).toEqual([['yassa', 1], ['yassa|L,sauce', 2]])
    expect(cartLineId(sameReversed)).toBe('yassa|L,sauce')
  })

  it('counts at least one, whole dishes only', () => {
    expect(add(initialCartModel, yassa, 'fatou', 0).cart.items[0].quantity).toBe(1)
    expect(add(initialCartModel, yassa, 'fatou', 2.7).cart.items[0].quantity).toBe(2)
  })
})

describe('cart: one restaurant at a time', () => {
  const withFatou = add(initialCartModel, yassa)

  it('asks before emptying a cart from another restaurant', () => {
    const s = add(withFatou, mafe, 'abidjan')
    expect(s.cart).toBe(withFatou.cart)
    expect(s.pendingSwitch).toMatchObject({ restaurantId: 'abidjan', item: { menuItemId: 'mafe', quantity: 1 } })
  })

  it('switches when the customer confirms', () => {
    const s = cartReducer(add(withFatou, mafe, 'abidjan'), { type: 'confirmSwitch' })
    expect(s.pendingSwitch).toBeNull()
    expect(s.cart.restaurantId).toBe('abidjan')
    expect(s.cart.items.map(i => i.menuItemId)).toEqual(['mafe'])
  })

  it('keeps the cart when the customer cancels', () => {
    const s = cartReducer(add(withFatou, mafe, 'abidjan'), { type: 'cancelSwitch' })
    expect(s.pendingSwitch).toBeNull()
    expect(s.cart).toBe(withFatou.cart)
  })
})

describe('cart: changing quantities', () => {
  const two = add(add(initialCartModel, yassa), mafe)

  it('sets a quantity', () => {
    const s = cartReducer(two, { type: 'updateQuantity', menuItemId: 'mafe', quantity: 4 })
    expect(s.cart.items.find(i => i.menuItemId === 'mafe')?.quantity).toBe(4)
  })

  it('removes a line at 0', () => {
    const s = cartReducer(two, { type: 'updateQuantity', menuItemId: 'mafe', quantity: 0 })
    expect(s.cart.items.map(i => i.menuItemId)).toEqual(['yassa'])
  })

  it('frees the restaurant when the last line goes', () => {
    let s = cartReducer(two, { type: 'removeItem', menuItemId: 'mafe' })
    s = cartReducer(s, { type: 'removeItem', menuItemId: 'yassa' })
    expect(s.cart).toBe(EMPTY_CART)
  })

  it('orders again without the empty lines', () => {
    const s = cartReducer(initialCartModel, {
      type: 'replace', restaurantId: 'fatou', restaurantName: 'Chez Fatou',
      items: [{ ...yassa, quantity: 2 }, { ...mafe, quantity: 0 }],
    })
    expect(s.cart.items).toEqual([{ ...yassa, lineId: 'yassa', quantity: 2 }])
  })

  it('empties everything, delivery mode and fee included', () => {
    let s = cartReducer(two, { type: 'setDeliveryMode', mode: 'pickup' })
    s = cartReducer(s, { type: 'setDeliveryFeeOverride', fee: 15 })
    s = cartReducer(s, { type: 'clear' })
    expect(s).toMatchObject({ cart: EMPTY_CART, deliveryMode: 'delivery', deliveryFeeOverride: null })
  })

  it('returns the same state when nothing changes (no re-render)', () => {
    expect(cartReducer(two, { type: 'setDeliveryMode', mode: 'delivery' })).toBe(two)
    expect(cartReducer(two, { type: 'cancelSwitch' })).toBe(two)
    expect(cartReducer(two, { type: 'setDeliveryFeeOverride', fee: null })).toBe(two)
  })
})

describe('cart totals', () => {
  const cart = cartReducer(add(add(initialCartModel, yassa, 'fatou', 2), mafe), { type: 'setDeliveryFeeOverride', fee: 15 })

  it('adds the dishes and the delivery fee', () => {
    expect(computeCartTotals(cart)).toEqual({ itemCount: 3, subtotal: 175, deliveryFee: 15, total: 190 })
  })

  it('charges no delivery for a pickup', () => {
    expect(computeCartTotals(cartReducer(cart, { type: 'setDeliveryMode', mode: 'pickup' }))).toMatchObject({ deliveryFee: 0, total: 175 })
  })

  it('shows no fee until it is known', () => {
    expect(computeCartTotals(add(initialCartModel, yassa))).toMatchObject({ deliveryFee: 0, total: 60 })
  })
})
