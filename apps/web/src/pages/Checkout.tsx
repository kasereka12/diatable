import { track } from '../lib/analytics'
import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { supabase, callEdgeFunction } from '../lib/supabase'
import { cartLineId, checkoutSchema, deliverySlotAt, fetchCartPrepWindow, minimumDeliveryFee, fetchDeliveryTimeSlots, flattenErrors, optionsLabel, previewPromo, shiftWindow, customerFees, pricingFromSettings, DEFAULT_DELIVERY_PRICING } from '@diatable/core'
import { openPaymentWindow } from '../lib/paymentWindow'
import {
  ArrowLeft, ShoppingBag, MapPin, Phone, FileText,
  CreditCard, Smartphone, Banknote, CheckCircle, Clock, Lock,
  Truck, Store, Navigation, X, LocateFixed, ShieldCheck } from 'lucide-react'
import AddressAutocomplete from '../components/AddressAutocomplete'

// Haversine distance in km
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Estimate travel time: ~3 min/km in Casablanca city traffic
function estimateTravelMin(distKm: number) {
  return Math.ceil(distKm * 3)
}

export default function Checkout() {
  const { t } = useTranslation()

  const PAYMENT_METHODS = [
    {
      id: 'cash_on_delivery',
      label: t('checkout.pay_cash'),
      desc: t('checkout.pay_cash_desc'),
      icon: Banknote,
      available: true,
    },
    {
      id: 'card',
      label: t('checkout.pay_card'),
      desc: t('checkout.pay_card_desc'),
      icon: CreditCard,
      available: true,
    },
    {
      id: 'mobile_payment',
      label: t('checkout.pay_mobile'),
      desc: t('checkout.pay_mobile_desc'),
      icon: Smartphone,
      available: false,
    },
  ]

  const {
    cart, itemCount, subtotal, deliveryFee, total,
    deliveryMode, setDeliveryMode, setDeliveryFeeOverride, clearCart
  } = useCart()
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: profile?.full_name || '',
    phone: '',
    address: '',
    addressComplement: '',
    notes: '',
  })
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery')
  const [error,        setError]        = useState('')
  const [fieldErrors,  setFieldErrors]  = useState<Record<string, string>>({})
  const [orderSuccess, setOrderSuccess] = useState<any | null>(null)
  const orderSuccessRef = useRef<any | null>(null)
  useEffect(() => { orderSuccessRef.current = orderSuccess }, [orderSuccess])
  // GPS & estimated time
  const [clientCoords,     setClientCoords]     = useState<{ lat: number; lng: number } | null>(null)
  const [rawQuartier,      setRawQuartier]       = useState<string | null>(null)
  // 'Use my current location' (browser geolocation), for when the address search is not available.
  const [geo, setGeo] = useState<'idle' | 'locating' | 'done' | 'denied' | 'error'>('idle')
  // Card payment (YouCan Pay) — order is created first, then a payment token
  // is requested for it; the embedded form appears while we wait for the
  // youcanpay-webhook Edge Function to confirm payment server-side.
  const [pendingCardOrder, setPendingCardOrder] = useState<any | null>(null)
  const [cardToken,        setCardToken]        = useState<string | null>(null)
  const [paymentUrl,       setPaymentUrl]       = useState<string | null>(null)
  const [preparingPayment, setPreparingPayment] = useState(false)
  const paymentPopupRef = useRef<Window | null>(null)

  const isPickup = deliveryMode === 'pickup'
  const queryClient = useQueryClient()

  // ── Place order mutation ──────────────────────────────────────────────────
  // Delegates to the create-order Edge Function, which recomputes
  // subtotal/delivery_fee/total server-side from real menu_items prices and
  // the delivery-fee formula — the client only sends menu_item_id/quantity,
  // never a price, so it can't fabricate a lower total to under-pay by card.
  const placeOrderMutation = useMutation({
    mutationFn: async (orderPayload: Record<string, unknown>) => {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await callEdgeFunction('create-order', orderPayload, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const known = ['items', 'location', 'promo', 'options', 'schedule', 'not_today', 'sold_out']
        if (known.includes(data.error)) throw new Error(data.error)
        // Unknown refusal: keep the server's reason so it can be reported.
        const detail = data.error === 'order' ? [data.stage, data.code].filter(Boolean).join(' / ') : data.error || data.message
        throw new Error(`order:${res.status}${detail ? ` · ${detail}` : ''}`)
      }
      return data
    },
    onSuccess: async (order) => {
      queryClient.invalidateQueries({ queryKey: ['profile', 'orders'] })

      if (order.payment_method !== 'card') {
        track('purchase', { currency: 'MAD', value: Number(order.total) || 0, transaction_id: order.id, payment_type: 'cash' })
        setOrderSuccess(order)
        clearCart()
        return
      }

      // Card payment: hold off on the success screen and clearing the cart
      // until the webhook confirms payment_status = 'paid'.
      setPendingCardOrder(order)
      await requestPaymentToken(order.id)
    },
    onError: (err) => {
      setError(
        err.message === 'promo' ? t('mobile.checkout.err_promo')
        : err.message === 'options' ? t('mobile.checkout.err_options')
        : err.message === 'items' ? t('checkout.err_items')
        : err.message === 'location' ? t('checkout.err_location')
        : err.message === 'schedule' ? t('mobile.checkout.err_schedule')
        : err.message === 'not_today' ? t('mobile.checkout.err_not_today')
        : err.message === 'sold_out' ? t('mobile.checkout.err_sold_out')
        : `${t('checkout.err_order')}${err.message.startsWith('order:') ? ` (${err.message.slice(6)})` : ''}`,
      )
    },
  })

  // Requests a YouCan Pay token for the given order, entering the
  // card-payment screen once it arrives.
  async function requestPaymentToken(orderId: string) {
    setPreparingPayment(true)
    setCardToken(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await callEdgeFunction('create-payment-token', { order_id: orderId }, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('checkout.err_payment'))
      setCardToken(data.token_id)
      setPaymentUrl(data.payment_url || null)
    } catch (e) {
      setError((e as Error).message)
      setPendingCardOrder(null)
    } finally {
      setPreparingPayment(false)
    }
  }

  // Standalone integration opened as a popup on desktop (an iframe was
  // tried first but YouCan Pay's payment page refuses to be framed — a
  // popup is a separate top-level window, not a frame, so it isn't
  // affected by that restriction). On mobile, openPaymentWindow does a
  // full-page redirect instead, since mobile browsers turn window.open into
  // a second tab anyway.
  function openPaymentPopup() {
    if (!paymentUrl) return
    setError('')
    paymentPopupRef.current = openPaymentWindow(paymentUrl, 'youcanpay_payment')
    if (!paymentPopupRef.current) return // mobile: page is navigating away

    // YouCan Pay never sends a webhook for a declined/abandoned attempt, so
    // the only way this tab finds out the popup is done is by polling
    // .closed — Realtime (below) is what confirms an actual success.
    const poll = setInterval(() => {
      if (paymentPopupRef.current?.closed) {
        clearInterval(poll)
        if (!orderSuccessRef.current) {
          setError(t('w.checkout.k1'))
        }
      }
    }, 800)
  }

  // Once the webhook confirms payment (orderSuccess set), close the popup
  // if the customer left it open.
  useEffect(() => {
    if (orderSuccess && paymentPopupRef.current && !paymentPopupRef.current.closed) {
      paymentPopupRef.current.close()
    }
  }, [orderSuccess])

  // Wait for the youcanpay-webhook Edge Function to mark the order as paid.
  useEffect(() => {
    if (!pendingCardOrder) return

    const channel = supabase
      .channel(`order-payment-${pendingCardOrder.id}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'orders',
        filter: `id=eq.${pendingCardOrder.id}`,
      }, (payload) => {
        if (payload.new.payment_status === 'paid') {
          track('purchase', { currency: 'MAD', value: Number(payload.new.total) || 0, transaction_id: payload.new.id, payment_type: 'card' })
          setOrderSuccess(payload.new)
          clearCart()
          setPendingCardOrder(null)
          setCardToken(null)
        }
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCardOrder?.id])

  // ── Restaurant coords + platform delivery pricing ───────────────────────
  const { data: checkoutData, isLoading: dataLoading } = useQuery({
    queryKey: ['checkout', cart.restaurantId],
    queryFn: async () => {
      const [{ data: restRaw }, { data: settingsRaw }, timeSlots] = await Promise.all([
        supabase.from('restaurants').select('latitude, longitude').eq('id', cart.restaurantId ?? '').maybeSingle(),
        // '*': the customer-fee columns (migration 20261220) are read when present.
        (supabase.from('platform_settings') as any).select('*').eq('id', 1).maybeSingle(),
        fetchDeliveryTimeSlots(supabase),
      ])
      type RestRow = { latitude: number | null; longitude: number | null }
      const rest = restRaw as RestRow | null
      const restaurantCoords = rest?.latitude && rest?.longitude
        ? { lat: Number(rest.latitude), lng: Number(rest.longitude) }
        : null
      const pricing = pricingFromSettings(settingsRaw as Record<string, unknown> | null)
      return { restaurantCoords, pricing, timeSlots }
    },
    enabled: !!cart.restaurantId,
  })

  // Preparation window of the cart: its slowest dish, as entered by the vendor.
  const cartItemIds = cart.items.map(i => i.menuItemId).sort()
  const { data: prepWindow } = useQuery({
    queryKey: ['cartPrepWindow', cartItemIds],
    queryFn: () => fetchCartPrepWindow(supabase, cartItemIds),
    enabled: cartItemIds.length > 0,
  })

  const restaurantCoords = checkoutData?.restaurantCoords ?? null
  const pricing          = checkoutData?.pricing          ?? DEFAULT_DELIVERY_PRICING
  // Time-of-day surcharge (lunch, dinner, night), same rule as create-order.
  const timeMultiplier   = deliverySlotAt(checkoutData?.timeSlots ?? [])?.multiplier ?? 1

  // Distance-based delivery fee: computed live from the real distance between
  // the restaurant and the customer's selected address (base fee + rate/km),
  // capped so far-away addresses don't produce runaway fees.
  const deliveryCalc = (!isPickup && clientCoords && restaurantCoords)
    ? (() => {
        const distanceKm = haversineKm(restaurantCoords.lat, restaurantCoords.lng, clientCoords.lat, clientCoords.lng)
        const travelMin  = estimateTravelMin(distanceKm)
        const rawFee     = pricing.baseFee + pricing.pricePerKm * distanceKm
        const capped     = pricing.maxFee > 0 ? Math.min(rawFee, pricing.maxFee) : rawFee
        // The driver's real fee; the customer pays a capped delivery fee + a service fee.
        const fees       = customerFees(pricing, Math.round(capped * timeMultiplier), subtotal)
        return { distanceKm, travelMin, fee: fees.delivery, serviceFee: fees.service }
      })()
    : null

  const estimatedTime = deliveryCalc && prepWindow
    ? { prep: prepWindow, travel: deliveryCalc.travelMin, total: shiftWindow(prepWindow, deliveryCalc.travelMin), distance: deliveryCalc.distanceKm.toFixed(1) }
    : null

  useEffect(() => {
    setDeliveryFeeOverride(deliveryCalc ? deliveryCalc.fee : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryCalc?.fee, isPickup, setDeliveryFeeOverride])

  // ── Promo code: checked for this cart and fee; create-order applies the same rule ──
  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState<string | null>(null)
  const { data: promo, isFetching: promoChecking, isError: promoError } = useQuery({
    queryKey: ['promoPreview', promoCode, cart.restaurantId, subtotal, deliveryFee],
    queryFn: () => previewPromo(supabase, { code: promoCode as string, restaurantId: cart.restaurantId as string, subtotal, deliveryFee }),
    enabled: !!promoCode && !!cart.restaurantId && !!user,
  })
  const discount = promo?.ok ? promo.discount : 0
  const serviceFee = !isPickup ? deliveryCalc?.serviceFee ?? 0 : 0
  const grandTotal = Math.max(0, Math.round((total + serviceFee - discount) * 100) / 100)

  function locateMe() {
    if (!('geolocation' in navigator)) { setGeo('error'); return }
    setGeo('locating')
    navigator.geolocation.getCurrentPosition(
      pos => {
        setClientCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setRawQuartier(null)
        if (!form.address.trim()) updateForm('address', t('checkout.current_location_address'))
        setGeo('done')
      },
      err => setGeo(err.code === err.PERMISSION_DENIED ? 'denied' : 'error'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    )
  }

  const handlePlaceSelect = useCallback((place: { lat: number; lng: number; quartier?: string; address?: string }) => {
    setClientCoords({ lat: place.lat, lng: place.lng })
    setRawQuartier(place.quartier || '')
  }, [])

  function updateForm(key: string, value: string) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) { navigate('/connexion'); return }
    if (itemCount === 0) return
    track('begin_checkout', { currency: 'MAD', items: itemCount })

    setError('')
    setFieldErrors({})
    const cleanPhone = form.phone.replace(/[\s\-\.]/g, '')
    const result = checkoutSchema.safeParse({
      name:              form.name,
      phone:             cleanPhone,
      address:           form.address,
      addressComplement: form.addressComplement,
      notes:             form.notes,
      deliveryMode,
    })
    if (!result.success) {
      setFieldErrors(flattenErrors(result.error))
      setError(t('checkout.err_fields'))
      return
    }

    placeOrderMutation.mutate({
      restaurant_id:    cart.restaurantId,
      items: cart.items.map(item => ({
        menu_item_id: item.menuItemId,
        quantity:     item.quantity,
        option_ids:   (item.options ?? []).map(o => o.id),
      })),
      promo_code:       promo?.ok ? promo.code : null,
      payment_method:   paymentMethod,
      delivery_mode:    deliveryMode,
      delivery_address: isPickup ? 'Retrait sur place' : `${form.address}, ${form.addressComplement}`,
      delivery_phone:   form.phone,
      delivery_notes:   form.notes,
      customer_name:    form.name,
      delivery_zone:    rawQuartier || null,
      delivery_lat:     !isPickup ? clientCoords?.lat ?? null : null,
      delivery_lng:     !isPickup ? clientCoords?.lng ?? null : null,
    })
  }

  // Card payment in progress: order created, waiting on the customer to pay
  // and on the webhook to confirm it server-side.
  if (pendingCardOrder && !orderSuccess) {
    return (
      <div className="min-h-screen bg-cream pt-24 flex items-center justify-center px-6">
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-black/[0.05] max-w-md w-full">
          <h1 className="font-serif text-xl font-bold text-dark mb-1 text-center">{t('checkout.card_payment_title')}</h1>
          <p className="text-muted text-sm mb-6 text-center">
            {t('checkout.card_payment_sub', { total: grandTotal.toFixed(2) })}
          </p>

          {preparingPayment || !cardToken || !paymentUrl ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-8 h-8 border-3 border-gold/30 border-t-gold rounded-full animate-spin" />
            </div>
          ) : (
            <button
              type="button"
              onClick={openPaymentPopup}
              className="btn btn-gold w-full justify-center text-sm"
            >
              {t('w.checkout.k3')}
            </button>
          )}

          {error && <p className="text-red-500 text-xs mt-3 text-center">{error}</p>}

          <button
            onClick={() => { setPendingCardOrder(null); setCardToken(null); setError('') }}
            className="text-xs text-muted hover:text-dark mt-5 mx-auto block"
          >
            {t('checkout.card_payment_cancel')}
          </button>
        </div>
      </div>
    )
  }

  // Success screen
  if (orderSuccess) {
    const estLabel = orderSuccess.estimated_time ? `${orderSuccess.estimated_time} min` : null

    return (
      <div className="min-h-screen bg-cream pt-24 flex items-center justify-center px-6">
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-black/[0.05] max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6">
            <CheckCircle size={40} className="text-green-500" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-dark mb-2">{t('checkout.success_title')}</h1>
          <p className="text-muted text-sm mb-2">
            {t('checkout.success_sub', { id: orderSuccess.id.slice(0, 8) })}
          </p>
          <p className="text-muted text-sm mb-6">
            {orderSuccess.delivery_mode === 'pickup'
              ? t('checkout.success_pickup')
              : t('checkout.success_delivery')
            }
          </p>

          {estLabel && (
            <div className="bg-cream rounded-xl p-4 mb-6">
              <div className="flex items-center gap-2 text-sm text-dark">
                <Clock size={16} className="text-gold" />
                <span className="font-semibold">{t('checkout.est_label', { time: estLabel })}</span>
              </div>
            </div>
          )}

          <div className="flex gap-3">
            <Link to="/mes-commandes" className="btn btn-gold flex-1 justify-center text-sm">
              {t('checkout.track')}
            </Link>
            <Link to="/restaurants" className="btn btn-dark flex-1 justify-center text-sm">
              {t('checkout.continue')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Empty cart
  if (itemCount === 0) {
    return (
      <div className="min-h-screen bg-cream pt-24 flex items-center justify-center px-6">
        <div>
          <ShoppingBag size={56} className="text-muted/30 mx-auto mb-4" />
          <h1 className="font-serif text-2xl font-bold text-dark mb-2">{t('checkout.empty_title')}</h1>
          <p className="text-muted text-sm mb-6">{t('checkout.empty_sub')}</p>
          <Link to="/restaurants" className="btn btn-gold text-sm">
            {t('checkout.explore')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white min-h-screen pb-16">
      {/* Header band */}
      <div className="bg-[#faf7f2] border-b border-[#e7e5e4] pt-28 pb-7">
        <div className="max-w-6xl mx-auto px-5 md:px-8">
          <Link to="/restaurants" className="text-[#5b5b60] text-sm font-bold hover:text-[#121212] transition-colors inline-flex items-center gap-1.5">
            <ArrowLeft size={16} /> {t('checkout.back')}
          </Link>
          <h1 className="mt-2.5 font-serif text-[clamp(2rem,4vw,2.75rem)] font-black leading-tight text-[#121212]">{t('checkout.title')}</h1>
          <p className="text-[#5b5b60] mt-1">{t('checkout.order_at', { name: cart.restaurantName })}</p>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8">

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem] gap-8 items-start">
            {/* Left: Form */}
            <div className="space-y-5">

              {/* Delivery mode selector */}
              <div className="bg-white rounded-2xl p-6 md:px-7 border border-[#e7e5e4]">
                <h2 className="font-bold text-[#121212] text-[19px] mb-5 flex items-center gap-3">
                  <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-[#121212] text-sm font-extrabold text-white">1</span> {t('checkout.delivery_mode')}
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('delivery')}
                    className={`flex items-center gap-3.5 p-4 rounded-xl border-2 text-left transition-all ${deliveryMode === 'delivery'
                      ? 'border-[#121212] bg-white'
                      : 'border-[#e7e5e4] hover:border-[#a8a29e]'
                      }`}
                  >
                    <div className={`w-11 h-11 flex-none rounded-[10px] flex items-center justify-center ${deliveryMode === 'delivery' ? 'bg-[#fbefe6]' : 'bg-[#f4f4f5]'
                      }`}>
                      <Truck size={24} className={deliveryMode === 'delivery' ? 'text-[#c5611a]' : 'text-[#5b5b60]'} />
                    </div>
                    <div>
                      <p className={`text-sm font-bold ${deliveryMode === 'delivery' ? 'text-dark' : 'text-muted'}`}>
                        {t('checkout.delivery')}
                      </p>
                      <p className="text-xs text-muted mt-0.5">{t('checkout.delivery_desc')}</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMode('pickup')}
                    className={`flex items-center gap-3.5 p-4 rounded-xl border-2 text-left transition-all ${deliveryMode === 'pickup'
                      ? 'border-[#121212] bg-white'
                      : 'border-[#e7e5e4] hover:border-[#a8a29e]'
                      }`}
                  >
                    <div className={`w-11 h-11 flex-none rounded-[10px] flex items-center justify-center ${deliveryMode === 'pickup' ? 'bg-[#fbefe6]' : 'bg-[#f4f4f5]'
                      }`}>
                      <Store size={24} className={deliveryMode === 'pickup' ? 'text-[#c5611a]' : 'text-[#5b5b60]'} />
                    </div>
                    <div>
                      <p className={`text-sm font-bold ${deliveryMode === 'pickup' ? 'text-dark' : 'text-muted'}`}>
                        {t('checkout.pickup')}
                      </p>
                      <p className="text-xs text-muted mt-0.5">{t('checkout.pickup_desc')}</p>
                      <p className="text-xs font-semibold text-green-600 mt-1">{t('checkout.free')}</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Restaurant location not configured — vendor will contact */}
              {!isPickup && !restaurantCoords && !dataLoading && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
                  <Phone size={20} className="text-amber-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-amber-800">{t('checkout.no_zones_title')}</p>
                    <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                      {t('checkout.no_zones_desc')}
                    </p>
                  </div>
                </div>
              )}

              {/* Delivery / Contact info */}
              <div className="bg-white rounded-2xl p-6 md:px-7 border border-[#e7e5e4]">
                <h2 className="font-bold text-[#121212] text-[19px] mb-5 flex items-center gap-3">
                  {isPickup
                    ? <><span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-[#121212] text-sm font-extrabold text-white">2</span> {t('checkout.contact_info')}</>
                    : <><span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-[#121212] text-sm font-extrabold text-white">2</span> {t('checkout.delivery_info')}</>
                  }
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[13px] font-extrabold text-[#121212] mb-1.5">
                      {t('checkout.full_name')} <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={e => updateForm('name', e.target.value)}
                      placeholder={t('checkout.full_name')}
                      className="w-full border-[1.5px] border-[#e7e5e4] rounded-[10px] px-4 py-3 text-sm text-dark focus:outline-none focus:border-[#121212]"
                    />
                    {fieldErrors.name && <p className="text-red-500 text-xs mt-1">{fieldErrors.name}</p>}
                  </div>
                  <div>
                    <label className="block text-[13px] font-extrabold text-[#121212] mb-1.5">
                      {t('checkout.phone')} <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={e => updateForm('phone', e.target.value)}
                      placeholder="+212 6XX XX XX XX"
                      required
                      className={`w-full border-[1.5px] rounded-[10px] px-4 py-3 text-sm text-dark focus:outline-none ${form.phone && !/^(\+212|0)(5|6|7)\d{8}$/.test(form.phone.replace(/[\s\-\.]/g, ''))
                          ? 'border-red-300 focus:ring-red-300'
                          : 'border-[#e7e5e4] focus:border-[#121212]'
                        }`}
                    />
                    {(form.phone && !/^(\+212|0)(5|6|7)\d{8}$/.test(form.phone.replace(/[\s\-\.]/g, ''))) || fieldErrors.phone ? (
                      <p className="text-red-500 text-xs mt-1">{fieldErrors.phone || t('checkout.phone_format_hint')}</p>
                    ) : null}
                  </div>

                  {!isPickup && (
                    <>
                      <div className="md:col-span-2">
                        <label className="block text-[13px] font-extrabold text-[#121212] mb-1.5">
                          {t('checkout.address')} <span className="text-red-400">*</span>
                        </label>
                        <AddressAutocomplete
                          value={form.address}
                          onChange={val => updateForm('address', val)}
                          onPlaceSelect={handlePlaceSelect}
                        />
                        <button
                          type="button"
                          onClick={locateMe}
                          disabled={geo === 'locating'}
                          className="mt-2 inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-dark hover:border-[#c5611a] disabled:opacity-60"
                        >
                          <LocateFixed size={15} className="text-[#c5611a]" />
                          {geo === 'locating' ? t('checkout.locating') : t('checkout.use_current_location')}
                        </button>
                        {geo === 'done' && <p className="text-green-700 text-xs mt-1" role="status">{t('checkout.location_done')}</p>}
                        {geo === 'denied' && <p className="text-red-500 text-xs mt-1" role="status">{t('checkout.location_denied')}</p>}
                        {geo === 'error' && <p className="text-red-500 text-xs mt-1" role="status">{t('checkout.location_error')}</p>}
                        {fieldErrors.address && <p className="text-red-500 text-xs mt-1">{fieldErrors.address}</p>}
                        <p className="text-xs text-muted mt-1.5 flex items-center gap-1">
                          <Navigation size={10} /> {t('checkout.phone_hint')}
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[13px] font-extrabold text-[#121212] mb-1.5">
                          {t('checkout.address_complement')} <span className="text-red-400">*</span>
                        </label>
                        <input
                          type="text"
                          value={form.addressComplement}
                          onChange={e => updateForm('addressComplement', e.target.value)}
                          placeholder={t('checkout.address_complement_placeholder')}
                          className="w-full border-[1.5px] border-[#e7e5e4] rounded-[10px] px-4 py-3 text-sm text-dark focus:outline-none focus:border-[#121212]"
                        />
                        {fieldErrors.addressComplement && (
                          <p className="text-red-500 text-xs mt-1">{fieldErrors.addressComplement}</p>
                        )}
                      </div>

                    </>
                  )}

                  {isPickup && (
                    <div className="md:col-span-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3 flex items-center gap-3">
                      <Store size={18} className="text-green-600 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-green-800">{t('checkout.pickup_ready', { name: cart.restaurantName })}</p>
                        <p className="text-xs text-green-600 mt-0.5">{t('checkout.pickup_ready_desc')}</p>
                      </div>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="block text-[13px] font-extrabold text-[#121212] mb-1.5">
                      <FileText size={12} className="inline mr-1" /> {t('checkout.notes')}
                    </label>
                    <textarea
                      value={form.notes}
                      onChange={e => updateForm('notes', e.target.value)}
                      placeholder={isPickup
                        ? t('checkout.notes_pickup')
                        : t('checkout.notes_delivery')
                      }
                      rows={2}
                      className="w-full border-[1.5px] border-[#e7e5e4] rounded-[10px] px-4 py-3 text-sm text-dark focus:outline-none focus:border-[#121212] resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Estimated time card */}
              {!isPickup && estimatedTime && (
                <div className="bg-[#fbefe6] rounded-2xl p-5 md:px-7">
                  <h3 className="font-serif font-bold text-dark text-sm mb-3 flex items-center gap-2">
                    <Clock size={16} className="text-[#c5611a]" /> {t('checkout.est_time_title')}
                  </h3>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-white rounded-xl p-3">
                      <p className="text-lg font-bold text-dark">{t('checkout.minutes_range', estimatedTime.prep)}</p>
                      <p className="text-xs text-muted">{t('checkout.prep')}</p>
                    </div>
                    <div className="bg-white rounded-xl p-3">
                      <p className="text-lg font-bold text-dark">{estimatedTime.travel} {t('w.checkout.k5')}</p>
                      <p className="text-xs text-muted">{t('checkout.travel', { distance: estimatedTime.distance })}</p>
                    </div>
                    <div className="bg-[#c5611a] rounded-xl p-3">
                      <p className="text-lg font-bold text-white">{t('checkout.minutes_range', estimatedTime.total)}</p>
                      <p className="text-xs text-white/85 font-semibold">{t('checkout.total_estimated')}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment methods */}
              <div className="bg-white rounded-2xl p-6 md:px-7 border border-[#e7e5e4]">
                <h2 className="font-bold text-[#121212] text-[19px] mb-5 flex items-center gap-3">
                  <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-[#121212] text-sm font-extrabold text-white">3</span> {t('checkout.payment_title')}
                </h2>
                <div className="space-y-3">
                  {PAYMENT_METHODS.map(method => (
                    <label
                      key={method.id}
                      className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${!method.available
                        ? 'opacity-50 cursor-not-allowed border-gray-100 bg-gray-50'
                        : paymentMethod === method.id
                          ? 'border-[#121212] bg-white'
                          : 'border-[#e7e5e4] hover:border-[#a8a29e]'
                        }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={method.id}
                        checked={paymentMethod === method.id}
                        onChange={() => method.available && setPaymentMethod(method.id)}
                        disabled={!method.available}
                        className="accent-[#121212] w-[18px] h-[18px]"
                      />
                      <div className="w-10 h-10 rounded-[10px] bg-[#f4f4f5] flex items-center justify-center flex-shrink-0">
                        <method.icon size={20} className={method.available ? 'text-[#121212]' : 'text-gray-300'} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-dark">{method.label}</span>
                          {!method.available && (
                            <span className="bg-dark/10 text-dark/50 text-[0.6rem] font-bold px-2 py-0.5 rounded-full uppercase flex items-center gap-1">
                              <Lock size={8} /> {t('checkout.coming_soon')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted mt-0.5">{method.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Order summary */}
            <div>
              <div className="bg-white rounded-[18px] border border-[#e7e5e4] sticky top-24 overflow-hidden shadow-[0_12px_30px_-18px_rgba(0,0,0,0.25)]">
                <div className="bg-[#fbefe6] px-6 py-4">
                  <h2 className="font-serif font-black text-[#121212] text-[22px] leading-tight">{t('checkout.summary')}</h2>
                  <p className="text-sm text-[#5b5b60] mt-0.5 truncate">{cart.restaurantName}</p>
                </div>
                <div className="p-6">

                {/* Mode badge */}
                <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg text-xs font-bold bg-[#f4f4f5] text-[#121212]">
                  {isPickup ? <Store size={14} /> : <Truck size={14} />}
                  {isPickup ? t('checkout.mode_pickup') : t('checkout.mode_delivery')}
                </div>

                <div className="space-y-3 mb-5">
                  {cart.items.map(item => (
                    <div key={cartLineId(item)} className="flex justify-between text-sm">
                      <span className="text-dark">
                        <span className="font-semibold">{item.quantity}x</span> {item.name}
                        {item.options?.length ? <span className="block text-xs text-muted">{optionsLabel(item.options)}</span> : null}
                      </span>
                      <span className="text-dark font-semibold flex-shrink-0 ml-3">
                        {(item.price * item.quantity).toFixed(2)} MAD
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-black/[0.06] pt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted">{t('checkout.subtotal')}</span>
                    <span className="text-dark">{subtotal.toFixed(2)} MAD</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted">
                      {isPickup ? t('checkout.pickup_fee') : t('checkout.delivery_fee')}
                    </span>
                    <span className={`font-semibold ${isPickup ? 'text-green-600' : 'text-dark'}`}>
                      {isPickup
                        ? t('checkout.free')
                        : deliveryCalc
                          ? `${deliveryFee.toFixed(2)} MAD`
                          : t('mobile.checkout.fee_from', { fee: minimumDeliveryFee(pricing, timeMultiplier) })
                      }
                    </span>
                  </div>

                  {serviceFee > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">{t('checkout.service_fee')}</span>
                      <span className="font-semibold text-dark">{serviceFee.toFixed(2)} MAD</span>
                    </div>
                  )}

                  {discount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">{t('mobile.checkout.discount')} ({promo?.ok ? promo.code : ''})</span>
                      <span className="font-semibold text-green-600">-{discount.toFixed(2)} MAD</span>
                    </div>
                  )}

                  {/* Estimated time in summary */}
                  {!isPickup && estimatedTime && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted flex items-center gap-1"><Clock size={12} /> {t('checkout.estimated')}</span>
                      <span className="text-dark font-semibold">{t('checkout.minutes_range', estimatedTime.total)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-lg pt-2 border-t border-black/[0.06]">
                    <span className="font-extrabold text-[#121212]">{t('checkout.total')}</span>
                    <span className="font-extrabold text-[#121212]">{grandTotal.toFixed(2)} MAD</span>
                  </div>
                </div>

                {/* Promo code */}
                <div className="mt-4">
                  {promoCode && promo?.ok ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 bg-green-50 text-green-700 text-sm">
                      <span className="font-semibold">{t('mobile.checkout.promo_applied', { code: promo.code, amount: promo.discount })}</span>
                      <button type="button" onClick={() => { setPromoCode(null); setPromoInput('') }} aria-label={t('mobile.checkout.promo_remove')}><X size={14} /></button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <input
                          value={promoInput}
                          onChange={e => { setPromoInput(e.target.value.toUpperCase()); if (promoCode) setPromoCode(null) }}
                          placeholder={t('mobile.checkout.promo_title')}
                          aria-label={t('mobile.checkout.promo_title')}
                          className="flex-1 min-w-0 border-[1.5px] border-[#e7e5e4] rounded-[10px] px-3 py-2.5 text-sm uppercase focus:outline-none focus:border-[#121212]"
                        />
                        <button
                          type="button"
                          disabled={!promoInput.trim() || promoChecking}
                          onClick={() => { if (!user) { navigate('/connexion'); return } setPromoCode(promoInput.trim().toUpperCase()) }}
                          className="px-4 py-2.5 rounded-[10px] text-sm font-extrabold border-[1.5px] border-[#121212] disabled:opacity-50"
                        >
                          {promoChecking ? '…' : t('mobile.checkout.promo_apply')}
                        </button>
                      </div>
                      {promoCode && promo && !promo.ok && <p className="text-red-500 text-xs mt-1.5">{t(`mobile.checkout.promo_${promo.reason}`)}</p>}
                      {promoCode && promoError && <p className="text-red-500 text-xs mt-1.5">{t('mobile.checkout.promo_invalid')}</p>}
                    </>
                  )}
                </div>

                {error && (
                  <p className="text-red-500 text-xs mt-3">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={placeOrderMutation.isPending}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#c5611a] py-4 text-base font-extrabold text-white transition-colors hover:bg-[#a04d12] mt-5 disabled:opacity-50"
                >
                  <ShieldCheck size={17} aria-hidden="true" />
                  {placeOrderMutation.isPending ? t('checkout.confirming') : t('checkout.confirm')}
                </button>

                <p className="text-center text-xs text-muted mt-3">
                  {t('legal.accept_order')}{' '}
                  <Link to="/cgv" target="_blank" className="underline hover:text-[#c5611a]">{t('legal.cgv_link')}</Link>.
                </p>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
