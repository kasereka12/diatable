import { useTranslation } from 'react-i18next'
import { useCart } from '../../context/CartContext'
import CartContents from './CartContents'

// Always-visible order column on the restaurant page (desktop), Glovo-style:
// adding a dish fills this panel instead of opening a drawer over the menu.
export default function CartPanel() {
  const { t } = useTranslation()
  const { itemCount } = useCart()

  return (
    <aside
      aria-label={t('cart.title')}
      className="rounded-2xl flex flex-col max-h-[calc(100vh-8rem)] shadow-[0_8px_32px_rgba(80,70,64,0.12)]"
      style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.08)' }}
    >
      <div className="flex items-baseline justify-between gap-3 px-5 pt-5 pb-2">
        <h2 className="font-serif font-black text-xl" style={{ color: '#1f1f1f' }}>{t('cart.title')}</h2>
        {itemCount > 0 && (
          <span key={itemCount} className="cart-bump text-xs font-bold tabular-nums" style={{ color: '#a04d12' }}>
            {t('cart.items', { count: itemCount })}
          </span>
        )}
      </div>
      <CartContents emptyHint="menu" />
    </aside>
  )
}
