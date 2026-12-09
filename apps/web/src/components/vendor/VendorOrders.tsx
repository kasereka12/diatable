import { dateLocale } from '../../lib/locale'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { Package, CheckCircle, XCircle, Phone, MapPin, MessageCircle, Bike, ChevronDown, RotateCcw, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import AssignDriverModal from '../AssignDriverModal'
import PaginationControls from '../ui/PaginationControls'

const INK = '#1f1a17'
const CARD = '#fffdf9'
const LINE = '#e8dfd2'
const TERRA = '#a8481c'
const MUTED = '#6b5d54'
const BODY = '#4a3f38'

interface OrderItem { id: string; quantity: number; name: string; price: number; options?: { name: string }[] | null; notes?: string | null }
interface OrderCustomer { full_name: string | null; email: string | null }
interface Order {
  id: string
  status: string
  total: number | string
  delivery_mode: string | null
  delivery_address: string | null
  delivery_phone: string | null
  delivery_notes: string | null
  customer_name: string | null
  created_at: string
  /** Order for later: start of the wanted slot. */
  scheduled_for?: string | null
  driver_id: string | null
  driver_name: string | null
  order_items: OrderItem[]
  customer: OrderCustomer | null
}

/**
 * Short two-tone chime for a new order (Web Audio, no file). Browsers allow
 * sound once the vendor has interacted with the page; otherwise it stays silent.
 */
function playNewOrderChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const tones: [number, number][] = [[880, 0], [1175, 0.18], [880, 0.5], [1175, 0.68]]
    for (const [freq, at] of tones) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at)
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.16)
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + at)
      osc.stop(ctx.currentTime + at + 0.17)
    }
    setTimeout(() => void ctx.close(), 1200)
  } catch { /* no sound available */ }
}

function scheduledLabel(iso: string): string {
  const d = new Date(iso)
  const time = d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })
  const today = new Date().toDateString() === d.toDateString()
  return today ? i18n.t('w.tpl.scheduled_today', { time }) : i18n.t('w.tpl.scheduled_day', { day: d.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'short' }), time })
}

/** Status: label + a single colour (dot and text), no rainbow of badges. */
const STATUS: Record<string, { key: string; color: string; soft: string }> = {
  pending:   { key: 'w.vendorOrders.k1', color: '#b45309', soft: '#fdf1e1' },
  confirmed: { key: 'w.vendorOrders.k2', color: '#1d4ed8', soft: '#e8eefc' },
  preparing: { key: 'w.vendorOrders.k3', color: TERRA,     soft: '#f6e6da' },
  ready:     { key: 'w.vendorOrders.k4', color: '#6d28d9', soft: '#efe8fb' },
  delivered: { key: 'w.vendorOrders.k5', color: '#2f6b3a', soft: '#e6f2e8' },
  cancelled: { key: 'w.vendorOrders.k6', color: '#b42318', soft: '#fbeae6' },
}

const NEXT_STATUS: Record<string, string> = { pending: 'confirmed', confirmed: 'preparing', preparing: 'ready', ready: 'delivered' }
const NEXT_LABEL: Record<string, string> = { pending: 'w.vendorOrders.k7', confirmed: 'w.vendorOrders.k8', preparing: 'w.vendorOrders.k9', ready: 'w.vendorOrders.k10' }

const ORDERS_PAGE_SIZE = 10
const ORDER_SELECT = '*, order_items(*), customer:profiles!orders_customer_id_fkey(full_name, email)'
const ACTIVE_STATUSES = ['pending', 'confirmed', 'preparing', 'ready']
const PAST_STATUSES = ['delivered', 'cancelled']

/** A filter pill: ink when selected, outlined otherwise. */
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className="whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold border-[1.5px] transition-colors"
      style={on ? { backgroundColor: INK, borderColor: INK, color: '#fff' } : { borderColor: '#d9cfc2', color: INK, backgroundColor: 'transparent' }}
    >
      {children}
    </button>
  )
}

export default function VendorOrders({ restaurantId }: { restaurantId: string }) {
  const { t } = useTranslation()
  const [activeOrders, setActiveOrders] = useState<Order[]>([])
  const [pastOrders, setPastOrders] = useState<Order[]>([])
  const [activeTotal, setActiveTotal] = useState(0)
  const [pastTotal, setPastTotal] = useState(0)
  const [activePage, setActivePage] = useState(0)
  const [pastPage, setPastPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [pastLoading, setPastLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'active' | 'past'>('active')
  const [activeStatusFilter, setActiveStatusFilter] = useState('all')
  const [pastStatusFilter, setPastStatusFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all') // 'all' | 'delivery' | 'pickup'
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [assignModal, setAssignModal] = useState<string | null>(null) // order id

  const loadActive = useCallback(async () => {
    if (!restaurantId) return
    setLoading(true)
    const from = activePage * ORDERS_PAGE_SIZE
    let query = supabase.from('orders').select(ORDER_SELECT, { count: 'exact' }).eq('restaurant_id', restaurantId)
    query = activeStatusFilter === 'all' ? query.in('status', ACTIVE_STATUSES) : query.eq('status', activeStatusFilter)
    if (modeFilter !== 'all') query = query.eq('delivery_mode', modeFilter)
    const { data, count } = await query.order('created_at', { ascending: false }).range(from, from + ORDERS_PAGE_SIZE - 1)
    setActiveOrders((data || []) as unknown as Order[])
    setActiveTotal(count ?? 0)
    setLoading(false)
  }, [restaurantId, activePage, activeStatusFilter, modeFilter])

  const loadPast = useCallback(async () => {
    if (!restaurantId) return
    setPastLoading(true)
    const from = pastPage * ORDERS_PAGE_SIZE
    let query = supabase.from('orders').select(ORDER_SELECT, { count: 'exact' }).eq('restaurant_id', restaurantId)
    query = pastStatusFilter === 'all' ? query.in('status', PAST_STATUSES) : query.eq('status', pastStatusFilter)
    if (modeFilter !== 'all') query = query.eq('delivery_mode', modeFilter)
    const { data, count } = await query.order('created_at', { ascending: false }).range(from, from + ORDERS_PAGE_SIZE - 1)
    setPastOrders((data || []) as unknown as Order[])
    setPastTotal(count ?? 0)
    setPastLoading(false)
  }, [restaurantId, pastPage, pastStatusFilter, modeFilter])

  useEffect(() => {
    if (!restaurantId) { setLoading(false); return }
    loadActive()

    // Ask once, on the vendor's first click, to show a browser notification
    // for new orders when this tab is in the background.
    const askNotifications = () => {
      if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
    }
    document.addEventListener('click', askNotifications, { once: true })

    const channel = supabase
      .channel('vendor-orders-' + restaurantId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` },
        (payload: { eventType?: string; new?: { status?: string } }) => {
          if (payload.eventType === 'INSERT' && payload.new?.status === 'pending') {
            playNewOrderChime()
            if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
              try { new Notification(i18n.t('w.vendorOrders.new_title'), { body: i18n.t('w.vendorOrders.new_body') }) } catch { /* ignore */ }
            }
          }
          loadActive(); loadPast()
        },
      )
      .subscribe()

    return () => { supabase.removeChannel(channel); document.removeEventListener('click', askNotifications) }
  }, [restaurantId, loadActive, loadPast])

  useEffect(() => { if (activeTab === 'past') loadPast() }, [activeTab, loadPast])

  // Any filter change restarts pagination from page 1 on the relevant tab.
  useEffect(() => { setActivePage(0) }, [activeStatusFilter, modeFilter])
  useEffect(() => { setPastPage(0) }, [pastStatusFilter, modeFilter])

  const activeTotalPages = Math.max(1, Math.ceil(activeTotal / ORDERS_PAGE_SIZE))
  const pastTotalPages   = Math.max(1, Math.ceil(pastTotal / ORDERS_PAGE_SIZE))

  async function updateStatus(orderId: string, newStatus: string) {
    const { error } = await (supabase.from('orders') as any).update({ status: newStatus }).eq('id', orderId) // eslint-disable-line @typescript-eslint/no-explicit-any
    if (error) { window.alert(error.message); return }
    if (['delivered', 'cancelled'].includes(newStatus)) {
      setActiveOrders(prev => prev.filter(o => o.id !== orderId))
      if (activeTab === 'past') loadPast()
    } else {
      setActiveOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
    }
  }

  function handleDriverAssigned(orderId: string, driverId: string, driverName: string) {
    setActiveOrders(prev => prev.map(o => o.id === orderId ? { ...o, driver_id: driverId || null, driver_name: driverName || null } : o))
  }

  const isActive = activeTab === 'active'
  const statusFilter = isActive ? activeStatusFilter : pastStatusFilter
  const setStatusFilter = isActive ? setActiveStatusFilter : setPastStatusFilter
  const statuses = isActive ? ACTIVE_STATUSES : PAST_STATUSES
  const filtered = statusFilter !== 'all' || modeFilter !== 'all'
  const displayedOrders = isActive ? activeOrders : pastOrders
  const displayedLoading = isActive ? loading : pastLoading
  const money = (n: number | string) => `${Number(n).toFixed(2)} MAD`

  return (
    <div className="space-y-6" style={{ color: INK }}>
      {/* Title */}
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="t-h2">{t('w.vendorOrders.k13')}</h1>
          <p className="mt-1 text-[15px]" style={{ color: MUTED }}>{t('w.vendorOrders.subtitle')}</p>
        </div>
        {activeTotal > 0 && (
          <span className="rounded-full px-4 py-2 text-sm font-bold text-white" style={{ backgroundColor: TERRA }}>
            {activeTotal} {t('w.vendorOrders.k14')}
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-7" style={{ borderBottom: `1px solid ${LINE}` }} role="tablist">
        {([['active', t('w.vendorOrders.tab_active'), activeTotal], ['past', t('w.vendorOrders.tab_past'), pastTotal]] as const).map(([id, label, count]) => {
          const on = activeTab === id
          return (
            <button key={id} role="tab" aria-selected={on} onClick={() => setActiveTab(id)}
              className="-mb-px border-b-2 pb-3 text-[15px] font-bold transition-colors flex items-center gap-2"
              style={{ borderColor: on ? TERRA : 'transparent', color: on ? INK : MUTED }}>
              {label}
              <span className="rounded-full px-2 py-0.5 text-xs" style={{ backgroundColor: on ? '#f6e6da' : '#efe6d8', color: on ? TERRA : MUTED }}>{count}</span>
            </button>
          )
        })}
      </div>

      {/* Filters */}
      <div className="rounded-[22px] p-4 md:p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-8 min-w-0">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold mb-2" style={{ color: MUTED }}>{t('w.vendorOrders.filter_status')}</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1">
              <Chip on={statusFilter === 'all'} onClick={() => setStatusFilter('all')}>{t('w.vendorOrders.k17')}</Chip>
              {statuses.map(s => (
                <Chip key={s} on={statusFilter === s} onClick={() => setStatusFilter(s)}>{t(STATUS[s].key)}</Chip>
              ))}
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold mb-2" style={{ color: MUTED }}>{t('w.vendorOrders.filter_mode')}</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1">
              <Chip on={modeFilter === 'all'} onClick={() => setModeFilter('all')}>{t('w.vendorOrders.k18')}</Chip>
              <Chip on={modeFilter === 'delivery'} onClick={() => setModeFilter('delivery')}>{t('w.vendorOrders.mode_delivery')}</Chip>
              <Chip on={modeFilter === 'pickup'} onClick={() => setModeFilter('pickup')}>{t('w.vendorOrders.mode_pickup')}</Chip>
            </div>
          </div>
        </div>
        {filtered && (
          <button type="button" onClick={() => { setStatusFilter('all'); setModeFilter('all') }}
            className="self-start md:self-end flex items-center gap-1.5 text-sm font-bold" style={{ color: TERRA }}>
            <RotateCcw size={15} /> {t('w.vendorOrders.reset')}
          </button>
        )}
      </div>

      {/* List */}
      {displayedLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => <div key={i} className="h-[84px] rounded-[22px] animate-pulse" style={{ backgroundColor: '#efe6d8' }} />)}
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="rounded-[22px] px-6 py-14 text-center" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
          <Package size={36} className="mx-auto mb-3" style={{ color: '#d9cfc2' }} />
          <p className="t-h4">{filtered ? t('w.vendorOrders.k22') : isActive ? t('w.vendorOrders.k24') : t('w.vendorOrders.k25')}</p>
          <p className="text-sm mt-1" style={{ color: MUTED }}>{filtered ? t('w.vendorOrders.k23') : isActive ? t('w.vendorOrders.k26') : t('w.vendorOrders.k27')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedOrders.map(order => {
            const st = STATUS[order.status] || STATUS.pending
            const open = expandedOrder === order.id
            const nextStatus = NEXT_STATUS[order.status]
            const pickup = order.delivery_mode === 'pickup'
            const items = order.order_items || []
            const count = items.reduce((n, i) => n + i.quantity, 0)
            // A run carried by a driver is closed with the customer's code, not here.
            const canAdvance = nextStatus && !(nextStatus === 'delivered' && !pickup && order.driver_id)

            return (
              <article key={order.id} className="rounded-[22px] overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${open ? '#d9cfc2' : LINE}` }}>
                <button onClick={() => setExpandedOrder(open ? null : order.id)} aria-expanded={open}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-black/[0.015] transition-colors">
                  <span className="w-11 h-11 rounded-2xl flex items-center justify-center flex-none" style={{ backgroundColor: st.soft, color: st.color }}>
                    {pickup ? <Store size={19} /> : <Bike size={19} />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold">#{order.id.slice(0, 8).toUpperCase()}</span>
                      <span className="flex items-center gap-1.5 text-[13px] font-bold" style={{ color: st.color }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.color }} />{t(st.key)}
                      </span>
                    </span>
                    <span className="block text-sm truncate" style={{ color: MUTED }}>
                      {order.customer?.full_name || order.customer_name || t('w.vendorOrders.k29')}
                      {' · '}{new Date(order.created_at).toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {' · '}{t('w.vendorOrders.items', { count })}
                    </span>
                    {order.scheduled_for && (
                      <span className="mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ backgroundColor: '#f6e6da', color: TERRA }}>{scheduledLabel(order.scheduled_for)}</span>
                    )}
                  </span>
                  <span className="text-right flex-none">
                    <span className="block font-bold tabular-nums">{money(order.total)}</span>
                    <span className="block text-[13px]" style={{ color: MUTED }}>{pickup ? t('w.vendorOrders.mode_pickup') : t('w.vendorOrders.mode_delivery')}</span>
                  </span>
                  <ChevronDown size={18} className={`flex-none transition-transform ${open ? 'rotate-180' : ''}`} style={{ color: MUTED }} />
                </button>

                {open && (
                  <div className="px-5 pb-5" style={{ borderTop: `1px solid ${LINE}` }}>
                    <dl className="grid gap-3 sm:grid-cols-2 py-4 text-sm">
                      <div className="flex items-start gap-2.5"><Phone size={15} className="mt-0.5 flex-none" style={{ color: TERRA }} /><dd>{order.delivery_phone || '—'}</dd></div>
                      <div className="flex items-start gap-2.5"><MapPin size={15} className="mt-0.5 flex-none" style={{ color: TERRA }} /><dd>{pickup ? t('w.vendorOrders.k30') : order.delivery_address || '—'}</dd></div>
                    </dl>

                    {order.delivery_notes && (
                      <p className="rounded-2xl px-4 py-3 text-sm mb-4" style={{ backgroundColor: '#fdf1e1', color: '#7a4a0b' }}>
                        <strong>{t('w.vendorOrders.k33')}</strong> {order.delivery_notes}
                      </p>
                    )}

                    <ul className="rounded-2xl px-4 py-1 mb-4" style={{ backgroundColor: '#f7f2ea' }}>
                      {items.map(item => (
                        <li key={item.id} className="flex justify-between gap-4 py-2.5 text-sm" style={{ borderBottom: `1px solid ${LINE}` }}>
                          <span>
                            <span className="font-bold mr-1.5" style={{ color: TERRA }}>{item.quantity}×</span>{item.name}
                            {item.options && item.options.length > 0 && <span className="block text-xs ml-6" style={{ color: MUTED }}>{item.options.map(o => o.name).join(', ')}</span>}
                            {item.notes && <span className="block text-xs italic ml-6" style={{ color: MUTED }}>« {item.notes} »</span>}
                          </span>
                          <span className="font-semibold tabular-nums whitespace-nowrap">{money(Number(item.price) * item.quantity)}</span>
                        </li>
                      ))}
                      <li className="flex justify-between py-3 text-[15px] font-bold">
                        <span>{t('w.vendorOrders.k34')}</span><span className="tabular-nums">{money(order.total)}</span>
                      </li>
                    </ul>

                    {order.driver_name && (
                      <p className="flex items-center gap-2 text-sm mb-4" style={{ color: BODY }}>
                        <Bike size={15} style={{ color: '#2f6b3a' }} /> {t('w.vendorOrders.k35')} <strong>{order.driver_name}</strong>
                      </p>
                    )}

                    <div className="flex gap-2.5 flex-wrap">
                      {canAdvance && (
                        <button onClick={() => updateStatus(order.id, nextStatus)}
                          className="rounded-full px-5 py-2.5 text-sm font-bold text-white flex items-center gap-2 transition-transform hover:-translate-y-0.5" style={{ backgroundColor: INK }}>
                          <CheckCircle size={15} /> {t(NEXT_LABEL[order.status])}
                        </button>
                      )}
                      {['preparing', 'ready'].includes(order.status) && !pickup && (
                        <button onClick={() => setAssignModal(order.id)}
                          className="rounded-full px-5 py-2.5 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: INK }}>
                          <Bike size={15} /> {order.driver_id ? t('w.vendorOrders.k36') : t('w.vendorOrders.k37')}
                        </button>
                      )}
                      <Link to="/messages" className="rounded-full px-5 py-2.5 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: '#d9cfc2' }}>
                        <MessageCircle size={15} /> {t('w.vendorOrders.k39')}
                      </Link>
                      {order.status === 'pending' && (
                        <button onClick={() => updateStatus(order.id, 'cancelled')}
                          className="rounded-full px-5 py-2.5 text-sm font-bold flex items-center gap-2 ml-auto" style={{ color: '#b42318' }}>
                          <XCircle size={15} /> {t('w.vendorOrders.k38')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {isActive && !loading && <PaginationControls page={activePage} totalPages={activeTotalPages} onPageChange={setActivePage} />}
      {!isActive && !pastLoading && <PaginationControls page={pastPage} totalPages={pastTotalPages} onPageChange={setPastPage} />}

      {assignModal && (
        <AssignDriverModal
          orderId={assignModal}
          restaurantId={restaurantId}
          currentDriverId={activeOrders.find(o => o.id === assignModal)?.driver_id}
          onClose={() => setAssignModal(null)}
          onAssigned={(driverId, driverName) => handleDriverAssigned(assignModal, driverId, driverName)}
        />
      )}
    </div>
  )
}
