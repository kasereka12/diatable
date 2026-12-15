import { dateLocale } from '../lib/locale'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { keepSnapshot, peekSnapshot } from '../lib/memorySnapshot'
import { useToast } from '../context/ToastContext'
import { useConfirm } from '../context/ConfirmContext'
import { supabase } from '../lib/supabase'
import {
  Package, Clock, CheckCircle, Utensils, Truck, XCircle,
  ArrowLeft, MessageCircle, ChefHat
} from 'lucide-react'
import PaginationControls from '../components/ui/PaginationControls'
import { fetchDeliveryCode, liveEta, type EtaOrder } from '@diatable/core'

interface OrderItem { id: string; quantity: number; name: string; price: number | string }
interface TrackOrder {
  id: string
  status: string
  total: number | string
  subtotal?: number | string
  delivery_fee?: number | string
  service_fee?: number | string
  delivery_address?: string | null
  delivery_phone?: string | null
  delivery_mode?: string
  driver_id?: string | null
  /** Driver picked it up: "En route" (migration 20261219). */
  picked_up_at?: string | null
  /** Timing used by the live arrival time (liveEta). */
  scheduled_for?: string | null
  estimated_time?: number | null
  estimated_prep_min?: number | null
  estimated_delivery_at?: string | null
  confirmed_at?: string | null
  ready_at?: string | null
  created_at: string
  restaurant?: { name: string; cuisine_label?: string; flag?: string } | null
  order_items?: OrderItem[]
}

interface StatusCfg { label: string; color: string; bg: string; border: string; icon: LucideIcon; step: number }

const STATUS_CONFIG: Record<string, StatusCfg> = {
  pending:    { get label() { return i18n.t('w.orderTracking.k1') },      color: 'text-amber-600',  bg: 'bg-amber-50',   border: 'border-amber-200',  icon: Clock,        step: 0 },
  confirmed:  { get label() { return i18n.t('w.orderTracking.k2') },       color: 'text-blue-600',   bg: 'bg-blue-50',    border: 'border-blue-200',   icon: CheckCircle,  step: 1 },
  preparing:  { get label() { return i18n.t('w.orderTracking.k3') },  color: 'text-orange-600', bg: 'bg-orange-50',  border: 'border-orange-200', icon: ChefHat,      step: 2 },
  ready:      { get label() { return i18n.t('w.orderTracking.k4') },           color: 'text-purple-600', bg: 'bg-purple-50',  border: 'border-purple-200', icon: Utensils,     step: 3 },
  delivered:  { get label() { return i18n.t('w.orderTracking.k5') },          color: 'text-green-600',  bg: 'bg-green-50',   border: 'border-green-200',  icon: Truck,        step: 4 },
  cancelled:  { get label() { return i18n.t('w.orderTracking.k6') },         color: 'text-red-600',    bg: 'bg-red-50',     border: 'border-red-200',    icon: XCircle,      step: -1 },
}

const STEPS = ['pending', 'confirmed', 'preparing', 'ready', 'delivered']

/** Label of the step: a ready delivery waits for the driver, then is on its way. */
function stepLabel(order: TrackOrder, cfg: StatusCfg): string {
  if (order.status !== 'ready' || order.delivery_mode === 'pickup') return cfg.label
  return order.picked_up_at ? i18n.t('w.orderTracking.k7') : i18n.t('w.orderTracking.k8')
}

/** The 4-digit code the customer gives the driver at the door, once a driver has the order. */
function HandOverCode({ orderId }: { orderId: string }) {
  const { t } = useTranslation()
  const [code, setCode] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    fetchDeliveryCode(supabase, orderId).then(c => { if (alive) setCode(c) }).catch(() => {})
    return () => { alive = false }
  }, [orderId])
  if (!code) return null
  return (
    <div className="mb-4 rounded-xl border-2 p-4" style={{ borderColor: '#1f1f1f', backgroundColor: '#fff' }}>
      <p className="text-xs font-semibold" style={{ color: '#80716a' }}>{t('w.orderTracking.k9')}</p>
      <p className="text-3xl font-bold tabular-nums tracking-[0.4em]" style={{ color: '#1f1f1f' }}>{code}</p>
      <p className="text-sm mt-1" style={{ color: '#504640' }}>{t('w.orderTracking.k10')}</p>
    </div>
  )
}

function OrderCard({ order, onSelect }: { order: TrackOrder; onSelect: (o: TrackOrder) => void }) {
  const { t } = useTranslation()
  const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending
  const StatusIcon = status.icon

  return (
    <button
      onClick={() => onSelect(order)}
      className="w-full rounded-2xl p-5 shadow-sm hover:-translate-y-0.5 transition-all text-left"
      style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.07)' }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = '0 6px 20px rgba(80,70,64,0.12)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = '0 2px 8px rgba(80,70,64,0.06)'}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="font-serif font-bold text-base" style={{ color: '#1f1f1f' }}>
            {order.restaurant?.name || t('w.orderTracking.k11')}
          </p>
          <p className="text-xs mt-0.5" style={{ color: '#80716a' }}>
            #{order.id.slice(0, 8)} · {new Date(order.created_at).toLocaleDateString(dateLocale(), {
              day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
            })}
          </p>
        </div>
        <span className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full ${status.bg} ${status.color} ${status.border} border`}>
          <StatusIcon size={12} /> {stepLabel(order, status)}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: '#80716a' }}>
          {order.order_items?.length || 0} {t('w.orderTracking.k12')}{(order.order_items?.length || 0) !== 1 ? 's' : ''}
        </p>
        <p className="font-bold" style={{ color: '#1f1f1f' }}>{Number(order.total).toFixed(2)} MAD</p>
      </div>
    </button>
  )
}

function OrderDetail({ order, onBack, onCancel }: { order: TrackOrder; onBack: () => void; onCancel: (id: string) => void }) {
  const { t } = useTranslation()
  const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending
  const currentStep = status.step
  const canCancel = order.status === 'pending' || order.status === 'confirmed'
  // Live arrival time, refreshed every minute: moves later when a step runs late.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  const eta = liveEta(order as EtaOrder, now)
  const etaTime = eta?.at.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-6">
      <button onClick={onBack}
        className="text-sm flex items-center gap-1 transition-colors"
        style={{ color: '#80716a' }}
        onMouseEnter={e => e.currentTarget.style.color = '#1f1f1f'}
        onMouseLeave={e => e.currentTarget.style.color = '#80716a'}>
        <ArrowLeft size={16} /> {t('w.orderTracking.k13')}
      </button>

      {/* Header */}
      <div className="rounded-2xl p-6 shadow-sm"
        style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.07)' }}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-serif text-xl font-bold" style={{ color: '#1f1f1f' }}>{order.restaurant?.name}</h2>
            <p className="text-sm mt-0.5" style={{ color: '#80716a' }}>{t('w.orderTracking.k14')}{order.id.slice(0, 8)}</p>
          </div>
          <span className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full ${status.bg} ${status.color} ${status.border} border`}>
            <status.icon size={14} /> {stepLabel(order, status)}
          </span>
        </div>

        {/* Progress tracker */}
        {order.status !== 'cancelled' && (
          <div className="flex items-center gap-1 mb-4">
            {STEPS.map((step, i) => {
              const done = i <= currentStep
              return (
                <div key={step} className="flex-1 flex items-center">
                  <div className="h-1.5 w-full rounded-full transition-all"
                    style={{ backgroundColor: done ? '#c5611a' : 'rgba(80,70,64,0.12)' }} />
                </div>
              )
            })}
          </div>
        )}

        {eta && etaTime && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-4">
            <p className="flex items-center gap-1.5 text-sm font-bold" style={{ color: '#1f1f1f' }}>
              <Clock size={15} style={{ color: '#c5611a' }} />
              {t(order.delivery_mode === 'pickup' ? 'mobile.orders.ready_at' : 'mobile.orders.arrive_at', { time: etaTime })}
            </p>
            {eta.late && <p className="text-sm" style={{ color: '#a8481c' }} aria-live="polite">{t('mobile.orders.late', { count: eta.lateMin })}</p>}
          </div>
        )}

        {order.driver_id && order.delivery_mode !== 'pickup' && !['delivered', 'cancelled'].includes(order.status) && <HandOverCode orderId={order.id} />}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          {[
            { label: t('w.orderTracking.k15'), value: new Date(order.created_at).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) },
            { label: t('w.orderTracking.k16'), value: 'À la livraison' },
            { label: t('w.orderTracking.k17'), value: order.delivery_address || '—', truncate: true },
            { label: t('w.orderTracking.k18'), value: order.delivery_phone || '—' },
          ].map(({ label, value, truncate }) => (
            <div key={label}>
              <p className="text-xs mb-0.5" style={{ color: '#80716a' }}>{label}</p>
              <p className={`font-semibold ${truncate ? 'truncate' : ''}`} style={{ color: '#1f1f1f' }}>{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Items */}
      <div className="rounded-2xl p-6 shadow-sm"
        style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.07)' }}>
        <h3 className="font-serif font-bold mb-4" style={{ color: '#1f1f1f' }}>{t('w.orderTracking.k19')}</h3>
        <div className="space-y-3">
          {(order.order_items || []).map(item => (
            <div key={item.id} className="flex justify-between items-center py-2 last:border-0"
              style={{ borderBottom: '1px solid rgba(80,70,64,0.06)' }}>
              <p className="text-sm font-semibold" style={{ color: '#1f1f1f' }}>
                <span className="font-bold mr-1" style={{ color: '#c5611a' }}>{item.quantity}x</span>
                {item.name}
              </p>
              <p className="text-sm font-bold" style={{ color: '#1f1f1f' }}>
                {(Number(item.price) * item.quantity).toFixed(2)} MAD
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4 space-y-1.5" style={{ borderTop: '1px solid rgba(80,70,64,0.08)' }}>
          {[
            { label: t('w.orderTracking.k20'), value: `${Number(order.subtotal).toFixed(2)} MAD` },
            { label: t('w.orderTracking.k21'),  value: `${Number(order.delivery_fee).toFixed(2)} MAD` },
            ...(Number(order.service_fee) > 0 ? [{ label: t('w.orderTracking.k22'), value: `${Number(order.service_fee).toFixed(2)} MAD` }] : []),
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm">
              <span style={{ color: '#80716a' }}>{label}</span>
              <span style={{ color: '#1f1f1f' }}>{value}</span>
            </div>
          ))}
          <div className="flex justify-between text-base font-bold pt-2"
            style={{ borderTop: '1px solid rgba(80,70,64,0.08)' }}>
            <span style={{ color: '#1f1f1f' }}>{t('w.orderTracking.k23')}</span>
            <span style={{ color: '#c5611a' }}>{Number(order.total).toFixed(2)} MAD</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Link to="/messages" className="btn btn-gold text-sm flex items-center gap-2">
          <MessageCircle size={16} /> {t('w.orderTracking.k24')}
        </Link>
        {canCancel && (
          <button
            onClick={() => onCancel(order.id)}
            className="text-sm font-semibold px-4 py-2 rounded-lg border transition-colors flex items-center gap-2"
            style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.3)' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(220,38,38,0.06)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <XCircle size={16} /> {t('w.orderTracking.k25')}
          </button>
        )}
      </div>
    </div>
  )
}

const ORDER_SELECT = '*, order_items(*), restaurant:restaurants(name, cuisine_label, flag)'
const PAST_ORDERS_PAGE_SIZE = 10

export default function OrderTracking() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  // Active orders are always shown in full (naturally small — only what's
  // currently in progress). Past orders accumulate forever, so that tab is
  // paginated separately.
  // Last list seen in this tab: shown at once, refreshed silently.
  const cachedActive = peekSnapshot<TrackOrder[]>('track-active', user?.id)
  const [activeOrders, setActiveOrders] = useState<TrackOrder[]>(() => cachedActive ?? [])
  const [pastOrders, setPastOrders]     = useState<TrackOrder[]>([])
  const [pastTotal, setPastTotal]       = useState(0)
  const [pastPage, setPastPage]         = useState(0)
  const [loading, setLoading]           = useState(!cachedActive)
  const [pastLoading, setPastLoading]   = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<TrackOrder | null>(null)
  const [activeTab, setActiveTab]     = useState('active')
  // ?order=<id>: opened from an order notification, show that order.
  const [searchParams, setSearchParams] = useSearchParams()
  const wantedOrder = useRef(searchParams.get('order'))
  useEffect(() => {
    if (!searchParams.has('order')) return
    searchParams.delete('order')
    setSearchParams(searchParams, { replace: true })
  }, [searchParams, setSearchParams])

  // silent: background refresh (polling, focus), without the loading state.
  const loadActive = useCallback(async (silent = false) => {
    if (!user) return
    if (!silent) setLoading(true)
    const { data, error } = await supabase
      .from('orders')
      .select(ORDER_SELECT)
      .eq('customer_id', user.id)
      .not('status', 'in', '(delivered,cancelled)')
      .order('created_at', { ascending: false })
    if (!error) {
      const rows = (data || []) as unknown as TrackOrder[]
      setActiveOrders(rows)
      keepSnapshot('track-active', user.id, rows)
      // Keep the open order in step (it may also have just been delivered).
      setSelectedOrder(prev => (prev ? rows.find(o => o.id === prev.id) ?? prev : prev))
      const wanted = wantedOrder.current
      if (wanted) {
        wantedOrder.current = null
        const target = rows.find(o => o.id === wanted)
        if (target) setSelectedOrder(target)
      }
    }
    if (!silent) setLoading(false)
  }, [user])

  const loadPast = useCallback(async () => {
    if (!user) return
    setPastLoading(true)
    const from = pastPage * PAST_ORDERS_PAGE_SIZE
    const to = from + PAST_ORDERS_PAGE_SIZE - 1
    const { data, count } = await supabase
      .from('orders')
      .select(ORDER_SELECT, { count: 'exact' })
      .eq('customer_id', user.id)
      .in('status', ['delivered', 'cancelled'])
      .order('created_at', { ascending: false })
      .range(from, to)
    setPastOrders((data || []) as unknown as TrackOrder[])
    setPastTotal(count ?? 0)
    setPastLoading(false)
  }, [user, pastPage])

  useEffect(() => {
    if (!user) { setLoading(false); return }
    loadActive(peekSnapshot('track-active', user.id) !== undefined)

    const channel = supabase
      .channel('orders-realtime')
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'orders',
        filter: `customer_id=eq.${user.id}`,
      }, (payload) => {
        const updated = payload.new as any
        if (['delivered', 'cancelled'].includes(updated.status)) {
          setActiveOrders(prev => prev.filter(o => o.id !== updated.id))
          loadPast()
        } else {
          setActiveOrders(prev => prev.map(o => o.id === updated.id ? { ...o, ...updated } : o))
        }
        // Functional update: the open order is read at event time, not when the channel was created.
        setSelectedOrder(prev => (prev && prev.id === updated.id ? { ...prev, ...(updated as Partial<TrackOrder>) } : prev))
      })
      .subscribe()

    // Safety net when a realtime event is missed: refresh quietly every
    // 15 s while the page is visible, and when the tab comes back.
    const poll = setInterval(() => { if (document.visibilityState === 'visible') void loadActive(true) }, 15_000)
    const onVisible = () => { if (document.visibilityState === 'visible') void loadActive(true) }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      supabase.removeChannel(channel)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user, loadActive, loadPast])

  useEffect(() => {
    if (activeTab === 'past') loadPast()
  }, [activeTab, loadPast])

  const pastTotalPages = Math.max(1, Math.ceil(pastTotal / PAST_ORDERS_PAGE_SIZE))
  const displayedOrders = activeTab === 'active' ? activeOrders : pastOrders
  const displayedLoading = activeTab === 'active' ? loading : pastLoading

  async function cancelOrder(orderId: string) {
    if (!(await confirm(t('w.orderTracking.k27')))) return
    const { error } = await (supabase.from('orders') as any)
      .update({ status: 'cancelled' })
      .eq('id', orderId)
    if (error) { toast.error("Impossible d'annuler la commande. Le restaurant a peut-être déjà commencé la préparation."); return }
    setActiveOrders(prev => prev.filter(o => o.id !== orderId))
    setSelectedOrder(prev => prev && prev.id === orderId ? { ...prev, status: 'cancelled' } : prev)
  }

  if (selectedOrder) {
    return (
      <div className="min-h-screen pt-24 pb-12" style={{ backgroundColor: '#eae5d9' }}>
        <div className="max-w-3xl mx-auto px-6">
          <OrderDetail order={selectedOrder} onBack={() => setSelectedOrder(null)} onCancel={cancelOrder} />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen pt-24 pb-12" style={{ backgroundColor: '#eae5d9' }}>
      <div className="max-w-3xl mx-auto px-6">
        <div className="mb-8">
          <Link to="/profil"
            className="text-sm flex items-center gap-1 mb-3 transition-colors"
            style={{ color: '#80716a' }}
            onMouseEnter={e => e.currentTarget.style.color = '#1f1f1f'}
            onMouseLeave={e => e.currentTarget.style.color = '#80716a'}>
            <ArrowLeft size={16} /> {t('w.orderTracking.k28')}
          </Link>
          <h1 className="font-serif text-3xl font-bold flex items-center gap-3" style={{ color: '#1f1f1f' }}>
            <Package size={28} style={{ color: '#c5611a' }} />
            {t('w.orderTracking.k29')}
          </h1>
        </div>

        {/* Tabs */}
        <div className="rounded-xl p-1.5 flex gap-1 mb-8"
          style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.07)', boxShadow: '0 2px 8px rgba(80,70,64,0.06)' }}>
          {[
            { id: 'active', label: `En cours (${activeOrders.length})` },
            { id: 'past',   label: `Historique (${pastTotal})` },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all"
              style={activeTab === tab.id ? {
                backgroundColor: '#c5611a',
                color: '#f8f8f8',
                boxShadow: '0 2px 8px rgba(197,97,26,0.25)',
              } : { color: '#80716a' }}
              onMouseEnter={e => { if (activeTab !== tab.id) e.currentTarget.style.color = '#1f1f1f' }}
              onMouseLeave={e => { if (activeTab !== tab.id) e.currentTarget.style.color = '#80716a' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {displayedLoading ? (
          <div className="text-center py-12" style={{ color: '#80716a' }}>{t('w.orderTracking.k30')}</div>
        ) : displayedOrders.length === 0 ? (
          <div className="rounded-2xl p-12 text-center shadow-sm"
            style={{ backgroundColor: '#f8f8f8', border: '1px solid rgba(80,70,64,0.07)' }}>
            <Package size={48} className="mx-auto mb-4" style={{ color: 'rgba(80,70,64,0.20)' }} />
            <p className="font-serif font-bold text-lg mb-2" style={{ color: '#1f1f1f' }}>
              {activeTab === 'active' ? t('w.orderTracking.k31') : t('w.orderTracking.k32')}
            </p>
            <p className="text-sm mb-6" style={{ color: '#80716a' }}>
              {activeTab === 'active' ? t('w.orderTracking.k33') : t('w.orderTracking.k34')}
            </p>
            <Link to="/restaurants" className="btn btn-gold text-sm">
              {t('w.orderTracking.k35')}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedOrders.map(order => (
              <OrderCard key={order.id} order={order} onSelect={setSelectedOrder} />
            ))}
          </div>
        )}

        {activeTab === 'past' && !pastLoading && (
          <PaginationControls page={pastPage} totalPages={pastTotalPages} onPageChange={setPastPage} className="mt-8" />
        )}
      </div>
    </div>
  )
}