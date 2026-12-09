import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { OptionGroupInput } from '@diatable/core'

/** A group as edited in the form (numbers as text while typing). */
export interface OptionGroupDraft {
  name: string
  required: boolean
  max: string
  options: { name: string; price: string; is_available: boolean }[]
}

export const emptyGroup = (): OptionGroupDraft => ({ name: '', required: true, max: '1', options: [{ name: '', price: '0', is_available: true }] })

/** Drafts → what saveOptionGroups stores; returns an error key when something is incomplete. */
export function toOptionGroups(drafts: OptionGroupDraft[]): { groups: OptionGroupInput[] } | { error: string } {
  const groups: OptionGroupInput[] = []
  for (const d of drafts) {
    const options = d.options.filter(o => o.name.trim())
    if (!d.name.trim() && options.length === 0) continue
    if (!d.name.trim() || options.length === 0) return { error: 'vd.options_incomplete' }
    const max = Math.max(1, Math.min(options.length, parseInt(d.max) || 1))
    if (options.some(o => !(Number(o.price) >= 0))) return { error: 'vd.options_price' }
    groups.push({
      name: d.name.trim(),
      min_select: d.required ? 1 : 0,
      max_select: max,
      options: options.map(o => ({ name: o.name.trim(), price_delta: Math.round(Number(o.price) * 100) / 100, is_available: o.is_available })),
    })
  }
  return { groups }
}

const C = { dark: '#1f1a17', muted: '#6b5d54', terra: '#a8481c' }
const input = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#a8481c]/40'

/**
 * Vendor editor for a dish's options: groups (Taille, Accompagnement,
 * Boisson…), each required or not, single or multiple choice, with options
 * and their extra price.
 */
export default function DishOptionsEditor({ value, onChange }: { value: OptionGroupDraft[]; onChange: (v: OptionGroupDraft[]) => void }) {
  const { t } = useTranslation()
  const setGroup = (i: number, patch: Partial<OptionGroupDraft>) => onChange(value.map((g, j) => (j === i ? { ...g, ...patch } : g)))
  const setOption = (i: number, k: number, patch: Partial<OptionGroupDraft['options'][number]>) =>
    setGroup(i, { options: value[i].options.map((o, j) => (j === k ? { ...o, ...patch } : o)) })

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-medium" style={{ color: C.muted }}>{t('vd.options_title')}</p>
        <p className="text-xs mt-0.5" style={{ color: 'rgba(80,70,64,0.6)' }}>{t('vd.options_hint')}</p>
      </div>
      {value.map((g, i) => (
        <div key={i} className="rounded-xl border border-gray-200 p-3 space-y-2">
          <div className="flex gap-2 items-center">
            <input className={input} value={g.name} onChange={e => setGroup(i, { name: e.target.value })}
              placeholder={t('vd.options_group_placeholder')} aria-label={t('vd.options_group_name')} style={{ color: C.dark }} />
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={t('vd.options_remove_group')}
              className="text-red-300 hover:text-red-500 p-1"><Trash2 size={15} /></button>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: C.dark }}>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={g.required} onChange={e => setGroup(i, { required: e.target.checked })} className="accent-[#a8481c]" />
              {t('vd.options_required')}
            </label>
            <label className="flex items-center gap-1.5">
              {t('vd.options_max')}
              <input type="number" min="1" max="20" value={g.max} onChange={e => setGroup(i, { max: e.target.value })}
                className="w-14 border border-gray-200 rounded-md px-2 py-1" />
            </label>
          </div>
          {g.options.map((o, k) => (
            <div key={k} className="flex gap-2 items-center">
              <input className={input} value={o.name} onChange={e => setOption(i, k, { name: e.target.value })}
                placeholder={t('vd.options_option_placeholder')} aria-label={t('vd.options_option_name')} style={{ color: C.dark }} />
              <div className="relative w-28 flex-shrink-0">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs" style={{ color: C.muted }}>+</span>
                <input type="number" min="0" step="0.5" value={o.price} onChange={e => setOption(i, k, { price: e.target.value })}
                  aria-label={t('vd.options_option_price')} className="w-full border border-gray-200 rounded-lg pl-5 pr-9 py-2 text-sm" />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs" style={{ color: C.muted }}>MAD</span>
              </div>
              <label className="flex items-center gap-1 text-xs flex-shrink-0" title={t('vd.options_available')} style={{ color: C.muted }}>
                <input type="checkbox" checked={o.is_available} onChange={e => setOption(i, k, { is_available: e.target.checked })} className="accent-[#a8481c]" />
                {t('vd.options_available_short')}
              </label>
              <button type="button" onClick={() => setGroup(i, { options: g.options.filter((_, j) => j !== k) })}
                aria-label={t('vd.options_remove_option')} className="text-red-300 hover:text-red-500 p-1"><Trash2 size={14} /></button>
            </div>
          ))}
          <button type="button" onClick={() => setGroup(i, { options: [...g.options, { name: '', price: '0', is_available: true }] })}
            className="text-xs font-semibold flex items-center gap-1" style={{ color: C.terra }}>
            <Plus size={13} /> {t('vd.options_add_option')}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, emptyGroup()])}
        className="text-xs font-semibold flex items-center gap-1 px-3 py-2 rounded-full border border-dashed" style={{ color: C.terra, borderColor: 'rgba(168,72,28,0.35)' }}>
        <Plus size={13} /> {t('vd.options_add_group')}
      </button>
    </div>
  )
}
