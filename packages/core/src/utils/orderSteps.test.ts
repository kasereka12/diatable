import { describe, expect, it } from 'vitest'
import { customerStep, customerStepIndex, customerSteps } from './orderSteps'
import { dishPrice, promoPercent } from '../api/growth'

// The order journey as the customer sees it, from "Reçue" to delivery.

type Status = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled'
const order = (status: Status, delivery_mode: 'delivery' | 'pickup' = 'delivery', picked_up_at: string | null = null) =>
  ({ status, delivery_mode, picked_up_at })

describe('delivery order steps', () => {
  it('lists the five steps before delivery', () => {
    expect(customerSteps(order('pending'))).toEqual(['received', 'confirmed', 'preparing', 'waiting_pickup', 'on_the_way'])
  })

  it.each([
    ['pending', null, 'received', 1],
    ['confirmed', null, 'confirmed', 2],
    ['preparing', null, 'preparing', 3],
    ['ready', null, 'waiting_pickup', 4],
    ['ready', '2026-12-15T12:30:00Z', 'on_the_way', 5],
    ['delivered', '2026-12-15T12:30:00Z', 'on_the_way', 5],
  ] as const)('status %s (picked up: %s) shows %s, step %i', (status, picked, step, index) => {
    const o = order(status, 'delivery', picked)
    expect(customerStep(o)).toBe(step)
    expect(customerStepIndex(o)).toBe(index)
  })

  it('only moves forward through the normal statuses', () => {
    const journey = [order('pending'), order('confirmed'), order('preparing'), order('ready'), order('ready', 'delivery', 'now')]
    const indexes = journey.map(customerStepIndex)
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
    expect(new Set(indexes).size).toBe(indexes.length)
  })
})

describe('pickup order steps', () => {
  it('has no driver steps', () => {
    expect(customerSteps(order('pending', 'pickup'))).toEqual(['received', 'confirmed', 'preparing', 'ready_pickup'])
  })

  it('is ready to collect once ready, driver or not', () => {
    expect(customerStep(order('ready', 'pickup'))).toBe('ready_pickup')
    expect(customerStep(order('ready', 'pickup', 'now'))).toBe('ready_pickup')
    expect(customerStepIndex(order('ready', 'pickup'))).toBe(4)
  })
})

describe('promo prices shown on dishes', () => {
  it('shows the promo price only when it is lower', () => {
    expect(dishPrice({ price: 60, promo_price: 45 })).toBe(45)
    expect(dishPrice({ price: 60, promo_price: null })).toBe(60)
    expect(dishPrice({ price: 60, promo_price: 70 })).toBe(60)
  })

  it('rounds the percentage off', () => {
    expect(promoPercent({ price: 60, promo_price: 45 })).toBe(25)
    expect(promoPercent({ price: 90, promo_price: 60 })).toBe(33)
    expect(promoPercent({ price: 60, promo_price: 60 })).toBeNull()
    expect(promoPercent({ price: 0, promo_price: 0 })).toBeNull()
  })
})
