import { useTranslation } from 'react-i18next'
import { useCart } from '../context/CartContext'
import { AlertTriangle, X } from 'lucide-react'

export default function CartSwitchDialog() {
  const { t } = useTranslation()
  const { pendingSwitch, confirmSwitch, cancelSwitch, cart } = useCart()

  if (!pendingSwitch) return null

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={cancelSwitch} />

      {/* Dialog */}
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
        <button
          onClick={cancelSwitch}
          className="absolute top-3 right-3 p-1 rounded-full hover:bg-gray-100 transition"
          aria-label={t('w.cartSwitchDialog.k1')}
        >
          <X size={18} className="text-gray-400" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={20} className="text-amber-600" />
          </div>
          <h3 className="font-semibold text-dark text-lg">{t('w.cartSwitchDialog.k2')}</h3>
        </div>

        <p className="text-gray-600 text-sm mb-6">
          {t('w.cartSwitchDialog.k3')} <strong>{cart.restaurantName}</strong>{t('w.cartSwitchDialog.k4')} <strong>{pendingSwitch.restaurantName}</strong> {t('w.cartSwitchDialog.k5')}
        </p>

        <div className="flex gap-3">
          <button
            onClick={cancelSwitch}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
          >
            {t('w.cartSwitchDialog.k6')}
          </button>
          <button
            onClick={confirmSwitch}
            className="flex-1 px-4 py-2.5 rounded-xl bg-gold text-white text-sm font-medium hover:bg-gold/90 transition"
          >
            {t('w.cartSwitchDialog.k7')}
          </button>
        </div>
      </div>
    </div>
  )
}
