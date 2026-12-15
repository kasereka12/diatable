import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Download, RefreshCw, Star } from 'lucide-react'
import { supabase, callEdgeFunction } from '../../lib/supabase'
import { dateLocale } from '../../lib/locale'
import PaginationControls from '../ui/PaginationControls'
import { DATA_CHANGED_EVENT } from '../../hooks/useLiveCatalog'

// Sections added for the staff teams (migration 20261225_admin_insights.sql):
// incidents (quality), finances (finance), restaurant follow-up (sales),
// growth (marketing), audit log (super admin).

const INK = '#1f1a17'
const CARD = '#fffdf9'
const LINE = '#e8dfd2'
const TERRA = '#a8481c'
const MUTED = '#6b5d54'

/* eslint-disable @typescript-eslint/no-explicit-any */
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase as any).rpc(fn, args)

const mad = (n: number | string | null | undefined) => `${Number(n || 0).toLocaleString(dateLocale(), { maximumFractionDigits: 2 })} MAD`
const when = (iso: string) => new Date(iso).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[22px] p-5 ${className}`} style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>{children}</div>
}

function Header({ title, sub, onRefresh, children }: { title: string; sub?: string; onRefresh?: () => void; children?: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <h2 className="t-h2" style={{ color: INK }}>{title}</h2>
        {sub && <p className="mt-1 text-[15px]" style={{ color: MUTED }}>{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        {children}
        {onRefresh && (
          <button onClick={onRefresh} aria-label={t('w.adminDashboard.k36')} className="w-10 h-10 rounded-full flex items-center justify-center border hover:bg-black/[0.04]" style={{ borderColor: LINE }}>
            <RefreshCw size={16} />
          </button>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <p className="text-[13px]" style={{ color: MUTED }}>{label}</p>
      <p className="mt-2 font-serif font-black text-[1.7rem] leading-none" style={{ color: INK }}>{value}</p>
      {hint && <p className="mt-2 text-xs" style={{ color: MUTED }}>{hint}</p>}
    </Card>
  )
}

function Problem({ msg }: { msg: string }) {
  return <p className="rounded-2xl px-4 py-3 text-sm mb-4" style={{ backgroundColor: '#fbeae6', color: '#7a1d12' }}>{msg}</p>
}

/** "This month / last month / 30 days / 90 days" → [from, to). */
type Period = 'month' | 'last_month' | 'd30' | 'd90'
function range(p: Period): { from: string; to: string } {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  if (p === 'month') return { from: start.toISOString(), to: new Date(now.getTime() + 86400000).toISOString() }
  if (p === 'last_month') return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(), to: start.toISOString() }
  const days = p === 'd30' ? 30 : 90
  return { from: new Date(now.getTime() - days * 86400000).toISOString(), to: new Date(now.getTime() + 86400000).toISOString() }
}
function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { t } = useTranslation()
  return (
    <select value={value} onChange={e => onChange(e.target.value as Period)} aria-label={t('w.ins.period')}
      className="h-10 rounded-full border-[1.5px] bg-white px-4 text-sm font-semibold outline-none focus:border-[#1f1a17]" style={{ borderColor: '#d9cfc2', color: INK }}>
      <option value="month">{t('w.ins.p_month')}</option>
      <option value="last_month">{t('w.ins.p_last_month')}</option>
      <option value="d30">{t('w.ins.p_30')}</option>
      <option value="d90">{t('w.ins.p_90')}</option>
    </select>
  )
}

/** Downloads rows as a CSV file (opens in Excel). */
function downloadCsv(name: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const csv = '﻿' + [header, ...rows].map(r => r.map(esc).join(';')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url)
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[22px]" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
      <table className="w-full text-sm">
        <thead>
          <tr style={{ borderBottom: `1px solid ${LINE}` }}>
            {head.map(h => <th key={h} className="px-4 py-3 text-left text-[13px] font-semibold whitespace-nowrap" style={{ color: MUTED }}>{h}</th>)}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
const td = 'px-4 py-3 whitespace-nowrap'

// ── Quality: incidents + driver ratings ─────────────────────────────────────
export function SectionIncidents() {
  const { t } = useTranslation()
  const [rows, setRows] = useState<any[]>([])
  const [ratings, setRatings] = useState<any[]>([])
  const [low, setLow] = useState<any[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const [inc, rev] = await Promise.all([
      rpc('admin_incidents'),
      supabase.from('driver_reviews').select('order_id, driver_id, rating, tags, comment, created_at, driver:delivery_drivers(full_name)').order('created_at', { ascending: false }).limit(500),
    ])
    if (inc.error) setError(inc.error.message)
    setRows(inc.data ?? [])
    const reviews = (rev.data ?? []) as any[]
    const by = new Map<string, { id: string; name: string; sum: number; n: number; low: number }>()
    for (const r of reviews) {
      const e = by.get(r.driver_id) ?? { id: r.driver_id, name: r.driver?.full_name ?? '—', sum: 0, n: 0, low: 0 }
      e.sum += r.rating; e.n += 1; if (r.rating <= 2) e.low += 1
      by.set(r.driver_id, e)
    }
    setRatings([...by.values()].sort((a, b) => a.sum / a.n - b.sum / b.n))
    setLow(reviews.filter(r => r.rating <= 2).slice(0, 10))
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])
  // New driver rating or a run's change: reload live (signal from useLiveCatalog).
  useEffect(() => {
    const onChange = (e: Event) => {
      const scope = (e as CustomEvent<{ scope?: string } | null>).detail?.scope
      if (!scope || scope === 'driver_reviews') void load()
    }
    window.addEventListener(DATA_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChange)
  }, [load])

  const reason = (r: any) => r.kind === 'locked' ? t('w.ins.inc_locked', { n: r.attempts }) : t(`w.ins.defer_${r.reason ?? 'no_answer'}`)
  const pageRows = rows.slice(page * 12, page * 12 + 12)

  return (
    <div>
      <Header title={t('w.ins.incidents')} sub={t('w.ins.incidents_sub')} onRefresh={load} />
      {error && <Problem msg={error} />}
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Stat label={t('w.ins.inc_locked_count')} value={rows.filter(r => r.kind === 'locked').length} />
        <Stat label={t('w.ins.inc_deferred_count')} value={rows.filter(r => r.kind === 'deferred').length} />
        <Stat label={t('w.ins.drivers_low')} value={ratings.filter(r => r.sum / r.n < 3.5).length} hint={t('w.ins.drivers_low_hint')} />
      </div>

      <h3 className="t-h3 mb-3">{t('w.ins.inc_list')}</h3>
      {loading ? <Card><p style={{ color: MUTED }}>…</p></Card> : rows.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : (
        <>
          <Table head={[t('w.ins.c_date'), t('w.ins.c_order'), t('w.ins.c_problem'), t('w.ins.c_restaurant'), t('w.ins.c_driver'), t('w.ins.c_customer'), t('w.ins.c_status')]}>
            {pageRows.map(r => (
              <tr key={r.order_id + r.kind} style={{ borderBottom: `1px solid ${LINE}` }}>
                <td className={td}>{when(r.happened_at)}</td>
                <td className={`${td} font-bold`}>#{String(r.order_id).slice(0, 8).toUpperCase()}</td>
                <td className={td}><span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: r.kind === 'locked' ? '#b42318' : '#b45309' }}><AlertTriangle size={14} />{reason(r)}</span></td>
                <td className={td}>{r.restaurant_name ?? '—'}</td>
                <td className={td}>{r.driver_name ?? '—'}</td>
                <td className={td}>{r.customer_name ?? '—'}{r.customer_phone ? <span className="block text-xs" style={{ color: MUTED }}>{r.customer_phone}</span> : null}</td>
                <td className={td}>{r.status}</td>
              </tr>
            ))}
          </Table>
          <PaginationControls page={page} totalPages={Math.max(1, Math.ceil(rows.length / 12))} onPageChange={setPage} className="mt-4" />
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2 mt-8">
        <div>
          <h3 className="t-h3 mb-3">{t('w.ins.driver_ratings')}</h3>
          {ratings.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : (
            <Table head={[t('w.ins.c_driver'), t('w.ins.c_avg'), t('w.ins.c_reviews'), t('w.ins.c_low')]}>
              {ratings.slice(0, 15).map(r => (
                <tr key={r.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                  <td className={`${td} font-semibold`}>{r.name}</td>
                  <td className={td}><span className="inline-flex items-center gap-1 font-bold" style={{ color: r.sum / r.n < 3.5 ? '#b42318' : INK }}><Star size={13} style={{ color: TERRA, fill: TERRA }} />{(r.sum / r.n).toFixed(1)}</span></td>
                  <td className={td}>{r.n}</td>
                  <td className={td}>{r.low}</td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <div>
          <h3 className="t-h3 mb-3">{t('w.ins.low_reviews')}</h3>
          <div className="space-y-3">
            {low.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : low.map(r => (
              <Card key={r.order_id} className="!p-4">
                <p className="text-sm font-bold">{r.driver?.full_name ?? '—'} · {'★'.repeat(r.rating)}</p>
                {r.comment && <p className="text-sm mt-1" style={{ color: '#4a3f38' }}>{r.comment}</p>}
                <p className="text-xs mt-1" style={{ color: MUTED }}>{when(r.created_at)}{r.tags?.length ? ` · ${r.tags.join(', ')}` : ''}</p>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Finance: platform figures + cash held by drivers ────────────────────────
export function SectionFinance() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('month')
  const [rev, setRev] = useState<any | null>(null)
  const [cash, setCash] = useState<any[]>([])
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)

  const load = useCallback(async () => {
    setError('')
    const { from, to } = range(period)
    const [r, c] = await Promise.all([rpc('admin_revenue', { p_from: from, p_to: to }), rpc('admin_driver_cash', { p_from: from, p_to: to })])
    if (r.error || c.error) setError((r.error || c.error).message)
    setRev((r.data ?? [])[0] ?? null)
    setCash(c.data ?? [])
    setPage(0)
  }, [period])
  useEffect(() => { void load() }, [load])

  const margin = rev ? Number(rev.markup) + Number(rev.service_fees) + Number(rev.delivery_fees) - Number(rev.driver_fees) - Number(rev.discounts) + Number(rev.card_commission) : 0
  const owedTotal = cash.reduce((s, c) => s + Number(c.owed), 0)

  return (
    <div>
      <Header title={t('w.ins.finance')} sub={t('w.ins.finance_sub')} onRefresh={load}><PeriodPicker value={period} onChange={setPeriod} /></Header>
      {error && <Problem msg={error} />}
      {rev && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">
            <Stat label={t('w.ins.f_orders')} value={rev.orders} hint={t('w.ins.f_split', { card: rev.card_orders, cash: rev.cash_orders })} />
            <Stat label={t('w.ins.f_gross')} value={mad(rev.gross)} />
            <Stat label={t('w.ins.f_vendors')} value={mad(rev.dishes_vendor)} hint={t('w.ins.f_vendors_hint')} />
            <Stat label={t('w.ins.f_margin')} value={mad(margin)} hint={t('w.ins.f_margin_hint')} />
          </div>
          <Card className="mb-8">
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              {[
                [t('w.ins.f_markup'), rev.markup], [t('w.ins.f_service'), rev.service_fees], [t('w.ins.f_delivery_paid'), rev.delivery_fees],
                [t('w.ins.f_drivers_paid'), rev.driver_fees], [t('w.ins.f_discounts'), -Number(rev.discounts)], [t('w.ins.f_commission'), rev.card_commission],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-4" style={{ borderBottom: `1px solid ${LINE}`, paddingBottom: 8 }}>
                  <dt style={{ color: MUTED }}>{k}</dt><dd className="font-bold tabular-nums">{mad(v as number)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
        <div>
          <h3 className="t-h3">{t('w.ins.driver_cash')}</h3>
          <p className="text-sm" style={{ color: MUTED }}>{t('w.ins.driver_cash_sub', { amount: mad(owedTotal) })}</p>
        </div>
        {cash.length > 0 && (
          <button onClick={() => downloadCsv('caisse-livreurs.csv', [t('w.ins.c_driver'), t('w.ins.c_phone'), t('w.ins.c_runs'), t('w.ins.c_cash_runs'), t('w.ins.c_collected'), t('w.ins.c_earned'), t('w.ins.c_owed')],
            cash.map(c => [c.driver_name, c.driver_phone, c.runs, c.cash_runs, c.collected, c.earned, c.owed]))}
            className="rounded-full px-4 py-2 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: INK }}>
            <Download size={15} /> {t('w.ins.export')}
          </button>
        )}
      </div>
      {cash.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : (
        <>
          <Table head={[t('w.ins.c_driver'), t('w.ins.c_runs'), t('w.ins.c_cash_runs'), t('w.ins.c_collected'), t('w.ins.c_earned'), t('w.ins.c_owed')]}>
            {cash.slice(page * 12, page * 12 + 12).map(c => (
              <tr key={c.driver_id} style={{ borderBottom: `1px solid ${LINE}` }}>
                <td className={`${td} font-semibold`}>{c.driver_name ?? '—'}{c.driver_phone ? <span className="block text-xs font-normal" style={{ color: MUTED }}>{c.driver_phone}</span> : null}</td>
                <td className={td}>{c.runs}</td>
                <td className={td}>{c.cash_runs}</td>
                <td className={`${td} tabular-nums`}>{mad(c.collected)}</td>
                <td className={`${td} tabular-nums`}>{mad(c.earned)}</td>
                <td className={`${td} tabular-nums font-bold`} style={{ color: Number(c.owed) > 0 ? TERRA : INK }}>{mad(c.owed)}</td>
              </tr>
            ))}
          </Table>
          <PaginationControls page={page} totalPages={Math.max(1, Math.ceil(cash.length / 12))} onPageChange={setPage} className="mt-4" />
        </>
      )}
    </div>
  )
}

// ── Sales: where each restaurant stands and how it performs ─────────────────
type Stage = 'pending' | 'empty' | 'paused' | 'live'
const stageOf = (r: any): Stage => !r.is_verified ? 'pending' : Number(r.dishes) === 0 ? 'empty' : !r.is_active ? 'paused' : 'live'
const STAGE_COLOR: Record<Stage, string> = { pending: '#b45309', empty: '#b42318', paused: MUTED, live: '#2f6b3a' }

export function SectionPipeline() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('d30')
  const [rows, setRows] = useState<any[]>([])
  const [stage, setStage] = useState<'all' | Stage>('all')
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)

  const load = useCallback(async () => {
    setError('')
    const { from, to } = range(period)
    const { data, error: err } = await rpc('admin_restaurant_performance', { p_from: from, p_to: to })
    if (err) setError(err.message)
    setRows(data ?? [])
  }, [period])
  useEffect(() => { void load() }, [load])
  useEffect(() => { setPage(0) }, [stage, period])

  const counts = useMemo(() => rows.reduce((m: Record<string, number>, r) => { const s = stageOf(r); m[s] = (m[s] ?? 0) + 1; return m }, {}), [rows])
  const shown = stage === 'all' ? rows : rows.filter(r => stageOf(r) === stage)

  return (
    <div>
      <Header title={t('w.ins.pipeline')} sub={t('w.ins.pipeline_sub')} onRefresh={load}><PeriodPicker value={period} onChange={setPeriod} /></Header>
      {error && <Problem msg={error} />}
      <div className="flex flex-wrap gap-2 mb-5">
        {(['all', 'pending', 'empty', 'paused', 'live'] as const).map(s => (
          <button key={s} onClick={() => setStage(s)} aria-pressed={stage === s}
            className="rounded-full px-4 py-2 text-sm font-semibold border-[1.5px]"
            style={stage === s ? { backgroundColor: INK, borderColor: INK, color: '#fff' } : { borderColor: '#d9cfc2', color: INK }}>
            {t(`w.ins.stage_${s}`)} <span className="opacity-70">{s === 'all' ? rows.length : counts[s] ?? 0}</span>
          </button>
        ))}
        {shown.length > 0 && (
          <button onClick={() => downloadCsv('restaurants.csv', [t('w.ins.c_restaurant'), t('w.ins.c_stage'), t('w.ins.c_city'), t('w.ins.c_phone'), 'Email', t('w.ins.c_dishes'), t('w.ins.c_orders'), t('w.ins.c_revenue'), t('w.ins.c_views'), t('w.ins.c_avg'), t('w.ins.c_plan')],
            shown.map(r => [r.name, t(`w.ins.stage_${stageOf(r)}`), r.location, r.phone, r.owner_email, r.dishes, r.orders, r.revenue, r.views, r.rating, r.plan]))}
            className="ml-auto rounded-full px-4 py-2 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: INK }}>
            <Download size={15} /> {t('w.ins.export')}
          </button>
        )}
      </div>
      {shown.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : (
        <>
          <Table head={[t('w.ins.c_restaurant'), t('w.ins.c_stage'), t('w.ins.c_dishes'), t('w.ins.c_orders'), t('w.ins.c_revenue'), t('w.ins.c_views'), t('w.ins.c_avg'), t('w.ins.c_plan')]}>
            {shown.slice(page * 15, page * 15 + 15).map(r => {
              const s = stageOf(r)
              return (
                <tr key={r.restaurant_id} style={{ borderBottom: `1px solid ${LINE}` }}>
                  <td className={td}><span className="font-semibold">{r.name}</span><span className="block text-xs" style={{ color: MUTED }}>{[r.location, r.phone || r.owner_email].filter(Boolean).join(' · ')}</span></td>
                  <td className={td}><span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: STAGE_COLOR[s] }}><span className="w-2 h-2 rounded-full" style={{ backgroundColor: STAGE_COLOR[s] }} />{t(`w.ins.stage_${s}`)}</span></td>
                  <td className={td}>{r.dishes}</td>
                  <td className={td}>{r.orders}</td>
                  <td className={`${td} tabular-nums`}>{mad(r.revenue)}</td>
                  <td className={td}>{r.views}</td>
                  <td className={td}>{r.rating ?? '—'}</td>
                  <td className={td}>{r.plan}</td>
                </tr>
              )
            })}
          </Table>
          <PaginationControls page={page} totalPages={Math.max(1, Math.ceil(shown.length / 15))} onPageChange={setPage} className="mt-4" />
        </>
      )}
    </div>
  )
}

// ── Quality: punctuality of tables and delivery times of drivers ───────────
// admin_prep_punctuality / admin_driver_delivery_times (migration
// 20261234_order_timing.sql): super admin and quality team.
const mins = (n: number | string | null | undefined) => (n == null ? '—' : `${Number(n).toLocaleString(dateLocale(), { maximumFractionDigits: 1 })} min`)

export function SectionTiming() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('d30')
  const [tables, setTables] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    const { from, to } = range(period)
    const [p, d] = await Promise.all([
      rpc('admin_prep_punctuality', { p_from: from, p_to: to }),
      rpc('admin_driver_delivery_times', { p_from: from, p_to: to }),
    ])
    if (p.error || d.error) setError((p.error ?? d.error).message)
    setTables(p.data ?? [])
    setDrivers(d.data ?? [])
  }, [period])
  useEffect(() => { void load() }, [load])

  const totals = useMemo(() => {
    const orders = tables.reduce((n, r) => n + Number(r.orders), 0)
    const late = tables.reduce((n, r) => n + Number(r.late_orders), 0)
    const runs = drivers.reduce((n, r) => n + Number(r.runs), 0)
    const ride = runs ? drivers.reduce((n, r) => n + Number(r.avg_ride_min ?? 0) * Number(r.runs), 0) / runs : null
    return { orders, late, latePct: orders ? Math.round((100 * late) / orders) : null, runs, ride }
  }, [tables, drivers])

  return (
    <div>
      <Header title={t('w.ins.timing')} sub={t('w.ins.timing_sub')} onRefresh={load}><PeriodPicker value={period} onChange={setPeriod} /></Header>
      {error && <Problem msg={error} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <Stat label={t('w.ins.t_orders')} value={totals.orders} />
        <Stat label={t('w.ins.t_late')} value={totals.latePct == null ? '—' : `${totals.latePct} %`} hint={t('w.ins.t_late_hint', { count: totals.late })} />
        <Stat label={t('w.ins.t_runs')} value={totals.runs} />
        <Stat label={t('w.ins.t_ride')} value={mins(totals.ride)} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
        <div>
          <h3 className="t-h3" style={{ color: INK }}>{t('w.ins.prep_title')}</h3>
          <p className="text-sm mt-1" style={{ color: MUTED }}>{t('w.ins.prep_sub')}</p>
        </div>
        {tables.length > 0 && (
          <button onClick={() => downloadCsv('ponctualite-tables.csv', [t('w.ins.c_restaurant'), t('w.ins.c_orders'), t('w.ins.c_promised'), t('w.ins.c_actual'), t('w.ins.c_late'), '%', t('w.ins.c_worst')],
            tables.map(r => [r.name, r.orders, r.promised_min, r.actual_min, r.late_orders, r.late_pct, r.worst_late_min]))}
            className="rounded-full px-4 py-2 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: INK }}>
            <Download size={15} /> {t('w.ins.export')}
          </button>
        )}
      </div>
      {tables.length === 0 ? <Card className="mb-10"><p style={{ color: MUTED }}>{t('w.ins.timing_none')}</p></Card> : (
        <div className="mb-10">
          <Table head={[t('w.ins.c_restaurant'), t('w.ins.c_orders'), t('w.ins.c_promised'), t('w.ins.c_actual'), t('w.ins.c_late'), t('w.ins.c_worst')]}>
            {tables.map(r => {
              const bad = Number(r.late_pct) >= 30
              return (
                <tr key={r.restaurant_id} style={{ borderBottom: `1px solid ${LINE}` }}>
                  <td className={td}><span className="font-semibold">{r.name}</span></td>
                  <td className={td}>{r.orders}</td>
                  <td className={`${td} tabular-nums`}>{mins(r.promised_min)}</td>
                  <td className={`${td} tabular-nums`} style={{ color: Number(r.actual_min) > Number(r.promised_min) ? TERRA : undefined }}>{mins(r.actual_min)}</td>
                  <td className={td}>
                    <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: bad ? '#b42318' : INK }}>
                      {bad && <AlertTriangle size={14} />}{r.late_orders} ({r.late_pct} %)
                    </span>
                  </td>
                  <td className={`${td} tabular-nums`}>{Number(r.worst_late_min) > 0 ? `+${mins(r.worst_late_min)}` : '—'}</td>
                </tr>
              )
            })}
          </Table>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
        <div>
          <h3 className="t-h3" style={{ color: INK }}>{t('w.ins.drivers_title')}</h3>
          <p className="text-sm mt-1" style={{ color: MUTED }}>{t('w.ins.drivers_sub')}</p>
        </div>
        {drivers.length > 0 && (
          <button onClick={() => downloadCsv('temps-livraison.csv', [t('w.ins.c_driver'), t('w.ins.c_runs'), t('w.ins.c_ride'), t('w.ins.c_slowest'), t('w.ins.c_wait')],
            drivers.map(r => [r.full_name, r.runs, r.avg_ride_min, r.slowest_ride_min, r.avg_wait_min]))}
            className="rounded-full px-4 py-2 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: INK }}>
            <Download size={15} /> {t('w.ins.export')}
          </button>
        )}
      </div>
      {drivers.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.timing_none')}</p></Card> : (
        <Table head={[t('w.ins.c_driver'), t('w.ins.c_runs'), t('w.ins.c_ride'), t('w.ins.c_slowest'), t('w.ins.c_wait')]}>
          {drivers.map(r => (
            <tr key={r.driver_id} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={td}><span className="font-semibold">{r.full_name}</span><span className="block text-xs" style={{ color: MUTED }}>{r.type === 'restaurant' ? t('w.ins.driver_restaurant') : t('w.ins.driver_diatable')}</span></td>
              <td className={td}>{r.runs}</td>
              <td className={`${td} tabular-nums font-semibold`}>{mins(r.avg_ride_min)}</td>
              <td className={`${td} tabular-nums`}>{mins(r.slowest_ride_min)}</td>
              <td className={`${td} tabular-nums`}>{mins(r.avg_wait_min)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  )
}

// ── Marketing: sign-ups per week + promo code results ───────────────────────
export function SectionGrowth() {
  const { t } = useTranslation()
  const [weeks, setWeeks] = useState<any[]>([])
  const [promos, setPromos] = useState<any[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    const [w, p] = await Promise.all([rpc('admin_signups', { p_weeks: 12 }), rpc('admin_promo_stats')])
    if (w.error || p.error) setError((w.error || p.error).message)
    setWeeks(w.data ?? []); setPromos(p.data ?? [])
  }, [])
  useEffect(() => { void load() }, [load])

  const max = Math.max(1, ...weeks.map(w => Number(w.clients) + Number(w.vendors) + Number(w.drivers)))
  const sum = (k: string) => weeks.reduce((s, w) => s + Number(w[k]), 0)

  return (
    <div>
      <Header title={t('w.ins.growth')} sub={t('w.ins.growth_sub')} onRefresh={load} />
      {error && <Problem msg={error} />}
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Stat label={t('w.ins.g_clients')} value={sum('clients')} hint={t('w.ins.g_12w')} />
        <Stat label={t('w.ins.g_vendors')} value={sum('vendors')} hint={t('w.ins.g_12w')} />
        <Stat label={t('w.ins.g_drivers')} value={sum('drivers')} hint={t('w.ins.g_12w')} />
      </div>
      <Card className="mb-8">
        <h3 className="t-h4 mb-4">{t('w.ins.g_per_week')}</h3>
        <div className="flex items-end gap-2 h-44">
          {weeks.map(w => {
            const c = Number(w.clients), v = Number(w.vendors), d = Number(w.drivers)
            const label = new Date(w.week_start).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })
            return (
              <div key={w.week_start} className="flex-1 flex flex-col items-center gap-1.5 min-w-0" title={`${label} · ${c} / ${v} / ${d}`}>
                <div className="w-full flex flex-col justify-end rounded-t-lg overflow-hidden" style={{ height: `${((c + v + d) / max) * 140}px`, minHeight: 2 }}>
                  <div style={{ height: `${(d / Math.max(1, c + v + d)) * 100}%`, backgroundColor: '#6d28d9' }} />
                  <div style={{ height: `${(v / Math.max(1, c + v + d)) * 100}%`, backgroundColor: TERRA }} />
                  <div style={{ height: `${(c / Math.max(1, c + v + d)) * 100}%`, backgroundColor: INK }} />
                </div>
                <span className="text-[11px] truncate w-full text-center" style={{ color: MUTED }}>{label}</span>
              </div>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs" style={{ color: MUTED }}>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: INK }} />{t('w.ins.g_clients')}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: TERRA }} />{t('w.ins.g_vendors')}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: '#6d28d9' }} />{t('w.ins.g_drivers')}</span>
        </div>
      </Card>

      <h3 className="t-h3 mb-3">{t('w.ins.promo_results')}</h3>
      {promos.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : (
        <Table head={[t('w.ins.c_code'), t('w.ins.c_uses'), t('w.ins.c_customers'), t('w.ins.c_discount'), t('w.ins.c_orders_total')]}>
          {promos.map(p => (
            <tr key={p.code} style={{ borderBottom: `1px solid ${LINE}` }}>
              <td className={`${td} font-bold`}>{p.code}{!p.is_active && <span className="ml-2 text-xs font-normal" style={{ color: MUTED }}>{t('w.promoCodesSection.k32')}</span>}</td>
              <td className={td}>{p.uses}</td>
              <td className={td}>{p.customers}</td>
              <td className={`${td} tabular-nums`}>{mad(p.discount_total)}</td>
              <td className={`${td} tabular-nums`}>{mad(p.orders_total)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  )
}

// ── Super admin: who changed what ───────────────────────────────────────────
export function SectionAudit() {
  const { t } = useTranslation()
  const [rows, setRows] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [team, setTeam] = useState('all')
  const [error, setError] = useState('')
  const SIZE = 25

  const load = useCallback(async () => {
    setError('')
    let q = (supabase as any).from('admin_audit').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1)
    if (team === 'super') q = q.eq('actor_role', 'admin')
    else if (team !== 'all') q = q.eq('actor_team', team)
    const { data, count, error: err } = await q
    if (err) setError(err.message)
    setRows(data ?? []); setTotal(count ?? 0)
  }, [page, team])
  useEffect(() => { void load() }, [load])
  useEffect(() => { setPage(0) }, [team])

  const summary = (r: any) => {
    if (r.action !== 'update' || !r.changes) return t(`w.ins.a_${r.action}`)
    return Object.entries(r.changes as Record<string, { from: unknown; to: unknown }>).slice(0, 4)
      .map(([k, v]) => `${k}: ${JSON.stringify(v?.from)} → ${JSON.stringify(v?.to)}`).join(' · ')
  }

  return (
    <div>
      <Header title={t('w.ins.audit')} sub={t('w.ins.audit_sub')} onRefresh={load}>
        <select value={team} onChange={e => setTeam(e.target.value)} aria-label={t('w.staff.teams')}
          className="h-10 rounded-full border-[1.5px] bg-white px-4 text-sm font-semibold outline-none" style={{ borderColor: '#d9cfc2', color: INK }}>
          <option value="all">{t('w.adminDashboard.k31')}</option>
          <option value="super">{t('w.staff.super_admin')}</option>
          {['marketing', 'quality', 'finance', 'sales'].map(x => <option key={x} value={x}>{t(`w.staff.team_${x}`)}</option>)}
        </select>
      </Header>
      {error && <Problem msg={error} />}
      {rows.length === 0 ? <Card><p style={{ color: MUTED }}>{t('w.ins.none')}</p></Card> : (
        <>
          <Table head={[t('w.ins.c_date'), t('w.ins.c_who'), t('w.ins.c_what'), t('w.ins.c_detail')]}>
            {rows.map(r => (
              <tr key={r.id} style={{ borderBottom: `1px solid ${LINE}` }}>
                <td className={td}>{when(r.created_at)}</td>
                <td className={td}><span className="font-semibold">{r.actor_name ?? '—'}</span><span className="block text-xs" style={{ color: TERRA }}>{r.actor_role === 'admin' ? t('w.staff.super_admin') : r.actor_team ? t(`w.staff.team_${r.actor_team}`) : ''}</span></td>
                <td className={td}>{t(`w.ins.a_${r.action}`)} · <span className="font-semibold">{r.entity}</span>{r.entity_id ? <span className="block text-xs" style={{ color: MUTED }}>{String(r.entity_id).slice(0, 8)}</span> : null}</td>
                <td className="px-4 py-3 text-xs max-w-[420px] break-words" style={{ color: '#4a3f38' }}>{summary(r)}</td>
              </tr>
            ))}
          </Table>
          <PaginationControls page={page} totalPages={Math.max(1, Math.ceil(total / SIZE))} onPageChange={setPage} className="mt-4" />
        </>
      )}
    </div>
  )
}

// ── Super admin + marketing: Google Analytics (Edge Function ga-report) ─────
type GaReport = {
  configured: boolean
  totals: { users: number; newUsers: number; sessions: number; pageViews: number; engagementRate: number; avgSessionSec: number }
  daily: { date: string; users: number; sessions: number }[]
  channels: { name: string; sessions: number }[]
  sources: { name: string; sessions: number }[]
  pages: { path: string; views: number }[]
  devices: { name: string; users: number }[]
  cities: { name: string; users: number }[]
  events: Record<string, number>
  platforms?: { name: string; users: number; sessions: number }[]
}
type Platform = 'all' | 'web' | 'app'
const isoDay = (iso: string) => iso.slice(0, 10)

export function SectionAudience() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<Period>('d30')
  const [platform, setPlatform] = useState<Platform>('all')
  const [data, setData] = useState<GaReport | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const { from, to } = range(period)
    try {
      const res = await callEdgeFunction('ga-report', { from: isoDay(from), to: isoDay(new Date(new Date(to).getTime() - 86400000).toISOString()), platform })
      const body = await res.json()
      if (!res.ok) setError(body.message || body.error || String(res.status))
      setData(res.ok ? body : null)
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    setLoading(false)
  }, [period, platform])
  useEffect(() => { void load() }, [load])

  // Visits: page views on the website, screen views in the app.
  const ev = { ...(data?.events ?? {}) }
  ev.page_view = (ev.page_view ?? 0) + (ev.screen_view ?? 0)
  const platformName = (p: string) => (p.toLowerCase() === 'web' ? t('w.aud.platform_web') : p === 'Android' || p === 'iOS' ? t('w.aud.platform_app_os', { os: p }) : p)
  const funnel = [
    { key: 'page_view', label: t('w.aud.f_visits') },
    { key: 'add_to_cart', label: t('w.aud.f_cart') },
    { key: 'begin_checkout', label: t('w.aud.f_checkout') },
    { key: 'purchase', label: t('w.aud.f_purchase') },
  ]
  const maxFunnel = Math.max(1, ...funnel.map(f => ev[f.key] ?? 0))
  const maxDay = Math.max(1, ...(data?.daily ?? []).map(d => d.users))
  const secs = Math.round(data?.totals.avgSessionSec ?? 0)

  const list = (title: string, items: { name: string; value: number }[]) => (
    <Card>
      <h3 className="t-h4 mb-3">{title}</h3>
      {items.length === 0 ? <p className="text-sm" style={{ color: MUTED }}>{t('w.ins.none')}</p> : (
        <ul className="space-y-2">
          {items.map(i => {
            const max = Math.max(1, ...items.map(x => x.value))
            return (
              <li key={i.name} className="text-sm">
                <div className="flex justify-between gap-3"><span className="truncate">{i.name || '—'}</span><span className="font-bold tabular-nums">{i.value.toLocaleString(dateLocale())}</span></div>
                <div className="mt-1 h-1.5 rounded-full" style={{ backgroundColor: '#efe6d8' }}><div className="h-1.5 rounded-full" style={{ width: `${(i.value / max) * 100}%`, backgroundColor: TERRA }} /></div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )

  return (
    <div>
      <Header title={t('w.aud.title')} sub={t('w.aud.sub')} onRefresh={load}>
        <select value={platform} onChange={e => setPlatform(e.target.value as Platform)} aria-label={t('w.aud.platform')}
          className="h-10 rounded-full border-[1.5px] bg-white px-4 text-sm font-semibold outline-none focus:border-[#1f1a17]" style={{ borderColor: '#d9cfc2', color: INK }}>
          <option value="all">{t('w.aud.platform_all')}</option>
          <option value="web">{t('w.aud.platform_web')}</option>
          <option value="app">{t('w.aud.platform_app')}</option>
        </select>
        <PeriodPicker value={period} onChange={setPeriod} />
      </Header>
      {error && <Problem msg={error} />}
      {loading ? <Card><p style={{ color: MUTED }}>…</p></Card> : data && !data.configured ? (
        <Card>
          <p className="t-h4">{t('w.aud.not_configured')}</p>
          <p className="text-sm mt-1" style={{ color: MUTED }}>{t('w.aud.not_configured_body')}</p>
        </Card>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">
            <Stat label={t('w.aud.users')} value={data.totals.users.toLocaleString(dateLocale())} hint={t('w.aud.new_users', { n: data.totals.newUsers })} />
            <Stat label={t('w.aud.sessions')} value={data.totals.sessions.toLocaleString(dateLocale())} />
            <Stat label={t('w.aud.page_views')} value={data.totals.pageViews.toLocaleString(dateLocale())} />
            <Stat label={t('w.aud.engagement')} value={`${Math.round(data.totals.engagementRate * 100)} %`} hint={t('w.aud.avg_time', { m: Math.floor(secs / 60), s: secs % 60 })} />
          </div>

          <Card className="mb-4">
            <h3 className="t-h4 mb-4">{t('w.aud.per_day')}</h3>
            <div className="flex items-end gap-[3px] h-36">
              {data.daily.map(d => (
                <div key={d.date} className="flex-1 rounded-t" title={`${d.date.slice(6)}/${d.date.slice(4, 6)} · ${d.users}`}
                  style={{ height: `${Math.max(2, (d.users / maxDay) * 140)}px`, backgroundColor: INK }} />
              ))}
            </div>
          </Card>

          <Card className="mb-4">
            <h3 className="t-h4 mb-4">{t('w.aud.funnel')}</h3>
            <div className="space-y-3">
              {funnel.map((f, i) => {
                const n = ev[f.key] ?? 0
                const prev = i ? ev[funnel[i - 1].key] ?? 0 : 0
                return (
                  <div key={f.key}>
                    <div className="flex justify-between text-sm"><span>{f.label}</span><span className="font-bold tabular-nums">{n.toLocaleString(dateLocale())}{i > 0 && prev > 0 ? <span className="ml-2 font-normal" style={{ color: MUTED }}>{Math.round((n / prev) * 100)} %</span> : null}</span></div>
                    <div className="mt-1 h-2.5 rounded-full" style={{ backgroundColor: '#efe6d8' }}><div className="h-2.5 rounded-full" style={{ width: `${(n / maxFunnel) * 100}%`, backgroundColor: TERRA }} /></div>
                  </div>
                )
              })}
            </div>
            <p className="text-xs mt-3" style={{ color: MUTED }}>{t('w.aud.funnel_hint', { signups: ev.sign_up ?? 0, logins: ev.login ?? 0 })}</p>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            {list(t('w.aud.channels'), data.channels.map(c => ({ name: c.name, value: c.sessions })))}
            {list(t('w.aud.sources'), data.sources.map(c => ({ name: c.name, value: c.sessions })))}
            {list(t('w.aud.pages'), data.pages.map(c => ({ name: c.path, value: c.views })))}
            {list(t('w.aud.cities'), data.cities.map(c => ({ name: c.name, value: c.users })))}
            {list(t('w.aud.devices'), data.devices.map(c => ({ name: c.name, value: c.users })))}
            {list(t('w.aud.platforms'), (data.platforms ?? []).map(c => ({ name: platformName(c.name), value: c.users })))}
          </div>
          <p className="text-xs mt-4" style={{ color: MUTED }}>{t('w.aud.consent_note')}</p>
        </>
      ) : null}
    </div>
  )
}
