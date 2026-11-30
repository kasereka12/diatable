import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { useCart } from '../context/CartContext'
import CartContents from './cart/CartContents'

// Cart drawer: opened on demand (navbar cart icon, mobile "View cart" bar).
// Adding a dish no longer opens it.
export default function CartDrawer() {
  const { t } = useTranslation()
  const { itemCount, isCartOpen, setIsCartOpen } = useCart()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isCartOpen) return
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsCartOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [isCartOpen, setIsCartOpen])

  if (!isCartOpen) return null

  const close = () => setIsCartOpen(false)

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[998]" onClick={close} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className="fixed top-0 right-0 bottom-0 w-full max-w-md z-[999] shadow-2xl flex flex-col"
        style={{ backgroundColor: '#f8f8f8' }}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-baseline gap-3">
            <h2 id="cart-drawer-title" className="font-serif font-black text-xl" style={{ color: '#1f1f1f' }}>
              {t('cart.title')}
            </h2>
            {itemCount > 0 && (
              <span className="text-xs font-bold tabular-nums" style={{ color: '#a04d12' }}>
                {t('cart.items', { count: itemCount })}
              </span>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-black/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a04d12]"
            aria-label={t('cart.close')}
          >
            <X size={20} style={{ color: '#1f1f1f' }} />
          </button>
        </div>

        <CartContents onNavigate={close} />
      </div>
    </>
  )
}
