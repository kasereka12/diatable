import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ShoppingBag } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { cartLineId, DEFAULT_DELIVERY_PRICING, deliverySlotAt, fetchDeliveryPricing, fetchDeliveryTimeSlots, minimumDeliveryFee, optionsLabel, queryKeys } from '@diatable/core'
import { supabase } from '../../lib/supabase'
import { useCart } from '../../context/CartContext'
import QuantityStepper from './QuantityStepper'

interface Props {
  /** Called when the user follows a link out of the cart (closes the drawer). */
  onNavigate?: () => void
  /** Empty-state hint: 'browse' outside a restaurant, 'menu' next to a menu. */
  emptyHint?: 'browse' | 'menu'
}

const fmt = (n: number) => `${n.toFixed(2)} MAD`

// Cart body shared by the restaurant-page panel and the drawer. The parent
// gives it a bounded-height flex column; the item list scrolls inside it.
export default function CartContents({ onNavigate, emptyHint = 'browse' }: Props) {
  const { t } = useTranslation()
  const { cart, itemCount, subtotal, total, updateQuantity, clearCart } = useCart()
  // Same as the app: the lowest fee until the address is known (capped for the customer).
  const pricing = useQuery({ queryKey: queryKeys.deliveryPricing(), queryFn: () => fetchDeliveryPricing(supabase), staleTime: 30 * 60 * 1000 })
  // Same time-of-day rate (lunch, dinner, night) as the checkout, so both show the same 'from' price.
  const slots = useQuery({ queryKey: ['delivery-time-slots'], queryFn: () => fetchDeliveryTimeSlots(supabase), staleTime: 10 * 60 * 1000 })
  const multiplier = deliverySlotAt(slots.data ?? [])?.multiplier ?? 1

  if (itemCount === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center">
        <ShoppingBag size={40} strokeWidth={1.5} style={{ color: '#bd9f87' }} aria-hidden="true" />
        <p className="font-serif font-bold text-lg mt-4" style={{ color: '#1f1f1f' }}>{t('cart.empty_title')}</p>
        <p className="text-sm mt-1.5 max-w-[16rem]" style={{ color: '#80716a' }}>
          {emptyHint === 'menu' ? t('cart.empty_hint_menu') : t('cart.empty_hint')}
        </p>
        {emptyHint === 'browse' && (
          <Link to="/restaurants" onClick={onNavigate} className="btn btn-gold text-sm mt-6">
            {t('cart.explore')}
          </Link>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="px-5 pt-1 pb-3">
        <p className="text-xs" style={{ color: '#80716a' }}>{t('cart.order_from')}</p>
        <p className="text-sm font-bold" style={{ color: '#1f1f1f' }}>{cart.restaurantName}</p>
      </div>

      <ul className="flex-1 min-h-0 overflow-y-auto px-5 divide-y" style={{ borderColor: 'rgba(80,70,64,0.08)' }}>
        {cart.items.map(item => (
          <li key={cartLineId(item)} className="cart-line flex items-center gap-3 py-3.5" style={{ borderColor: 'rgba(80,70,64,0.08)' }}>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-snug" style={{ color: '#1f1f1f' }}>{item.name}</p>
              {item.options?.length ? <p className="text-xs mt-0.5" style={{ color: '#80716a' }}>{optionsLabel(item.options)}</p> : null}
              <p className="text-sm font-bold tabular-nums mt-0.5" style={{ color: '#a04d12' }}>
                {fmt(item.price * item.quantity)}
              </p>
            </div>
            <QuantityStepper
              quantity={item.quantity}
              name={item.name}
              onDecrease={() => updateQuantity(cartLineId(item), item.quantity - 1)}
              onIncrease={() => updateQuantity(cartLineId(item), item.quantity + 1)}
            />
          </li>
        ))}
      </ul>

      <div className="px-5 pt-4 pb-5 border-t" style={{ borderColor: 'rgba(80,70,64,0.10)' }}>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="whitespace-nowrap" style={{ color: '#80716a' }}>{t('cart.subtotal')}</dt>
            <dd className="font-semibold tabular-nums whitespace-nowrap" style={{ color: '#1f1f1f' }}>{fmt(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="whitespace-nowrap" style={{ color: '#80716a' }}>{t('cart.delivery_fee')}</dt>
            <dd className="text-right text-[0.8125rem] leading-snug" style={{ color: '#1f1f1f' }}>{t('mobile.checkout.fee_from', { fee: minimumDeliveryFee(pricing.data ?? DEFAULT_DELIVERY_PRICING, multiplier) })}</dd>
          </div>
        </dl>

        <Link
          to="/checkout"
          onClick={onNavigate}
          className="mt-4 flex items-center justify-between gap-3 w-full rounded-full pl-5 pr-5 py-3.5 font-semibold text-sm whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a04d12]"
          style={{ backgroundColor: '#1f1f1f', color: '#f8f8f8' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#504640' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#1f1f1f' }}
        >
          <span className="flex items-center gap-2">{t('cart.checkout')} <ArrowRight size={16} aria-hidden="true" /></span>
          <span className="tabular-nums">{fmt(total)}</span>
        </Link>

        <button
          type="button"
          onClick={clearCart}
          className="w-full mt-2 py-2 text-xs font-medium transition-colors hover:text-red-700"
          style={{ color: '#80716a' }}
        >
          {t('cart.clear')}
        </button>
      </div>
    </>
  )
}
