import { describe, expect, it } from 'vitest'
import { LATE_STEP_MIN, liveEta, type EtaOrder } from './liveEta'

// Order placed at 12:00, promised 20 min of kitchen + 15 min of ride = 12:35.
const T0 = new Date('2026-12-15T12:00:00Z').getTime()
const at = (min: number) => new Date(T0 + min * 60_000)
const iso = (min: number) => at(min).toISOString()
const base: EtaOrder = { status: 'pending', delivery_mode: 'delivery', created_at: iso(0), estimated_time: 35, estimated_prep_min: 20 }

describe('liveEta', () => {
  it('starts at the promised time', () => {
    const e = liveEta(base, at(0))!
    expect(e.at).toEqual(at(35))
    expect(e.promised).toEqual(at(35))
    expect(e.late).toBe(false)
  })

  it('stays on the promise while every step is on time', () => {
    expect(liveEta({ ...base, status: 'preparing', confirmed_at: iso(2) }, at(10))!.at).toEqual(at(37))
    expect(liveEta({ ...base, status: 'preparing', confirmed_at: iso(0) }, at(10))!.at).toEqual(at(35))
    expect(liveEta({ ...base, status: 'ready', confirmed_at: iso(0), ready_at: iso(18) }, at(18))!.at).toEqual(at(35))
    expect(liveEta({ ...base, status: 'ready', confirmed_at: iso(0), ready_at: iso(18), picked_up_at: iso(19) }, at(25))!.at).toEqual(at(35))
  })

  it('moves later while the table has not accepted', () => {
    const e = liveEta(base, at(8))!
    expect(e.at).toEqual(at(43))
    expect(e.lateMin).toBe(8)
    expect(e.late).toBe(true)
  })

  it('moves later when the kitchen overruns', () => {
    const e = liveEta({ ...base, status: 'preparing', confirmed_at: iso(0) }, at(26))!
    expect(e.at).toEqual(at(26 + LATE_STEP_MIN + 15))
    expect(e.late).toBe(true)
  })

  it('counts the ride from now when the order waits for its driver', () => {
    const e = liveEta({ ...base, status: 'ready', confirmed_at: iso(0), ready_at: iso(20) }, at(30))!
    expect(e.at).toEqual(at(45))
  })

  it('adds a few minutes when the ride takes longer than planned', () => {
    const e = liveEta({ ...base, status: 'ready', confirmed_at: iso(0), ready_at: iso(20), picked_up_at: iso(20) }, at(40))!
    expect(e.at).toEqual(at(40 + LATE_STEP_MIN))
  })

  it('never shows earlier than the promise', () => {
    const e = liveEta({ ...base, status: 'ready', confirmed_at: iso(0), ready_at: iso(5), picked_up_at: iso(6) }, at(7))!
    expect(e.at).toEqual(at(35))
    expect(e.lateMin).toBe(0)
  })

  it('pick-up: the time the order is ready', () => {
    const p: EtaOrder = { status: 'preparing', delivery_mode: 'pickup', created_at: iso(0), confirmed_at: iso(0), estimated_time: 20, estimated_prep_min: 20 }
    expect(liveEta(p, at(5))!.at).toEqual(at(20))
    expect(liveEta(p, at(25))!.at).toEqual(at(25 + LATE_STEP_MIN))
  })

  it('order for later: the slot, unless the kitchen starts too late', () => {
    const s: EtaOrder = { ...base, scheduled_for: iso(120), status: 'confirmed', confirmed_at: iso(1) }
    expect(liveEta(s, at(30))!.at).toEqual(at(120))
    // Kitchen should have started at 85; at 110 it is not ready yet.
    expect(liveEta(s, at(110))!.at).toEqual(at(110 + LATE_STEP_MIN + 15))
  })

  it('uses the live-traffic estimate as the promise when present', () => {
    const e = liveEta({ ...base, estimated_delivery_at: iso(40) }, at(0))!
    expect(e.promised).toEqual(at(40))
    expect(e.at).toEqual(at(40))
  })

  it('nothing once delivered or cancelled, or without any estimate', () => {
    expect(liveEta({ ...base, status: 'delivered' }, at(10))).toBeNull()
    expect(liveEta({ ...base, status: 'cancelled' }, at(10))).toBeNull()
    expect(liveEta({ status: 'pending', created_at: iso(0) }, at(1))).toBeNull()
  })
})
