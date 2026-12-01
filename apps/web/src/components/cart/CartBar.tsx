import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useCart } from '../../context/CartContext'

// Bottom "View cart" bar on the restaurant page below the lg breakpoint,
// Glovo-style. It appears once the cart has items and opens the drawer.
export default function CartBar() {
  const { t } = useTranslation()
  const { itemCount, total, setIsCartOpen, isCartOpen } = useCart()
  const visible = itemCount > 0 && !isCartOpen

  // Lets floating elements (chat button) move up while the bar is on screen.
  useEffect(() => {
    const root = document.documentElement
    if (visible) root.dataset.cartBar = 'on'
    else delete root.dataset.cartBar
    return () => { delete root.dataset.cartBar }
  }, [visible])

  if (!visible) return null

  return (
    <div
      className="lg:hidden fixed inset-x-0 bottom-0 z-[240] px-4 pt-3"
      style={{
        paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
        background: 'linear-gradient(to top, rgba(234,229,217,1) 55%, rgba(234,229,217,0))',
      }}
    >
      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        className="w-full flex items-center gap-3 rounded-full pl-2 pr-5 py-2 shadow-[0_10px_28px_rgba(31,31,31,0.28)] transition-transform active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a04d12]"
        style={{ backgroundColor: '#1f1f1f', color: '#f8f8f8' }}
      >
        <span
          key={itemCount}
          className="cart-bump min-w-10 h-10 px-2 rounded-full flex items-center justify-center text-sm font-black tabular-nums"
          style={{ backgroundColor: '#f4a828', color: '#1f1f1f' }}
          aria-hidden="true"
        >
          {itemCount}
        </span>
        <span className="flex-1 text-left font-semibold text-[0.95rem]">
          {t('cart.view')}
          <span className="sr-only"> · {t('cart.items', { count: itemCount })}</span>
        </span>
        <span className="font-bold tabular-nums text-[0.95rem]">{total.toFixed(2)} MAD</span>
      </button>
    </div>
  )
}
