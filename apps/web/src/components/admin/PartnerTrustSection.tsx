import { dateLocale } from '../../lib/locale'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react'
import { RETENTION_PRESETS, type PartnerRole } from '@diatable/core'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useDriverDocumentUrls } from '../../hooks/useDriverDocumentUrls'

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any

// Admin: partner files (drivers and DiaTable Home Chef cooks). Deposit
// settings and accounts, identities and deposits to check, retentions with
// a reason, refunds. Migration 20261220.

const ROLE_LABEL: Record<PartnerRole, string> = { get driver() { return i18n.t('w.partnerTrustSection.k1') }, get homecook() { return i18n.t('w.partnerTrustSection.k2') } }
const input = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-[#a8481c]/40'
const card = 'bg-white rounded-2xl p-5 shadow-sm border border-black/[0.05]'
const mad = (n: number) => `${Number(n).toFixed(2)} MAD`
const date = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Thumbs({ paths, labels }: { paths: (string | null)[]; labels: string[] }) {
  const urls = useDriverDocumentUrls(paths)
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {labels.map((label, i) => urls[i] ? (
        <a key={label} href={urls[i] as string} target="_blank" rel="noreferrer" className="block w-24 rounded-lg overflow-hidden border border-black/[0.08] hover:border-[#a8481c]/50">
          <img loading="lazy" decoding="async" src={urls[i] as string} alt={label} className="w-full h-16 object-cover" />
          <p className="text-[0.65rem] text-center py-0.5 text-muted">{label}</p>
        </a>
      ) : <span key={label} className="w-24 h-[84px] rounded-lg bg-black/[0.04] text-[0.65rem] text-muted flex items-center justify-center">{label}</span>)}
    </div>
  )
}

function Settings() {
  const { t } = useTranslation()
  const toast = useToast()
  const [s, setS] = useState<Record<string, any> | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    db.from('platform_settings').select('*').eq('id', 1).maybeSingle().then(({ data }: any) => setS(data ?? {}))
  }, [])

  if (!s) return null
  if (!('driver_deposit_amount' in s)) {
    return <div className={card}><p className="text-sm text-muted">{t('w.partnerTrustSection.k3')}</p></div>
  }
  const set = (k: string, v: unknown) => setS(prev => ({ ...prev, [k]: v }))
  const save = async (extra: Record<string, unknown> = {}) => {
    setSaving(true)
    const { error } = await db.from('platform_settings').update({
      driver_deposit_amount: Number(s.driver_deposit_amount) || 0,
      homecook_deposit_amount: Number(s.homecook_deposit_amount) || 0,
      deposit_min_pct: Number(s.deposit_min_pct) || 0,
      enforce_partner_checks: !!s.enforce_partner_checks,
      ...extra,
    }).eq('id', 1)
    setSaving(false)
    if (error) toast.error(error.message); else { toast.success(t('w.partnerTrustSection.k4')); setS(prev => ({ ...prev, ...extra })) }
  }

  return (
    <div className={`${card} space-y-4`}>
      <h3 className="font-bold text-dark">{t('w.partnerTrustSection.k5')}</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-xs text-gray-500">{t('w.partnerTrustSection.k6')}
          <input type="number" min="0" className={`${input} mt-1`} value={s.driver_deposit_amount} onChange={e => set('driver_deposit_amount', e.target.value)} />
        </label>
        <label className="text-xs text-gray-500">{t('w.partnerTrustSection.k7')}
          <input type="number" min="0" className={`${input} mt-1`} value={s.homecook_deposit_amount} onChange={e => set('homecook_deposit_amount', e.target.value)} />
        </label>
        <label className="text-xs text-gray-500">{t('w.partnerTrustSection.k8')}
          <input type="number" min="0" max="100" className={`${input} mt-1`} value={s.deposit_min_pct} onChange={e => set('deposit_min_pct', e.target.value)} />
        </label>
      </div>
      <label className="flex items-start gap-3 text-sm text-dark cursor-pointer">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#a8481c]" checked={!!s.enforce_partner_checks} onChange={e => set('enforce_partner_checks', e.target.checked)} />
        <span><strong>{t('w.partnerTrustSection.k9')}</strong> {t('w.partnerTrustSection.k10')}</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => void save()} disabled={saving} className="flex items-center gap-2 bg-[#a8481c] text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-[#d9722a] disabled:opacity-50"><Save size={14} /> {t('w.partnerTrustSection.k11')}</button>
        <span className="text-xs text-muted">{t('w.partnerTrustSection.k12')}{s.driver_terms_version}{t('w.partnerTrustSection.k13')}{s.homecook_terms_version}</span>
        <button onClick={() => void save({ driver_terms_version: Number(s.driver_terms_version) + 1 })} className="text-xs font-semibold text-[#a8481c] hover:underline">{t('w.partnerTrustSection.k14')}</button>
        <button onClick={() => void save({ homecook_terms_version: Number(s.homecook_terms_version) + 1 })} className="text-xs font-semibold text-[#a8481c] hover:underline">{t('w.partnerTrustSection.k15')}</button>
      </div>
    </div>
  )
}

function Accounts() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const [rows, setRows] = useState<any[]>([])
  const [draft, setDraft] = useState({ label: '', holder: '', number: '', note: '' })
  const load = useCallback(() => {
    db.from('deposit_accounts').select('*').order('sort_order').order('label').then(({ data }: any) => setRows(data ?? []))
  }, [])
  useEffect(load, [load])

  const add = async () => {
    if (!draft.label.trim() || !draft.holder.trim() || !draft.number.trim()) { toast.error('Nom, titulaire et numéro requis'); return }
    const { error } = await db.from('deposit_accounts').insert({ ...draft, note: draft.note.trim() || null, sort_order: rows.length })
    if (error) toast.error(error.message); else { setDraft({ label: '', holder: '', number: '', note: '' }); load() }
  }
  const toggle = async (r: any) => { await db.from('deposit_accounts').update({ is_active: !r.is_active }).eq('id', r.id); load() }
  const remove = async (r: any) => {
    if (!(await confirm(t('w.tpl.delete_account', { label: r.label })))) return
    await db.from('deposit_accounts').delete().eq('id', r.id); load()
  }

  return (
    <div className={`${card} space-y-3`}>
      <h3 className="font-bold text-dark">{t('w.partnerTrustSection.k16')}</h3>
      <p className="text-xs text-muted">{t('w.partnerTrustSection.k17')}</p>
      {rows.map(r => (
        <div key={r.id} className={`flex items-center gap-3 rounded-xl border border-black/[0.06] px-3 py-2 ${r.is_active ? '' : 'opacity-50'}`}>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-dark">{r.label} · {r.holder}</p>
            <p className="text-xs text-muted truncate">{r.number}{r.note ? ` · ${r.note}` : ''}</p>
          </div>
          <button onClick={() => void toggle(r)} className="text-xs font-semibold text-[#a8481c]">{r.is_active ? t('w.partnerTrustSection.k18') : t('w.partnerTrustSection.k19')}</button>
          <button onClick={() => void remove(r)} aria-label={t('w.partnerTrustSection.k20')} className="text-red-500"><Trash2 size={15} /></button>
        </div>
      ))}
      <div className="grid sm:grid-cols-4 gap-2">
        <input className={input} placeholder={t('w.partnerTrustSection.k21')} value={draft.label} onChange={e => setDraft({ ...draft, label: e.target.value })} />
        <input className={input} placeholder={t('w.partnerTrustSection.k22')} value={draft.holder} onChange={e => setDraft({ ...draft, holder: e.target.value })} />
        <input className={input} placeholder={t('w.partnerTrustSection.k23')} value={draft.number} onChange={e => setDraft({ ...draft, number: e.target.value })} />
        <input className={input} placeholder={t('w.partnerTrustSection.k24')} value={draft.note} onChange={e => setDraft({ ...draft, note: e.target.value })} />
      </div>
      <button onClick={() => void add()} className="flex items-center gap-2 text-sm font-semibold text-[#a8481c]"><Plus size={14} /> {t('w.partnerTrustSection.k25')}</button>
    </div>
  )
}

function IdentityRow({ row, onDone }: { row: any; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const review = async (approve: boolean) => {
    let reason: string | null = null
    if (!approve) { reason = window.prompt(t('w.partnerTrustSection.k26')) ?? null; if (reason === null) return }
    const { error } = await db.rpc('admin_review_identity', { p_profile: row.profile_id, p_approve: approve, p_reason: reason })
    if (error) toast.error(error.message); else { toast.success(approve ? t('w.partnerTrustSection.k27') : t('w.partnerTrustSection.k28')); onDone() }
  }
  return (
    <div className="rounded-xl border border-black/[0.06] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-dark flex-1">{row.profile?.full_name || row.profile?.email || row.profile_id} <span className="text-xs text-muted">{t('w.partnerTrustSection.k29')} {row.id_number || '—'} · {date(row.submitted_at)}</span></p>
        <button onClick={() => void review(true)} className="flex items-center gap-1 text-xs font-semibold text-white bg-green-600 rounded-lg px-3 py-1.5"><Check size={13} /> {t('w.partnerTrustSection.k30')}</button>
        <button onClick={() => void review(false)} className="flex items-center gap-1 text-xs font-semibold text-red-600 border border-red-200 rounded-lg px-3 py-1.5"><X size={13} /> {t('w.partnerTrustSection.k31')}</button>
      </div>
      <Thumbs paths={[row.front_path, row.back_path, row.selfie_path]} labels={['Recto', 'Verso', 'Selfie']} />
    </div>
  )
}

function DepositRow({ row, onDone }: { row: any; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const review = async (approve: boolean) => {
    let reason: string | null = null
    if (!approve) { reason = window.prompt(t('w.partnerTrustSection.k26')) ?? null; if (reason === null) return }
    const { error } = await db.rpc('admin_review_deposit', { p_deposit: row.id, p_approve: approve, p_reason: reason })
    if (error) toast.error(error.message); else { toast.success(approve ? t('w.partnerTrustSection.k32') : t('w.partnerTrustSection.k33')); onDone() }
  }
  return (
    <div className="rounded-xl border border-black/[0.06] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold text-dark flex-1">
          {row.profile?.full_name || row.profile?.email || row.profile_id} <span className="text-xs text-muted">· {ROLE_LABEL[row.role as PartnerRole]} · {mad(row.amount)} {t('w.partnerTrustSection.k34')} {row.reference} · {date(row.created_at)}</span>
        </p>
        <button onClick={() => void review(true)} className="flex items-center gap-1 text-xs font-semibold text-white bg-green-600 rounded-lg px-3 py-1.5"><Check size={13} /> {t('w.partnerTrustSection.k30')}</button>
        <button onClick={() => void review(false)} className="flex items-center gap-1 text-xs font-semibold text-red-600 border border-red-200 rounded-lg px-3 py-1.5"><X size={13} /> {t('w.partnerTrustSection.k31')}</button>
      </div>
      <Thumbs paths={[row.proof_path]} labels={['Reçu']} />
    </div>
  )
}

function Partners({ movements, onDone }: { movements: any[]; onDone: () => void }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const [partners, setPartners] = useState<{ id: string; role: PartnerRole; name: string }[]>([])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState({ code: 'fault', pct: '2', reason: '' })

  useEffect(() => {
    Promise.all([
      db.from('delivery_drivers').select('profile_id, full_name').eq('type', 'external').not('profile_id', 'is', null),
      db.from('restaurants').select('owner_id, name').eq('type', 'homecook').not('owner_id', 'is', null),
    ]).then(([d, r]: any[]) => {
      const list = [
        ...(d.data ?? []).map((x: any) => ({ id: x.profile_id, role: 'driver' as const, name: x.full_name })),
        ...(r.data ?? []).map((x: any) => ({ id: x.owner_id, role: 'homecook' as const, name: x.name })),
      ]
      setPartners(list.sort((a, b) => a.name.localeCompare(b.name)))
    })
  }, [])

  const balance = useMemo(() => {
    const m = new Map<string, number>()
    for (const x of movements) m.set(`${x.profile_id}:${x.role}`, (m.get(`${x.profile_id}:${x.role}`) ?? 0) + Number(x.amount))
    return m
  }, [movements])

  const shown = partners.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()))

  const apply = async (p: { id: string; role: PartnerRole; name: string }) => {
    const pct = Number(form.pct)
    if (!form.reason.trim() || !(pct > 0)) { toast.error('Pourcentage et motif requis'); return }
    if (!(await confirm(t('w.tpl.retain_confirm', { pct, name: p.name, reason: form.reason }), { title: t('w.partnerTrustSection.k35'), confirmLabel: t('w.partnerTrustSection.k36') }))) return
    const { data, error } = await db.rpc('admin_apply_retention', { p_profile: p.id, p_role: p.role, p_pct: pct, p_reason: form.reason.trim(), p_reason_code: form.code, p_suspend: false })
    if (error) toast.error(error.message); else { toast.success(t('w.tpl.retain_done', { amount: mad(Number(data)) })); setForm({ ...form, reason: '' }); onDone() }
  }

  return (
    <div className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="font-bold text-dark flex-1">{t('w.partnerTrustSection.k37')}</h3>
        <input className={`${input} max-w-xs`} placeholder={t('w.partnerTrustSection.k38')} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="divide-y divide-black/[0.06]">
        {shown.map(p => {
          const key = `${p.id}:${p.role}`
          const presets = RETENTION_PRESETS[p.role]
          const history = movements.filter(m => m.profile_id === p.id && m.role === p.role)
          return (
            <div key={key} className="py-2">
              <button onClick={() => { setOpen(open === key ? null : key); setForm({ code: presets[0].code, pct: String(presets[0].pct), reason: '' }) }} className="w-full flex items-center gap-3 text-left">
                <span className="flex-1 text-sm font-semibold text-dark">{p.name} <span className="text-xs text-muted">· {ROLE_LABEL[p.role]}</span></span>
                <span className="text-sm font-semibold text-dark tabular-nums">{mad(balance.get(key) ?? 0)}</span>
              </button>
              {open === key && (
                <div className="mt-3 space-y-3 rounded-xl bg-black/[0.02] p-3">
                  <div className="grid sm:grid-cols-[1fr_90px_2fr_auto] gap-2 items-end">
                    <label className="text-xs text-gray-500">{t('w.partnerTrustSection.k39')}
                      <select className={`${input} mt-1`} value={form.code} onChange={e => {
                        const pr = presets.find(x => x.code === e.target.value)
                        setForm({ ...form, code: e.target.value, pct: String(pr?.pct ?? form.pct) })
                      }}>
                        {presets.map(pr => <option key={pr.code} value={pr.code}>{pr.label} ({pr.pct} %)</option>)}
                      </select>
                    </label>
                    <label className="text-xs text-gray-500">%
                      <input type="number" min="0.5" max="100" step="0.5" className={`${input} mt-1`} value={form.pct} onChange={e => setForm({ ...form, pct: e.target.value })} />
                    </label>
                    <label className="text-xs text-gray-500">{t('w.partnerTrustSection.k40')}
                      <input className={`${input} mt-1`} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder={t('w.partnerTrustSection.k41')} />
                    </label>
                    <button onClick={() => void apply(p)} className="bg-red-600 text-white text-sm font-semibold px-4 py-2 rounded-xl">{t('w.partnerTrustSection.k42')}</button>
                  </div>
                  {form.code === 'food_poisoning' && <p className="text-xs text-red-600">{t('w.partnerTrustSection.k43')}</p>}
                  <div className="space-y-1">
                    {history.length === 0 && <p className="text-xs text-muted">{t('w.partnerTrustSection.k44')}</p>}
                    {history.map(m => (
                      <p key={m.id} className="text-xs text-dark flex justify-between gap-3">
                        <span>{date(m.created_at)} · {m.kind === 'deposit' ? t('w.partnerTrustSection.k45') : m.kind === 'retention' ? t('w.partnerTrustSection.k46') : m.kind === 'refund' ? t('w.partnerTrustSection.k47') : t('w.partnerTrustSection.k48')}{m.reason ? ` · ${m.reason}` : ''}</span>
                        <span className={`tabular-nums font-semibold ${m.amount >= 0 ? 'text-green-700' : 'text-red-600'}`}>{m.amount >= 0 ? '+' : ''}{mad(m.amount)}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {shown.length === 0 && <p className="text-sm text-muted py-2">{t('w.partnerTrustSection.k49')}</p>}
      </div>
    </div>
  )
}

export default function PartnerTrustSection({ identity = true, money = true, settings = true }: { identity?: boolean; money?: boolean; settings?: boolean }) {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const [identities, setIdentities] = useState<any[]>([])
  const [deposits, setDeposits] = useState<any[]>([])
  const [refunds, setRefunds] = useState<any[]>([])
  const [movements, setMovements] = useState<any[]>([])
  const [missing, setMissing] = useState(false)

  const load = useCallback(() => {
    const who = 'profile:profiles!profile_id(full_name, email)'
    Promise.all([
      db.from('identity_documents').select(`*, ${who}`).eq('status', 'pending').order('submitted_at'),
      db.from('partner_deposits').select(`*, ${who}`).eq('status', 'pending').order('created_at'),
      db.from('deposit_refunds').select(`*, ${who}`).eq('status', 'requested').order('created_at'),
      db.from('deposit_movements').select('*').order('created_at', { ascending: false }).limit(2000),
    ]).then(([i, d, r, m]: any[]) => {
      setMissing(!!i.error && /identity_documents|schema cache|does not exist/i.test(i.error.message))
      setIdentities(i.data ?? []); setDeposits(d.data ?? []); setRefunds(r.data ?? []); setMovements(m.data ?? [])
    })
  }, [])
  useEffect(load, [load])

  const pay = async (row: any) => {
    if (!(await confirm(t('w.tpl.refund_confirm', { name: row.profile?.full_name || t('w.partnerTrustSection.k51') }), { title: t('w.partnerTrustSection.k47'), confirmLabel: t('w.partnerTrustSection.k52') }))) return
    const { data, error } = await db.rpc('admin_pay_refund', { p_refund: row.id })
    if (error) toast.error(error.message); else { toast.success(t('w.tpl.refunded', { amount: mad(Number(data)) })); load() }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="t-h3 text-dark">{t('w.partnerTrustSection.k53')}</h2>
          <p className="text-sm text-muted mt-0.5">{t('w.partnerTrustSection.k54')}</p>
        </div>
        <button onClick={load} aria-label={t('w.partnerTrustSection.k55')} className="p-2 rounded-lg hover:bg-black/[0.04]"><RefreshCw size={16} /></button>
      </div>
      {missing && <div className={card}><p className="text-sm text-muted">{t('w.partnerTrustSection.k56')}</p></div>}

      {identity && <div className={`${card} space-y-3`}>
        <h3 className="font-bold text-dark">{t('w.partnerTrustSection.k57')}{identities.length})</h3>
        {identities.length === 0 ? <p className="text-sm text-muted">{t('w.partnerTrustSection.k58')}</p> : identities.map(r => <IdentityRow key={r.profile_id} row={r} onDone={load} />)}
      </div>}

      {money && <div className={`${card} space-y-3`}>
        <h3 className="font-bold text-dark">{t('w.partnerTrustSection.k59')}{deposits.length})</h3>
        {deposits.length === 0 ? <p className="text-sm text-muted">{t('w.partnerTrustSection.k58')}</p> : deposits.map(r => <DepositRow key={r.id} row={r} onDone={load} />)}
      </div>}

      {money && refunds.length > 0 && (
        <div className={`${card} space-y-2`}>
          <h3 className="font-bold text-dark">{t('w.partnerTrustSection.k60')}{refunds.length})</h3>
          {refunds.map(r => (
            <div key={r.id} className="flex items-center gap-3 rounded-xl border border-black/[0.06] px-3 py-2">
              <p className="flex-1 text-sm text-dark">{r.profile?.full_name || r.profile?.email} <span className="text-xs text-muted">· {ROLE_LABEL[r.role as PartnerRole]} · {date(r.created_at)}</span></p>
              <button onClick={() => void pay(r)} className="text-xs font-semibold text-white bg-[#a8481c] rounded-lg px-3 py-1.5">{t('w.partnerTrustSection.k61')}</button>
            </div>
          ))}
          <p className="text-xs text-muted">{t('w.partnerTrustSection.k62')}</p>
        </div>
      )}

      {identity && <Partners movements={movements} onDone={load} />}
      {money && <Accounts />}
      {settings && <Settings />}
    </div>
  )
}
