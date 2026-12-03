import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Plus, X } from 'lucide-react'
import {
  dishPrice,
  missingOptionGroup,
  sortOptionGroups,
  toCartOptions,
  type CartOption,
  type MenuItem,
  type MenuOptionGroup,
} from '@diatable/core'

interface Props {
  item: MenuItem
  disabled?: boolean
  onClose: () => void
  onAdd: (item: MenuItem, options: CartOption[], quantity: number) => void
}

/**
 * Choosing a dish's options (size, side, drink…) before adding it to the
 * cart. Required groups must be completed; the price follows the choice.
 * Mounted with key={item.id} so each dish starts from a fresh choice.
 */
export default function DishOptionsModal({ item, disabled, onClose, onAdd }: Props) {
  const { t } = useTranslation()
  const groups = sortOptionGroups(item.menu_option_groups)
  const [selected, setSelected] = useState<string[]>(() =>
    groups.flatMap(g => (g.min_select === 1 && g.max_select === 1 ? g.menu_options.filter(o => o.is_available).slice(0, 1).map(o => o.id) : [])),
  )
  const [quantity, setQuantity] = useState(1)
  const [showMissing, setShowMissing] = useState(false)

  const options = toCartOptions(groups, selected)
  const unit = dishPrice(item) + options.reduce((s, o) => s + o.price, 0)
  const missing = missingOptionGroup(groups, selected)

  function toggle(g: MenuOptionGroup, id: string) {
    setSelected(prev => {
      const inGroup = g.menu_options.map(o => o.id)
      const has = prev.includes(id)
      if (g.max_select === 1) return [...prev.filter(x => !inGroup.includes(x)), ...(has && g.min_select === 0 ? [] : [id])]
      if (has) return prev.filter(x => x !== id)
      if (prev.filter(x => inGroup.includes(x)).length >= g.max_select) return prev
      return [...prev, id]
    })
  }

  const rule = (g: MenuOptionGroup) =>
    g.min_select === 0
      ? g.max_select === 1 ? t('mobile.options.optional_one') : t('mobile.options.optional_many', { count: g.max_select })
      : g.min_select === g.max_select
        ? t('mobile.options.required_exact', { count: g.min_select })
        : t('mobile.options.required_range', { min: g.min_select, max: g.max_select })

  return (
    <div className="fixed inset-0 z-[998] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={item.name}
        className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-xl"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-start gap-3 p-5 pb-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-serif font-bold text-lg" style={{ color: '#1f1f1f' }}>{item.name}</h3>
            {item.description && <p className="text-xs mt-1" style={{ color: '#80716a' }}>{item.description}</p>}
          </div>
          <button onClick={onClose} aria-label={t('mobile.restaurant.photo_close')} className="p-1" style={{ color: '#80716a' }}><X size={20} /></button>
        </div>

        <div className="overflow-y-auto px-5 space-y-5 pb-3">
          {groups.map(g => {
            const bad = showMissing && missing?.id === g.id
            const single = g.max_select === 1
            return (
              <fieldset key={g.id}>
                <legend className="flex w-full items-baseline justify-between gap-3 mb-2">
                  <span className="font-semibold text-sm" style={{ color: '#1f1f1f' }}>{g.name}</span>
                  <span className="text-xs font-medium" style={{ color: bad ? '#d12a2a' : g.min_select > 0 ? '#a04d12' : '#80716a' }}>{rule(g)}</span>
                </legend>
                <div className="divide-y" style={{ borderColor: 'rgba(80,70,64,0.08)' }}>
                  {g.menu_options.map(o => (
                    <label key={o.id} className={`flex items-center gap-3 py-2.5 text-sm ${o.is_available ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}>
                      <input
                        type={single ? 'radio' : 'checkbox'}
                        name={g.id}
                        checked={selected.includes(o.id)}
                        disabled={!o.is_available}
                        onChange={() => toggle(g, o.id)}
                        className="w-4 h-4 accent-[#c5611a]"
                      />
                      <span className="flex-1" style={{ color: '#1f1f1f' }}>{o.name}</span>
                      <span className="text-xs" style={{ color: '#80716a' }}>
                        {!o.is_available ? t('mobile.options.unavailable') : Number(o.price_delta) > 0 ? `+${o.price_delta} MAD` : ''}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )
          })}
        </div>

        <div className="p-5 pt-3 border-t" style={{ borderColor: 'rgba(80,70,64,0.08)' }}>
          {showMissing && missing && (
            <p className="text-xs mb-2 text-center" style={{ color: '#d12a2a' }}>{t('mobile.options.missing', { group: missing.name })}</p>
          )}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <button onClick={() => setQuantity(q => Math.max(1, q - 1))} aria-label={t('mobile.cart.decrease', { name: item.name })}
                className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(80,70,64,0.08)' }}><Minus size={15} /></button>
              <span className="w-6 text-center font-bold text-sm">{quantity}</span>
              <button onClick={() => setQuantity(q => Math.min(50, q + 1))} aria-label={t('mobile.cart.increase', { name: item.name })}
                className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(80,70,64,0.08)' }}><Plus size={15} /></button>
            </div>
            <button
              disabled={disabled}
              onClick={() => {
                if (missing) { setShowMissing(true); return }
                onAdd(item, options, quantity)
                onClose()
              }}
              className="flex-1 py-3 rounded-xl font-bold text-sm disabled:opacity-50"
              style={{ backgroundColor: '#c5611a', color: '#f8f8f8' }}
            >
              {t('mobile.restaurant.photo_add', { price: Math.round(unit * quantity * 100) / 100 })}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
