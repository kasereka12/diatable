import { dateLocale } from '../../lib/locale'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { useState, useEffect, useCallback } from 'react'
import type { LucideIcon } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  Package, Clock, CheckCircle, ChefHat, Utensils, Truck, XCircle,
  Phone, MapPin, MessageCircle, Bike
} from 'lucide-react'
import { Link } from 'react-router-dom'
import AssignDriverModal from '../AssignDriverModal'
import PaginationControls from '../ui/PaginationControls'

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

interface StatusConfig { label: string; color: string; bg: string; border: string; icon: LucideIcon }

const STATUS_CONFIG: Record<string, StatusConfig> = {
  pending:    { get label() { return i18n.t('w.vendorOrders.k1') },      color: 'text-amber-600',  bg: 'bg-amber-50',   border: 'border-amber-200', icon: Clock },
  confirmed:  { get label() { return i18n.t('w.vendorOrders.k2') },      color: 'text-blue-600',   bg: 'bg-blue-50',    border: 'border-blue-200',  icon: CheckCircle },
  preparing:  { get label() { return i18n.t('w.vendorOrders.k3') },  color: 'text-orange-600', bg: 'bg-orange-50',  border: 'border-orange-200', icon: ChefHat },
  ready:      { get label() { return i18n.t('w.vendorOrders.k4') },           color: 'text-purple-600', bg: 'bg-purple-50',  border: 'border-purple-200', icon: Utensils },
  delivered:  { get label() { return i18n.t('w.vendorOrders.k5') },          color: 'text-green-600',  bg: 'bg-green-50',   border: 'border-green-200',  icon: Truck },
  cancelled:  { get label() { return i18n.t('w.vendorOrders.k6') },         color: 'text-red-600',    bg: 'bg-red-50',     border: 'border-red-200',    icon: XCircle },
}

const NEXT_STATUS: Record<string, string> = {
  pending:   'confirmed',
  confirmed: 'preparing',
  preparing: 'ready',
  ready:     'delivered',
}

const NEXT_LABEL: Record<string, string> = {
  get pending() { return i18n.t('w.vendorOrders.k7') },
  get confirmed() { return i18n.t('w.vendorOrders.k8') },
  get preparing() { return i18n.t('w.vendorOrders.k9') },
  get ready() { return i18n.t('w.vendorOrders.k10') },
}

const ORDERS_PAGE_SIZE = 15
const ORDER_SELECT = '*, order_items(*), customer:profiles!orders_customer_id_fkey(full_name, email)'

const ACTIVE_STATUSES = ['pending', 'confirmed', 'preparing', 'ready']
const PAST_STATUSES = ['delivered', 'cancelled']

const ACTIVE_STATUS_FILTERS = ['all', ...ACTIVE_STATUSES]
const PAST_STATUS_FILTERS = ['all', ...PAST_STATUSES]

export default function VendorOrders({ restaurantId }: { restaurantId: string }) {
  const { t } = useTranslation()
  // Both tabs are now paginated and filterable server-side — a busy
  // restaurant can easily have dozens of orders sitting "en cours" at once,
  // not just a handful.
  const [activeOrders, setActiveOrders] = useState<Order[]>([])
  const [pastOrders, setPastOrders] = useState<Order[]>([])
  const [activeTotal, setActiveTotal] = useState(0)
  const [pastTotal, setPastTotal] = useState(0)
  const [activePage, setActivePage] = useState(0)
  const [pastPage, setPastPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [pastLoading, setPastLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('active')
  const [activeStatusFilter, setActiveStatusFilter] = useState('all')
  const [pastStatusFilter, setPastStatusFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all') // 'all' | 'delivery' | 'pickup'
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [assignModal, setAssignModal] = useState<string | null>(null) // order id

  const loadActive = useCallback(async () => {
    if (!restaurantId) return
    setLoading(true)
    const from = activePage * ORDERS_PAGE_SIZE
    const to = from + ORDERS_PAGE_SIZE - 1
    let query = supabase
      .from('orders')
      .select(ORDER_SELECT, { count: 'exact' })
      .eq('restaurant_id', restaurantId)
    query = activeStatusFilter === 'all' ? query.in('status', ACTIVE_STATUSES) : query.eq('status', activeStatusFilter)
    if (modeFilter !== 'all') query = query.eq('delivery_mode', modeFilter)
    const { data, count } = await query.order('created_at', { ascending: false }).range(from, to)
    setActiveOrders((data || []) as unknown as Order[])
    setActiveTotal(count ?? 0)
    setLoading(false)
  }, [restaurantId, activePage, activeStatusFilter, modeFilter])

  const loadPast = useCallback(async () => {
    if (!restaurantId) return
    setPastLoading(true)
    const from = pastPage * ORDERS_PAGE_SIZE
    const to = from + ORDERS_PAGE_SIZE - 1
    let query = supabase
      .from('orders')
      .select(ORDER_SELECT, { count: 'exact' })
      .eq('restaurant_id', restaurantId)
    query = pastStatusFilter === 'all' ? query.in('status', PAST_STATUSES) : query.eq('status', pastStatusFilter)
    if (modeFilter !== 'all') query = query.eq('delivery_mode', modeFilter)
    const { data, count } = await query.order('created_at', { ascending: false }).range(from, to)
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
      if (t('w.vendorOrders.k12') in window && Notification.permission === 'default') void Notification.requestPermission()
    }
    document.addEventListener('click', askNotifications, { once: true })

    const channel = supabase
      .channel('vendor-orders-' + restaurantId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload: { eventType?: string; new?: { status?: string } }) => {
          if (payload.eventType === 'INSERT' && payload.new?.status === 'pending') {
            playNewOrderChime()
            if (t('w.vendorOrders.k12') in window && Notification.permission === 'granted' && document.hidden) {
              try { new Notification('Nouvelle commande', { body: 'Une nouvelle commande vient d\'arriver sur DiaTable.' }) } catch { /* ignore */ }
            }
          }
          loadActive(); loadPast()
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel); document.removeEventListener('click', askNotifications) }
  }, [restaurantId, loadActive, loadPast])

  useEffect(() => {
    if (activeTab === 'past') loadPast()
  }, [activeTab, loadPast])

  // Any filter change restarts pagination from page 1 on the relevant tab.
  useEffect(() => { setActivePage(0) }, [activeStatusFilter, modeFilter])
  useEffect(() => { setPastPage(0) }, [pastStatusFilter, modeFilter])

  const activeTotalPages = Math.max(1, Math.ceil(activeTotal / ORDERS_PAGE_SIZE))
  const pastTotalPages   = Math.max(1, Math.ceil(pastTotal / ORDERS_PAGE_SIZE))

  async function updateStatus(orderId: string, newStatus: string) {
    await (supabase.from('orders') as any).update({ status: newStatus }).eq('id', orderId)
    if (['delivered', 'cancelled'].includes(newStatus)) {
      setActiveOrders(prev => prev.filter(o => o.id !== orderId))
      if (activeTab === 'past') loadPast()
    } else {
      setActiveOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
    }
  }

  function handleDriverAssigned(orderId: string, driverId: string, driverName: string) {
    setActiveOrders(prev => prev.map(o =>
      o.id === orderId ? { ...o, driver_id: driverId || null, driver_name: driverName || null } : o
    ))
  }

  async function cancelOrder(orderId: string) {
    await updateStatus(orderId, 'cancelled')
  }

  const displayedOrders = activeTab === 'active' ? activeOrders : pastOrders
  const displayedLoading = activeTab === 'active' ? loading : pastLoading

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-serif font-bold text-dark flex items-center gap-2">
          <Package size={24} className="text-gold" /> {t('w.vendorOrders.k13')}
        </h1>
        <div className="flex items-center gap-2">
          {activeTotal > 0 && (
            <span className="bg-gold text-dark text-xs font-bold px-3 py-1 rounded-full">
              {activeTotal} {t('w.vendorOrders.k14')}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-light p-1 flex gap-1">
        <button
          onClick={() => setActiveTab('active')}
          className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'active' ? 'bg-yellow-400 text-gray-900' : 'text-gray-500 hover:text-dark'
          }`}
        >
          {t('w.vendorOrders.k15')}{activeTotal})
        </button>
        <button
          onClick={() => setActiveTab('past')}
          className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all ${
            activeTab === 'past' ? 'bg-yellow-400 text-gray-900' : 'text-gray-500 hover:text-dark'
          }`}
        >
          {t('w.vendorOrders.k16')}{pastTotal})
        </button>
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(activeTab === 'active' ? ACTIVE_STATUS_FILTERS : PAST_STATUS_FILTERS).map(s => (
            <button
              key={s}
              onClick={() => activeTab === 'active' ? setActiveStatusFilter(s) : setPastStatusFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                (activeTab === 'active' ? activeStatusFilter : pastStatusFilter) === s
                  ? 'bg-dark text-white border-dark'
                  : 'bg-white text-gray-500 border-light hover:text-dark'
              }`}
            >
              {s === 'all' ? t('w.vendorOrders.k17') : STATUS_CONFIG[s].label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { val: 'all', label: t('w.vendorOrders.k18') },
            { val: 'delivery', label: t('w.vendorOrders.k19') },
            { val: 'pickup', label: t('w.vendorOrders.k20') },
          ].map(m => (
            <button
              key={m.val}
              onClick={() => setModeFilter(m.val)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                modeFilter === m.val
                  ? 'bg-dark text-white border-dark'
                  : 'bg-white text-gray-500 border-light hover:text-dark'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {displayedLoading ? (
        <div className="text-center py-12 text-gray-400">{t('w.vendorOrders.k21')}</div>
      ) : displayedOrders.length === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm border border-light">
          <Package size={40} className="text-gray-200 mx-auto mb-3" />
          {(activeTab === 'active' ? activeStatusFilter : pastStatusFilter) !== 'all' || modeFilter !== 'all' ? (
            <>
              <p className="font-semibold text-dark mb-1">{t('w.vendorOrders.k22')}</p>
              <p className="text-sm text-gray-400">{t('w.vendorOrders.k23')}</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-dark mb-1">
                {activeTab === 'active' ? t('w.vendorOrders.k24') : t('w.vendorOrders.k25')}
              </p>
              <p className="text-sm text-gray-400">
                {activeTab === 'active' ? t('w.vendorOrders.k26') : t('w.vendorOrders.k27')}
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedOrders.map(order => {
            const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending
            const StatusIcon = status.icon
            const isExpanded = expandedOrder === order.id
            const nextStatus = NEXT_STATUS[order.status]
            const nextLabel = NEXT_LABEL[order.status]

            return (
              <div key={order.id} className="bg-white rounded-xl shadow-sm border border-light overflow-hidden">
                {/* Header */}
                <button
                  onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-cream/50 transition-all"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${status.bg}`}>
                      <StatusIcon size={18} className={status.color} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-dark">
                        {t('w.vendorOrders.k28')}{order.id.slice(0, 8)}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {order.customer?.full_name || order.customer_name || t('w.vendorOrders.k29')} · {new Date(order.created_at).toLocaleString(dateLocale(), {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        })}
                      </p>
                      {order.scheduled_for && (
                        <p className="mt-1 inline-flex rounded-full bg-orange-50 px-2 py-0.5 text-xs font-bold text-[#c5611a]">{scheduledLabel(order.scheduled_for)}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      order.delivery_mode === 'pickup'
                        ? 'bg-violet-50 text-violet-600 border-violet-200'
                        : 'bg-sky-50 text-sky-600 border-sky-200'
                    } border`}>
                      {order.delivery_mode === 'pickup' ? t('w.vendorOrders.k20') : t('w.vendorOrders.k19')}
                    </span>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${status.bg} ${status.color} ${status.border} border`}>
                      {status.label}
                    </span>
                    <span className="text-sm font-bold text-dark">{Number(order.total).toFixed(2)} MAD</span>
                  </div>
                </button>

                {/* Expanded content */}
                {isExpanded && (
                  <div className="px-5 pb-5 border-t border-light">
                    {/* Customer info */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 py-4">
                      <div className="flex items-center gap-2 text-sm">
                        <Phone size={14} className="text-gold" />
                        <span className="text-dark">{order.delivery_phone || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin size={14} className="text-gold" />
                        <span className="text-dark truncate">{order.delivery_address || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Package size={14} className="text-gold" />
                        <span className="text-dark">
                          {order.delivery_mode === 'pickup' ? t('w.vendorOrders.k30') : t('w.vendorOrders.k31')} {t('w.vendorOrders.k32')}
                        </span>
                      </div>
                    </div>

                    {order.delivery_notes && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-800 mb-4">
                        <strong>{t('w.vendorOrders.k33')}</strong> {order.delivery_notes}
                      </div>
                    )}

                    {/* Items */}
                    <div className="space-y-2 mb-4">
                      {(order.order_items || []).map(item => (
                        <div key={item.id} className="flex justify-between text-sm py-1.5 border-b border-gray-50 last:border-0">
                          <span className="text-dark">
                            <span className="font-bold text-gold mr-1">{item.quantity}x</span>
                            {item.name}
                            {item.options && item.options.length > 0 && (
                              <span className="block text-xs text-muted ml-5">{item.options.map(o => o.name).join(', ')}</span>
                            )}
                            {item.notes && <span className="block text-xs italic text-muted ml-5">« {item.notes} »</span>}
                          </span>
                          <span className="text-dark font-semibold">{(Number(item.price) * item.quantity).toFixed(2)} MAD</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm font-bold pt-2 border-t border-light">
                        <span className="text-dark">{t('w.vendorOrders.k34')}</span>
                        <span className="text-gold-dark">{Number(order.total).toFixed(2)} MAD</span>
                      </div>
                    </div>

                    {/* Livreur assigné */}
                    {order.driver_name && (
                      <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm text-green-700 mb-3">
                        <Bike size={14} />
                        <span>{t('w.vendorOrders.k35')} <strong>{order.driver_name}</strong></span>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 flex-wrap">
                      {nextStatus && (
                        <button
                          onClick={() => updateStatus(order.id, nextStatus)}
                          className="bg-yellow-400 text-gray-900 font-semibold px-4 py-2 rounded-lg text-sm hover:bg-yellow-500 transition-colors flex items-center gap-1.5"
                        >
                          <CheckCircle size={14} /> {nextLabel}
                        </button>
                      )}
                      {/* Assigner un livreur — visible dès que la commande est en prépa et mode livraison */}
                      {['preparing', 'ready'].includes(order.status) && order.delivery_mode !== 'pickup' && (
                        <button
                          onClick={() => setAssignModal(order.id)}
                          className="border border-[#c5611a]/40 text-[#c5611a] px-4 py-2 rounded-lg text-sm hover:bg-[#c5611a]/[0.06] transition-colors flex items-center gap-1.5 font-semibold"
                        >
                          <Bike size={14} />
                          {order.driver_id ? t('w.vendorOrders.k36') : t('w.vendorOrders.k37')}
                        </button>
                      )}
                      {order.status === 'pending' && (
                        <button
                          onClick={() => cancelOrder(order.id)}
                          className="border border-red-200 text-red-500 px-4 py-2 rounded-lg text-sm hover:bg-red-50 transition-colors flex items-center gap-1.5"
                        >
                          <XCircle size={14} /> {t('w.vendorOrders.k38')}
                        </button>
                      )}
                      <Link
                        to="/messages"
                        className="border border-gray-200 text-gray-600 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition-colors flex items-center gap-1.5"
                      >
                        <MessageCircle size={14} /> {t('w.vendorOrders.k39')}
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {activeTab === 'active' && !loading && (
        <PaginationControls page={activePage} totalPages={activeTotalPages} onPageChange={setActivePage} />
      )}
      {activeTab === 'past' && !pastLoading && (
        <PaginationControls page={pastPage} totalPages={pastTotalPages} onPageChange={setPastPage} />
      )}

      {/* Modal assignation livreur */}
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
