import { useTranslation } from 'react-i18next'
import { Minus, Plus, Trash2 } from 'lucide-react'

interface Props {
  quantity: number
  name: string
  onDecrease: () => void
  onIncrease: () => void
  /** 'solid' on menu rows (terracotta pill), 'quiet' inside the cart list. */
  tone?: 'solid' | 'quiet'
}

// − qty + control. At quantity 1 the minus becomes a bin: one more tap removes the line.
export default function QuantityStepper({ quantity, name, onDecrease, onIncrease, tone = 'quiet' }: Props) {
  const { t } = useTranslation()
  const solid = tone === 'solid'
  const btn =
    'w-9 h-9 flex items-center justify-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a04d12]'

  return (
    <div
      className="inline-flex items-center rounded-full p-0.5"
      style={solid
        ? { backgroundColor: '#1f1f1f', color: '#f8f8f8' }
        : { backgroundColor: '#eae5d9', color: '#1f1f1f' }}
    >
      <button
        type="button"
        onClick={onDecrease}
        className={`${btn} ${solid ? 'hover:bg-white/15' : 'hover:bg-black/[0.07]'}`}
        aria-label={quantity === 1 ? t('cart.remove', { name }) : t('cart.decrease', { name })}
      >
        {quantity === 1 ? <Trash2 size={15} /> : <Minus size={15} />}
      </button>
      <span className="min-w-[1.75rem] text-center text-sm font-bold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrease}
        className={`${btn} ${solid ? 'hover:bg-white/15' : 'hover:bg-black/[0.07]'}`}
        aria-label={t('cart.increase', { name })}
      >
        <Plus size={15} />
      </button>
    </div>
  )
}
