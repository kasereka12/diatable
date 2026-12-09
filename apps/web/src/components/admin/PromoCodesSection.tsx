import { dateLocale } from '../../lib/locale'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { Plus, Tag } from 'lucide-react'
import { fetchPromoCodes, fetchPromoUsage, upsertPromoCode, type PromoCode } from '@diatable/core'
import { supabase } from '../../lib/supabase'

// Admin: platform promo codes. The discount comes off the order total and
// is paid by the platform; the vendor is still credited on the subtotal.

type Draft = {
  code: string
  description: string
  kind: PromoCode['kind']
  value: string
  max_discount: string
  min_subtotal: string
  first_order_only: boolean
  starts_at: string
  ends_at: string
  max_uses: string
  per_user_limit: string
  is_active: boolean
}

const EMPTY: Draft = {
  code: '', description: '', kind: 'percent', value: '20', max_discount: '', min_subtotal: '0',
  first_order_only: false, starts_at: '', ends_at: '', max_uses: '', per_user_limit: '1', is_active: true,
}

/** Ready-made "first order" code. */
const WELCOME: Draft = { ...EMPTY, code: 'BIENVENUE', get description() { return i18n.t('w.promoCodesSection.k1') }, kind: 'free_delivery', value: '0', first_order_only: true }

const toDraft = (p: PromoCode): Draft => ({
  code: p.code, description: p.description ?? '', kind: p.kind, value: String(p.value),
  max_discount: p.max_discount != null ? String(p.max_discount) : '', min_subtotal: String(p.min_subtotal),
  first_order_only: p.first_order_only, starts_at: p.starts_at?.slice(0, 10) ?? '', ends_at: p.ends_at?.slice(0, 10) ?? '',
  max_uses: p.max_uses != null ? String(p.max_uses) : '', per_user_limit: String(p.per_user_limit), is_active: p.is_active,
})

function describe(p: PromoCode): string {
  const what = p.kind === 'percent' ? `-${p.value} %` : p.kind === 'fixed' ? `-${p.value} MAD` : i18n.t('w.promoCodesSection.k2')
  const rules = [
    p.max_discount != null ? `max ${p.max_discount} MAD` : null,
    p.min_subtotal > 0 ? i18n.t('w.tpl.promo_from', { amount: p.min_subtotal }) : null,
    p.first_order_only ? i18n.t('w.tpl.promo_first') : null,
    i18n.t('w.tpl.promo_per_user', { count: Math.max(1, p.per_user_limit) }),
  ].filter(Boolean)
  return [what, ...rules].join(' · ')
}

const field = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#c5611a]/40'

export default function PromoCodesSection() {
  const { t } = useTranslation()
  const [codes, setCodes] = useState<PromoCode[]>([])
  const [usage, setUsage] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () => Promise.all([fetchPromoCodes(supabase), fetchPromoUsage(supabase)])
    .then(([c, u]) => { setCodes(c); setUsage(u) })
    .catch(() => setError(t('w.promoCodesSection.k3')))
    .finally(() => setLoading(false))

  useEffect(() => { void load() }, [])

  async function save() {
    if (!draft) return
    const code = draft.code.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) { setError(t('w.promoCodesSection.k4')); return }
    const value = Number(draft.value)
    if (draft.kind === 'percent' && !(value >= 1 && value <= 100)) { setError(t('w.promoCodesSection.k5')); return }
    if (draft.kind === 'fixed' && !(value > 0)) { setError(t('w.promoCodesSection.k6')); return }
    setError(''); setSaving(true)
    try {
      await upsertPromoCode(supabase, {
        code,
        description: draft.description.trim() || null,
        kind: draft.kind,
        value: draft.kind === 'free_delivery' ? 0 : value,
        max_discount: draft.max_discount ? Number(draft.max_discount) : null,
        min_subtotal: Number(draft.min_subtotal) || 0,
        first_order_only: draft.first_order_only,
        restaurant_id: null,
        starts_at: draft.starts_at ? new Date(`${draft.starts_at}T00:00:00`).toISOString() : null,
        ends_at: draft.ends_at ? new Date(`${draft.ends_at}T23:59:59`).toISOString() : null,
        max_uses: draft.max_uses ? parseInt(draft.max_uses) : null,
        per_user_limit: Math.max(1, parseInt(draft.per_user_limit) || 1),
        is_active: draft.is_active,
      })
      setDraft(null)
      await load()
    } catch (e) {
      setError(`Enregistrement impossible : ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setSaving(false)
    }
  }

  async function toggle(p: PromoCode) {
    await upsertPromoCode(supabase, { ...p, is_active: !p.is_active })
    await load()
  }

  const set = (patch: Partial<Draft>) => setDraft(d => (d ? { ...d, ...patch } : d))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-dark">{t('w.promoCodesSection.k7')}</h2>
          <p className="text-sm text-muted">{t('w.promoCodesSection.k8')}</p>
        </div>
        <div className="flex gap-2">
          {!codes.some(c => c.code === 'BIENVENUE') && (
            <button onClick={() => setDraft(WELCOME)} className="px-3 py-2 rounded-lg text-sm font-semibold border border-gray-200">{t('w.promoCodesSection.k9')}</button>
          )}
          <button onClick={() => setDraft(EMPTY)} className="px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 text-white" style={{ backgroundColor: '#c5611a' }}>
            <Plus size={15} /> {t('w.promoCodesSection.k10')}
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {draft && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k11')}
              <input className={field} value={draft.code} onChange={e => set({ code: e.target.value.toUpperCase() })} placeholder="RAMADAN20" />
            </label>
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k12')}
              <select className={field} value={draft.kind} onChange={e => set({ kind: e.target.value as Draft['kind'] })}>
                <option value="percent">{t('w.promoCodesSection.k13')}</option>
                <option value="fixed">{t('w.promoCodesSection.k14')}</option>
                <option value="free_delivery">{t('w.promoCodesSection.k2')}</option>
              </select>
            </label>
            {draft.kind !== 'free_delivery' && (
              <label className="text-xs font-medium text-muted">{draft.kind === 'percent' ? t('w.promoCodesSection.k15') : t('w.promoCodesSection.k16')}
                <input type="number" min="0" className={field} value={draft.value} onChange={e => set({ value: e.target.value })} />
              </label>
            )}
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k17')}
              <input type="number" min="0" className={field} value={draft.max_discount} onChange={e => set({ max_discount: e.target.value })} />
            </label>
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k18')}
              <input type="number" min="0" className={field} value={draft.min_subtotal} onChange={e => set({ min_subtotal: e.target.value })} />
            </label>
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k19')}
              <input type="number" min="1" className={field} value={draft.per_user_limit} onChange={e => set({ per_user_limit: e.target.value })} />
            </label>
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k20')}
              <input type="number" min="1" className={field} value={draft.max_uses} onChange={e => set({ max_uses: e.target.value })} />
            </label>
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k21')}
              <input type="date" className={field} value={draft.starts_at} onChange={e => set({ starts_at: e.target.value })} />
            </label>
            <label className="text-xs font-medium text-muted">{t('w.promoCodesSection.k22')}
              <input type="date" className={field} value={draft.ends_at} onChange={e => set({ ends_at: e.target.value })} />
            </label>
          </div>
          <label className="block text-xs font-medium text-muted">{t('w.promoCodesSection.k23')}
            <input className={field} value={draft.description} onChange={e => set({ description: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.first_order_only} onChange={e => set({ first_order_only: e.target.checked })} className="accent-[#c5611a]" /> {t('w.promoCodesSection.k24')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.is_active} onChange={e => set({ is_active: e.target.checked })} className="accent-[#c5611a]" /> {t('w.promoCodesSection.k25')}</label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => void save()} disabled={saving} className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ backgroundColor: '#c5611a' }}>
              {saving ? t('w.promoCodesSection.k26') : t('w.promoCodesSection.k27')}
            </button>
            <button onClick={() => { setDraft(null); setError('') }} className="px-4 py-2 rounded-lg text-sm border border-gray-200">{t('w.promoCodesSection.k28')}</button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted">{t('w.promoCodesSection.k29')}</p>
      ) : codes.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed rounded-2xl" style={{ borderColor: 'rgba(197,97,26,0.25)' }}>
          <Tag size={32} className="mx-auto mb-2" style={{ color: '#c5611a' }} />
          <p className="text-sm text-muted">{t('w.promoCodesSection.k30')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100">
          {codes.map(p => (
            <div key={p.code} className="flex flex-wrap items-center gap-3 p-4">
              <span className="font-mono font-bold text-sm px-2 py-1 rounded-md" style={{ backgroundColor: 'rgba(197,97,26,0.10)', color: '#a04d12' }}>{p.code}</span>
              <div className="flex-1 min-w-[200px]">
                <p className="text-sm text-dark">{describe(p)}</p>
                <p className="text-xs text-muted">
                  {usage[p.code] ?? 0} {t('w.promoCodesSection.k31')}{p.max_uses ? ` / ${p.max_uses}` : ''}
                  {p.ends_at ? ` · jusqu’au ${new Date(p.ends_at).toLocaleDateString(dateLocale())}` : ''}
                  {p.description ? ` · ${p.description}` : ''}
                </p>
              </div>
              <button onClick={() => void toggle(p)} className={`text-xs font-semibold px-3 py-1.5 rounded-full ${p.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                {p.is_active ? t('w.promoCodesSection.k25') : t('w.promoCodesSection.k32')}
              </button>
              <button onClick={() => setDraft(toDraft(p))} className="text-xs font-semibold" style={{ color: '#c5611a' }}>{t('w.promoCodesSection.k33')}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
