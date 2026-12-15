import { describe, expect, it } from 'vitest'
import { customerFees, estimateDelivery, minimumDeliveryFee, pricingFromSettings } from '@diatable/core'
import {
  driverDeliveryFee, estimateTravelMin, haversineKm, orderEstimatedMinutes, orderPrepMinutes,
  orderTotal, priceLine, round2, slotMultiplier, splitCustomerFees,
  type GroupRow, type PricedDish,
} from './pricing.ts'

// What create-order charges. Amounts in MAD.

const AFTER_20261220 = { customer_delivery_fee: 15, dish_markup_pct: 0, service_fee_min: 0 }

describe('priceLine: dish + options, checked server-side', () => {
  const dish: PricedDish = { id: 'yassa', name: 'Yassa', price: 60, vendor_price: 50 }
  const groups: GroupRow[] = [
    {
      id: 'size', menu_item_id: 'yassa', name: 'Taille', min_select: 1, max_select: 1,
      menu_options: [
        { id: 'S', name: 'Normale', price_delta: 0, is_available: true },
        { id: 'L', name: 'Grande', price_delta: 10, is_available: true },
      ],
    },
    {
      id: 'extras', menu_item_id: 'yassa', name: 'Suppléments', min_select: 0, max_select: 2,
      menu_options: [
        { id: 'sauce', name: 'Sauce', price_delta: 5, is_available: true },
        { id: 'alloco', name: 'Alloco', price_delta: '8.00', is_available: true },
        { id: 'off', name: 'Épuisé', price_delta: 3, is_available: false },
      ],
    },
  ]

  it('prices a dish without options at its customer and vendor prices', () => {
    expect(priceLine(dish, [], undefined)).toEqual({ ok: true, price: 60, vendorPrice: 50, chosen: [] })
  })

  it('uses the promo price for both the customer and the vendor', () => {
    expect(priceLine({ ...dish, promo_price: 45 }, [], [])).toMatchObject({ ok: true, price: 45, vendorPrice: 45 })
  })

  it('falls back to the customer price when there is no vendor price (before 20261220)', () => {
    expect(priceLine({ id: 'x', name: 'X', price: '42.50' }, [], [])).toMatchObject({ price: 42.5, vendorPrice: 42.5 })
  })

  it('adds the chosen options to both prices', () => {
    const line = priceLine(dish, groups, ['L', 'sauce', 'alloco'])
    expect(line).toMatchObject({ ok: true, price: 83, vendorPrice: 73 })
    expect(line.ok && line.chosen.map(o => o.id)).toEqual(['L', 'sauce', 'alloco'])
  })

  it('counts an option sent twice once', () => {
    expect(priceLine(dish, groups, ['L', 'L'])).toMatchObject({ ok: true, price: 70 })
  })

  it.each([
    ['a required group left empty', []],
    ['too many options in a group', ['S', 'L']],
    ['an unavailable option', ['L', 'off']],
    ['an option of another dish', ['L', 'not-mine']],
    ['no option list at all', undefined],
  ])('refuses %s', (_label, ids) => {
    expect(priceLine(dish, groups, ids)).toEqual({ ok: false })
  })

  it('rounds to the centime', () => {
    expect(priceLine({ id: 'c', name: 'C', price: 19.99 }, [{
      id: 'g', menu_item_id: 'c', name: 'G', min_select: 1, max_select: 1,
      menu_options: [{ id: 'o', name: 'O', price_delta: 0.015, is_available: true }],
    }], ['o'])).toMatchObject({ price: 20.01 })
    expect(round2(0.1 + 0.2)).toBe(0.3)
  })
})

describe('driverDeliveryFee: what the driver is paid', () => {
  it('uses the defaults when settings are missing (8 MAD + 2.5 MAD/km, max 30)', () => {
    expect(driverDeliveryFee(null, 0, 1)).toBe(8)
    expect(driverDeliveryFee(null, 4, 1)).toBe(18)
    expect(driverDeliveryFee(null, 10, 1)).toBe(30)
  })

  it('reads the settings, numeric strings included', () => {
    expect(driverDeliveryFee({ delivery_base_fee: '10', delivery_price_per_km: '3', delivery_max_fee: '50' }, 2, 1)).toBe(16)
  })

  it('has no cap when max_fee is 0', () => {
    expect(driverDeliveryFee({ delivery_max_fee: 0 }, 10, 1)).toBe(33)
  })

  it('applies the time-of-day multiplier after the cap, then rounds', () => {
    expect(driverDeliveryFee(null, 4, 1.5)).toBe(27)
    expect(driverDeliveryFee(null, 10, 1.5)).toBe(45)
    expect(driverDeliveryFee(null, 1.3, 1)).toBe(11)
    expect(driverDeliveryFee(null, 1.4, 1)).toBe(12)
  })
})

describe('splitCustomerFees: capped delivery + service fee', () => {
  it('passes the fee through before migration 20261220', () => {
    expect(splitCustomerFees(null, 22, 100, false)).toEqual({ deliveryFee: 22, serviceFee: 0 })
    expect(splitCustomerFees({ delivery_base_fee: 8 }, 22, 100, false)).toEqual({ deliveryFee: 22, serviceFee: 0 })
  })

  it('charges no service fee on a pickup', () => {
    expect(splitCustomerFees(AFTER_20261220, 0, 100, true)).toEqual({ deliveryFee: 0, serviceFee: 0 })
  })

  it('caps the delivery line and moves the rest to the service fee', () => {
    expect(splitCustomerFees(AFTER_20261220, 22, 100, false)).toEqual({ deliveryFee: 15, serviceFee: 7 })
  })

  it('keeps a fee under the cap as is', () => {
    expect(splitCustomerFees(AFTER_20261220, 12, 100, false)).toEqual({ deliveryFee: 12, serviceFee: 0 })
  })

  it('lets the dish markup already in the subtotal cover the missing part', () => {
    const s = { ...AFTER_20261220, dish_markup_pct: 10 }
    expect(splitCustomerFees(s, 22, 110, false).serviceFee).toBe(0) // markup share 10 >= 7
    expect(splitCustomerFees(s, 22, 33, false).serviceFee).toBe(4) // 7 - 3
    expect(splitCustomerFees(s, 22, 45, false).serviceFee).toBe(3) // 7 - 4.09, rounded up
  })

  it('never goes under the service fee floor', () => {
    expect(splitCustomerFees({ ...AFTER_20261220, service_fee_min: 2 }, 10, 100, false)).toEqual({ deliveryFee: 10, serviceFee: 2 })
  })

  it('always covers the driver: delivery + service + markup share >= driver fee', () => {
    for (const pct of [0, 5, 10, 20]) {
      for (const driverFee of [8, 15, 16, 22, 30, 45]) {
        for (const subtotal of [20, 55, 120, 400]) {
          const { deliveryFee, serviceFee } = splitCustomerFees({ ...AFTER_20261220, dish_markup_pct: pct }, driverFee, subtotal, false)
          const markupShare = pct > 0 ? (subtotal * pct) / (100 + pct) : 0
          expect(deliveryFee).toBeLessThanOrEqual(15)
          expect(deliveryFee + serviceFee + markupShare).toBeGreaterThanOrEqual(driverFee - 1e-9)
        }
      }
    }
  })
})

describe('orderTotal', () => {
  it('adds dishes, delivery and service, minus the discount', () => {
    expect(orderTotal(100, 15, 7, 0)).toBe(122)
    expect(orderTotal(100, 15, 7, 30)).toBe(92)
  })

  it('is never negative', () => {
    expect(orderTotal(20, 0, 0, 50)).toBe(0)
  })

  it('rounds to the centime', () => {
    expect(orderTotal(0.1, 0.2, 0, 0)).toBe(0.3)
  })
})

describe('slotMultiplier: time-of-day pricing (minutes since midnight, Casablanca)', () => {
  const slots = [
    { start_minute: 720, end_minute: 870, multiplier: 1.2 }, // 12:00–14:30
    { start_minute: 1140, end_minute: 1350, multiplier: '1.3' }, // 19:00–22:30
    { start_minute: 1380, end_minute: 360, multiplier: 1.5 }, // 23:00–06:00, crosses midnight
  ]

  it.each([
    [600, 1], [720, 1.2], [869, 1.2], [870, 1],
    [1200, 1.3], [1380, 1.5], [0, 1.5], [359, 1.5], [360, 1],
  ])('at minute %i the multiplier is %d', (minute, expected) => {
    expect(slotMultiplier(slots, minute)).toBe(expected)
  })

  it('takes the highest slot when they overlap', () => {
    expect(slotMultiplier([...slots, { start_minute: 800, end_minute: 900, multiplier: 1.4 }], 850)).toBe(1.4)
  })

  it('never lowers the fee', () => {
    expect(slotMultiplier([{ start_minute: 0, end_minute: 1440, multiplier: 0.8 }], 600)).toBe(1)
  })
})

describe('preparation and travel estimates', () => {
  it('uses the slowest dish that has both times', () => {
    expect(orderPrepMinutes([
      { prep_time_min: 10, prep_time_max: 20 },
      { prep_time_min: 15, prep_time_max: '35' },
      { prep_time_min: null, prep_time_max: 50 },
    ], 60)).toBe(35)
  })

  it("falls back to the restaurant's window, else no estimate", () => {
    expect(orderPrepMinutes([{ prep_time_min: null, prep_time_max: null }], 40)).toBe(40)
    expect(orderPrepMinutes([], null)).toBeNull()
  })

  it('adds the travel time for a delivery only', () => {
    expect(orderEstimatedMinutes(35, false, 12)).toBe(47)
    expect(orderEstimatedMinutes(35, true, 12)).toBe(35)
    expect(orderEstimatedMinutes(35, false, 0)).toBeNull()
    expect(orderEstimatedMinutes(null, false, 12)).toBeNull()
  })

  it('counts 3 minutes per km, rounded up', () => {
    expect(estimateTravelMin(4.1)).toBe(13)
    expect(estimateTravelMin(0)).toBe(0)
  })

  it('measures straight-line distances', () => {
    const center = { lat: 33.5731, lng: -7.5898 }
    expect(haversineKm(center.lat, center.lng, center.lat, center.lng)).toBe(0)
    expect(haversineKm(center.lat, center.lng, 33.5873, -7.6322)).toBeCloseTo(4.24, 1)
    expect(haversineKm(33.5873, -7.6322, center.lat, center.lng)).toBeCloseTo(haversineKm(center.lat, center.lng, 33.5873, -7.6322), 10)
  })
})

// The apps show an estimate before ordering (@diatable/core); create-order
// charges its own computation. Both must agree, or the customer pays
// something other than what was shown.
describe('the price shown in the apps matches the price charged', () => {
  const from = { lat: 33.5731, lng: -7.5898 }
  const settingsVariants: Record<string, Record<string, unknown> | null> = {
    'no settings row': null,
    'before 20261220': { delivery_base_fee: 8, delivery_price_per_km: 2.5, delivery_max_fee: 30 },
    'cap 15, no markup': { delivery_base_fee: 8, delivery_price_per_km: 2.5, delivery_max_fee: 30, ...AFTER_20261220 },
    'cap 15, markup 12 %, floor 2': { delivery_base_fee: 9, delivery_price_per_km: 3, delivery_max_fee: 40, customer_delivery_fee: 15, dish_markup_pct: 12, service_fee_min: 2 },
    'no max fee': { delivery_base_fee: 8, delivery_price_per_km: 2.5, delivery_max_fee: 0, customer_delivery_fee: 15, dish_markup_pct: 8, service_fee_min: 0 },
  }

  for (const [label, settings] of Object.entries(settingsVariants)) {
    it(`agrees on fees with ${label}`, () => {
      const pricing = pricingFromSettings(settings)
      for (const km of [0, 0.8, 2.7, 5, 9.3, 15, 25]) {
        const to = { lat: from.lat + km / 111.195, lng: from.lng }
        for (const multiplier of [1, 1.2, 1.3, 1.5]) {
          const shown = estimateDelivery(pricing, from, to, multiplier)
          const charged = driverDeliveryFee(settings, haversineKm(from.lat, from.lng, to.lat, to.lng), multiplier)
          expect(shown.fee).toBe(charged)
          expect(shown.travelMin).toBe(estimateTravelMin(haversineKm(from.lat, from.lng, to.lat, to.lng)))
          for (const subtotal of [35, 90, 260]) {
            const app = customerFees(pricing, shown.fee, subtotal)
            const server = splitCustomerFees(settings, charged, subtotal, false)
            expect({ delivery: app.delivery, service: app.service }).toEqual({ delivery: server.deliveryFee, service: server.serviceFee })
          }
        }
      }
      expect(customerFees(pricing, 22, 100, true)).toEqual({ delivery: 0, service: 0 })
    })
  }

  it('shows the cheapest possible fee capped for the customer', () => {
    const pricing = pricingFromSettings(settingsVariants['cap 15, no markup'])
    expect(minimumDeliveryFee(pricing)).toBe(8)
    expect(minimumDeliveryFee(pricing, 2.5)).toBe(15)
  })
})
