import { dateLocale } from '../lib/locale'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../assets/LogoBlanc.png'
import {
  LayoutDashboard, Package, History, Bike, MapPin, CheckCircle, Clock,
  ChefHat, Truck, LogOut, Phone, Pencil, X as XIcon, AlertCircle, Mail,
  Navigation, Navigation2, Wifi, WifiOff, TrendingUp, Menu, Eye, Power,
  Route, Hand, Camera, FileText, ShieldCheck,
} from 'lucide-react'
import PartnerFilePanel, { PartnerRulesGate } from '../components/partner/PartnerFilePanel'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/ToastContext'
import { isAllowedPhoto, photoExt } from '../lib/photoFile'
import { useAuth } from '../context/AuthContext'
import { keepSnapshot, peekSnapshot } from '../lib/memorySnapshot'
import { VEHICLE_LABEL } from '../hooks/useDeliveryDrivers'
import { acceptOffer, declineOffer } from '../lib/driverAssignment'
import { useDriverDocumentUrls } from '../hooks/useDriverDocumentUrls'
import { confirmDelivery } from '@diatable/core'

// ─── Palette DiaTable ─────────────────────────────────────────────────────────
const C = {
  terra:      '#c5611a',
  terraLight: '#d9722a',
  bronze:     '#bd9f87',
  cream:      '#eae5d9',
  creamLight: '#f8f8f8',
  dark:       '#1f1f1f',
  dark2:      '#504640',
  muted:      '#80716a',
}

interface DriverProfile {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  vehicle_type: string | null
  type: string
  is_active: boolean
  is_available: boolean
  license_number: string | null
  license_photo_url: string | null
  vehicle_brand: string | null
  vehicle_plate: string | null
  photo_front: string | null
  photo_back: string | null
  photo_left: string | null
  photo_right: string | null
  restaurant?: { name: string; flag: string } | null
}

const REQUIRED_DOC_FIELDS = [
  'license_number', 'license_photo_url', 'vehicle_brand', 'vehicle_plate',
  'photo_front', 'photo_back', 'photo_left', 'photo_right',
] as const

function isDriverProfileComplete(d: DriverProfile): boolean {
  return REQUIRED_DOC_FIELDS.every(f => !!d[f])
}

const inputClsDark = `w-full bg-white/[0.06] border border-white/10 rounded-xl px-4 py-3
  text-white text-sm placeholder-white/30
  focus:outline-none focus:border-[#c5611a] focus:bg-white/[0.08] transition-all`

interface AssignedOrder {
  id: string
  status: string
  total: number
  delivery_address: string | null
  delivery_lat: number | null
  delivery_lng: number | null
  delivery_phone: string | null
  customer_name: string | null
  restaurant: { name: string; flag: string; location: string | null; address?: string | null; latitude?: number | null; longitude?: number | null } | null
  created_at: string
}

// Deliveries by motorbike only (migration 20261220).
const VEHICLE_OPTIONS = [
  { value: 'moto',    get label() { return i18n.t('w.driverDashboard.k1') } },
]

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  confirmed: { get label() { return i18n.t('w.driverDashboard.k2') },      color: '#2563eb', bg: 'rgba(37,99,235,0.10)',  icon: CheckCircle },
  preparing: { get label() { return i18n.t('w.driverDashboard.k3') }, color: '#d97706', bg: 'rgba(217,119,6,0.10)',  icon: ChefHat },
  ready:     { get label() { return i18n.t('w.driverDashboard.k4') }, color: '#7c3aed', bg: 'rgba(124,58,237,0.10)', icon: Package },
  delivered: { get label() { return i18n.t('w.driverDashboard.k5') },         color: '#16a34a', bg: 'rgba(22,163,74,0.10)',  icon: Truck },
}

interface DeliveryOffer {
  id: string
  order_id: string
  distance_km: number | null
  order: {
    id: string
    total: number
    delivery_address: string | null
    customer_name: string | null
    status: string
    restaurant: { name: string; flag: string } | null
  } | null
}

type Section = 'apercu' | 'encours' | 'historique' | 'dossier'
type GeoStatus = 'idle' | 'requesting' | 'active' | 'denied'

// ─── NavItem (reprend le style vendeur) ────────────────────────────────────────
function NavItem({ icon: Icon, label, active, badge, onClick }: {
  icon: React.ElementType; label: string; active: boolean; badge?: number; onClick: () => void
}) {
  return (
    <button onClick={onClick}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
      style={active ? { backgroundColor: C.terra, color: C.creamLight, fontWeight: 600 } : { color: 'rgba(248,248,248,0.65)' }}
      onMouseEnter={e => { if (!active) { e.currentTarget.style.backgroundColor = 'rgba(248,248,248,0.08)'; e.currentTarget.style.color = C.creamLight } }}
      onMouseLeave={e => { if (!active) { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(248,248,248,0.65)' } }}>
      <Icon size={18} className="shrink-0" />
      <span className="flex-1 text-left truncate">{label}</span>
      {badge ? (
        <span className="text-white text-xs font-bold min-w-[1.25rem] h-5 px-1 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: C.terra }}>{badge}</span>
      ) : null}
    </button>
  )
}

// ─── StatCard (reprend le style vendeur) ───────────────────────────────────────
function StatCard({ icon: Icon, value, label, accent }: {
  icon: React.ElementType; value: React.ReactNode; label: string; accent?: string
}) {
  const color = accent ?? C.terra
  return (
    <div className="rounded-xl p-5 shadow-sm flex flex-col gap-3"
      style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
      <div className="w-10 h-10 rounded-lg flex items-center justify-center"
        style={{ backgroundColor: `${color}1a` }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold leading-none" style={{ color: C.dark }}>{value}</p>
        <p className="text-xs font-medium mt-1.5" style={{ color: C.muted }}>{label}</p>
      </div>
    </div>
  )
}

export default function DriverDashboard() {
  const toast = useToast()
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const navigate           = useNavigate()

  // Last dashboard seen in this tab: shown at once, refreshed silently.
  type Snapshot = { driver: DriverProfile; orders: AssignedOrder[]; history: AssignedOrder[]; offers: DeliveryOffer[] }
  const cached = peekSnapshot<Snapshot>('driver-dashboard', user?.id)
  const [driver,   setDriver]   = useState<DriverProfile | null>(() => cached?.driver ?? null)
  const [orders,   setOrders]   = useState<AssignedOrder[]>(() => cached?.orders ?? [])
  const [history,  setHistory]  = useState<AssignedOrder[]>(() => cached?.history ?? [])
  const [offers,   setOffers]   = useState<DeliveryOffer[]>(() => cached?.offers ?? [])
  // Hand-over: the customer's 4-digit code closes the run (confirm_delivery).
  const [handover, setHandover] = useState<{ orderId: string; code: string; msg: string; busy: boolean; locked: boolean } | null>(null)
  const [respondingOffer, setRespondingOffer] = useState<string | null>(null)
  const [loading,  setLoading]  = useState(!cached)
  const [section,  setSection]  = useState<Section>('apercu')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle')
  const watchRef    = useRef<number | null>(null)
  const driverIdRef = useRef<string | null>(null)

  const [editing,  setEditing]  = useState(false)
  const [editForm, setEditForm] = useState({ full_name: '', phone: '', email: '', vehicle_type: 'moto' })
  const [saving,   setSaving]   = useState(false)
  const [editErr,  setEditErr]  = useState('')

  // ── Load ───────────────────────────────────────────────────────────────────
  // `user` is guaranteed here — the /livreur route is wrapped in ProtectedRoute.
  useEffect(() => {
    load()
    return () => stopGps()
  }, [user])

  async function load() {
    if (!peekSnapshot('driver-dashboard', user?.id)) setLoading(true)

    const byId = await supabase
      .from('delivery_drivers')
      .select('*, restaurant:restaurants(name, flag)')
      .eq('profile_id', user!.id)
      .maybeSingle()

    let driverData = byId.data as DriverProfile | null

    if (!driverData && user!.email) {
      const byEmail = await supabase
        .from('delivery_drivers')
        .select('*, restaurant:restaurants(name, flag)')
        .eq('email', user!.email)
        .is('profile_id', null)
        .maybeSingle()
      driverData = byEmail.data as DriverProfile | null
    }

    if (!driverData) { navigate('/devenir-livreur', { replace: true }); return }

    if (!(driverData as any).profile_id) {
      await (supabase.from('delivery_drivers') as any).update({ profile_id: user!.id }).eq('id', driverData.id)
    }

    driverIdRef.current = driverData.id
    setDriver(driverData)
    setEditForm({
      full_name:    driverData.full_name,
      phone:        driverData.phone ?? '',
      email:        driverData.email ?? '',
      vehicle_type: driverData.vehicle_type ?? 'moto',
    })

    // '*': handover_deferred_at (migration 20261218) is read when present.
    // A home cook's exact address and position are private (migration
    // 20261232): RLS lets the driver read them during a run.
    const colsBase = '*, restaurant:restaurants(name, flag, location, address, latitude, longitude)'
    const colsExact = '*, restaurant:restaurants(name, flag, location, address, latitude, longitude, private:restaurant_private_locations(address, latitude, longitude))'
    const selectRuns = (cols: string) => Promise.all([
      supabase.from('orders').select(cols)
        .eq('driver_id', driverData.id)
        .not('status', 'in', '("delivered","cancelled")')
        // In the order received: the oldest run first.
        .order('created_at', { ascending: true }),
      supabase.from('orders').select(cols)
        .eq('driver_id', driverData.id)
        .eq('status', 'delivered')
        .order('created_at', { ascending: false })
        .limit(30),
    ])
    let [activeRes, historyRes] = await selectRuns(colsExact)
    // Table not created yet (migration not applied): same list without it.
    if (activeRes.error?.code === 'PGRST200' || historyRes.error?.code === 'PGRST200') {
      [activeRes, historyRes] = await selectRuns(colsBase)
    }
    type Exact = { address: string | null; latitude: number | null; longitude: number | null }
    const withExactPickup = (o: AssignedOrder): AssignedOrder => {
      const r = o.restaurant as (AssignedOrder['restaurant'] & { private?: Exact | Exact[] | null }) | null
      if (!r) return o
      const { private: priv, ...rest } = r
      const exact = Array.isArray(priv) ? priv[0] : priv
      return { ...o, restaurant: exact ? { ...rest, address: exact.address ?? rest.address, latitude: exact.latitude ?? rest.latitude, longitude: exact.longitude ?? rest.longitude } : rest }
    }

    const queueKey = (o: AssignedOrder) => new Date((o as AssignedOrder & { handover_deferred_at?: string | null }).handover_deferred_at ?? o.created_at).getTime()
    const activeRuns = ((activeRes.data || []) as unknown as AssignedOrder[]).map(withExactPickup).sort((a, b) => queueKey(a) - queueKey(b) || a.id.localeCompare(b.id))
    const pastRuns = ((historyRes.data || []) as unknown as AssignedOrder[]).map(withExactPickup)
    setOrders(activeRuns)
    setHistory(pastRuns)
    const pending = await loadOffers(driverData.id)
    keepSnapshot<Snapshot>('driver-dashboard', user!.id, { driver: driverData, orders: activeRuns, history: pastRuns, offers: pending })
    setLoading(false)
    if ((driverData as any).is_active && ((driverData as any).type === 'restaurant' || isDriverProfileComplete(driverData as DriverProfile))) startGps()
  }

  async function loadOffers(driverId: string) {
    const { data } = await supabase
      .from('delivery_offers')
      .select('id, order_id, distance_km, order:orders(id, total, delivery_address, customer_name, status, restaurant:restaurants(name, flag))')
      .eq('driver_id', driverId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
    const pending = (data || []) as DeliveryOffer[]
    setOffers(pending)
    return pending
  }

  // Realtime : nouvelles propositions poussées au livreur
  useEffect(() => {
    if (!driver) return
    const channel = supabase
      .channel(`offers_${driver.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_offers', filter: `driver_id=eq.${driver.id}` },
        () => loadOffers(driver.id))
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [driver?.id])

  // ── Répondre à une proposition ───────────────────────────────────────────────
  async function handleAccept(offer: DeliveryOffer) {
    if (!driver || !offer.order) return
    setRespondingOffer(offer.id)
    const res = await acceptOffer(offer.id, offer.order_id, driver.id, driver.full_name)
    setRespondingOffer(null)
    setOffers(prev => prev.filter(o => o.id !== offer.id))
    if (res.ok) {
      setDriver(prev => prev ? { ...prev, is_available: false } : prev)
      await load()
      setSection('encours')
    } else if (res.reason === 'already_taken') {
      // course déjà prise par un autre livreur
    }
  }

  async function handleDecline(offer: DeliveryOffer) {
    setRespondingOffer(offer.id)
    await declineOffer(offer.id)
    setRespondingOffer(null)
    setOffers(prev => prev.filter(o => o.id !== offer.id))
  }

  // ── GPS ─────────────────────────────────────────────────────────────────────
  const startGps = useCallback(() => {
    if (!navigator.geolocation) return
    setGeoStatus('requesting')
    watchRef.current = navigator.geolocation.watchPosition(
      pos => {
        setGeoStatus('active')
        if (driverIdRef.current) {
          (supabase.from('delivery_drivers') as any).update({
            current_lat: pos.coords.latitude,
            current_lng: pos.coords.longitude,
            location_updated_at: new Date().toISOString(),
          }).eq('id', driverIdRef.current)
        }
      },
      () => setGeoStatus('denied'),
      { enableHighAccuracy: true, maximumAge: 15000 }
    )
  }, [])

  function stopGps() {
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current)
      watchRef.current = null
    }
  }

  function openMaps(lat: number | null, lng: number | null, address: string | null) {
    const dest = lat && lng ? `${lat},${lng}` : address ? encodeURIComponent(address) : null
    if (!dest) return
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`, '_blank')
  }

  // ── Actions ───────────────────────────────────────────────────────────────────
  async function toggleAvailability() {
    if (!driver) return
    const next = !driver.is_available
    // Optimistic: switched at once, put back if the server refuses.
    setDriver(prev => prev ? { ...prev, is_available: next } : prev)
    const { error } = await (supabase.from('delivery_drivers') as any).update({ is_available: next }).eq('id', driver.id)
    if (!error) return
    setDriver(prev => prev ? { ...prev, is_available: !next } : prev)
    // The file (identity, deposit, rules) must be complete to take runs (migration 20261220).
    if (String(error.message).includes('partner_not_ready')) { window.alert(t('w.driverDashboard.k7')); setSection('dossier') }
    else toast.error(t('common.action_failed'))
  }

  function markDelivered(orderId: string) {
    setHandover({ orderId, code: '', msg: '', busy: false, locked: false })
  }

  async function submitHandover() {
    if (!handover || handover.code.length !== 4) return
    const { orderId, code } = handover
    setHandover(h => h && { ...h, busy: true, msg: '' })
    try {
      const res = await confirmDelivery(supabase, orderId, code)
      if (res.result === 'ok') {
        const done = orders.find(o => o.id === orderId)
        setOrders(prev => prev.filter(o => o.id !== orderId))
        if (done) setHistory(prev => [{ ...done, status: 'delivered' }, ...prev])
        setHandover(null)
      } else if (res.result === 'not_first') {
        setHandover(h => h && { ...h, busy: false, code: '', msg: t('w.driverDashboard.k8') })
      } else if (res.result === 'locked') {
        setHandover(h => h && { ...h, busy: false, code: '', locked: true, msg: t('w.driverDashboard.k9') })
      } else {
        const n = res.attempts_left
        setHandover(h => h && { ...h, busy: false, code: '', msg: `Code incorrect. Il reste ${n} essai${n > 1 ? 's' : ''}.` })
      }
    } catch {
      setHandover(h => h && { ...h, busy: false, msg: t('w.driverDashboard.k10') })
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    setEditErr('')
    if (!editForm.full_name.trim()) return setEditErr(t('w.driverDashboard.k11'))
    setSaving(true)
    const { error: dbErr } = await (supabase.from('delivery_drivers') as any).update({
      full_name:    editForm.full_name.trim(),
      phone:        editForm.phone.trim() || null,
      email:        editForm.email.trim() || null,
      vehicle_type: editForm.vehicle_type,
    }).eq('id', driver!.id)
    setSaving(false)
    if (dbErr) return setEditErr(dbErr.message)
    setDriver(prev => prev ? { ...prev, ...editForm, phone: editForm.phone || null, email: editForm.email || null } : prev)
    setEditing(false)
  }

  async function handleSignOut() {
    stopGps()
    await signOut()
    navigate('/', { replace: true })
  }

  const firstName    = driver?.full_name.split(' ')[0] ?? ''
  const todayCount   = history.filter(o => new Date(o.created_at).toDateString() === new Date().toDateString()).length
  const today        = new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: C.cream }}>
      <div className="w-10 h-10 rounded-full border-4 animate-spin"
        style={{ borderColor: 'rgba(197,97,26,0.25)', borderTopColor: C.terra }} />
    </div>
  )

  // Profil incomplet : toujours proposer de le compléter, actif ou non
  // (ex : un livreur activé manuellement par l'admin avant d'avoir tout soumis).
  // Restaurant drivers: the restaurant handles their papers (no file, no deposit).
  if (driver && driver.type !== 'restaurant' && !isDriverProfileComplete(driver)) {
    return <DriverDocsForm driver={driver} onSubmitted={setDriver} onSignOut={handleSignOut} />
  }

  // Profil complet mais pas encore validé par l'admin.
  if (driver && !driver.is_active) {
    return (
      <DriverPendingApproval firstName={firstName} onSignOut={handleSignOut}>
        {user && <PartnerFilePanel role="driver" userId={user.id} />}
      </DriverPendingApproval>
    )
  }

  // ── Sidebar ───────────────────────────────────────────────────────────────────
  const sidebarContent = driver && (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 flex items-center gap-2.5" style={{ borderBottom: '1px solid rgba(248,248,248,0.10)' }}>
        <img src={Logo} alt="DiaTable" className="w-9 h-9 object-contain flex-shrink-0" />
        <div>
          <span className="font-serif text-2xl font-bold" style={{ color: C.terra }}>DiaTable</span>
          <p className="text-xs mt-0.5" style={{ color: 'rgba(248,248,248,0.35)' }}>{t('w.driverDashboard.k13')}</p>
        </div>
      </div>

      {/* Driver identity */}
      <div className="px-6 py-4 flex items-center gap-3" style={{ borderBottom: '1px solid rgba(248,248,248,0.10)' }}>
        <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0"
          style={{ backgroundColor: C.terra, color: C.creamLight }}>
          {driver.full_name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate" style={{ color: C.creamLight }}>{driver.full_name}</p>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            <span className="text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1"
              style={{ backgroundColor: driver.is_available ? 'rgba(34,197,94,0.20)' : 'rgba(248,248,248,0.10)', color: driver.is_available ? '#4ade80' : 'rgba(248,248,248,0.5)' }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: driver.is_available ? '#22c55e' : '#9ca3af' }} />
              {driver.is_available ? t('w.driverDashboard.k14') : t('w.driverDashboard.k15')}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1 font-semibold"
              style={{
                backgroundColor: geoStatus === 'active' ? 'rgba(34,197,94,0.20)' : geoStatus === 'denied' ? 'rgba(239,68,68,0.15)' : 'rgba(248,248,248,0.10)',
                color: geoStatus === 'active' ? '#4ade80' : geoStatus === 'denied' ? '#fca5a5' : 'rgba(248,248,248,0.5)',
              }}>
              {geoStatus === 'active' ? <Wifi size={11} /> : geoStatus === 'denied' ? <WifiOff size={11} /> : <Navigation size={11} />} GPS
            </span>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <NavItem icon={LayoutDashboard} label={t('w.driverDashboard.k16')}       active={section === 'apercu'}       onClick={() => { setSection('apercu'); setSidebarOpen(false) }} badge={offers.length || undefined} />
        <NavItem icon={Package}         label={t('w.driverDashboard.k17')}     active={section === 'encours'}      onClick={() => { setSection('encours'); setSidebarOpen(false) }} badge={orders.length || undefined} />
        <NavItem icon={History}         label={t('w.driverDashboard.k18')}   active={section === 'historique'}   onClick={() => { setSection('historique'); setSidebarOpen(false) }} />
        {driver.type !== 'restaurant' && <NavItem icon={ShieldCheck}     label={t('w.driverDashboard.k19')}  active={section === 'dossier'}      onClick={() => { setSection('dossier'); setSidebarOpen(false) }} />}
      </nav>

      <div className="px-3 py-4 space-y-1" style={{ borderTop: '1px solid rgba(248,248,248,0.10)' }}>
        <Link to="/"
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
          style={{ color: 'rgba(248,248,248,0.65)' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(248,248,248,0.08)'; e.currentTarget.style.color = C.creamLight }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(248,248,248,0.65)' }}>
          <Eye size={18} className="shrink-0" /> <span>{t('w.driverDashboard.k20')}</span>
        </Link>
        <button onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
          style={{ color: 'rgba(248,248,248,0.65)' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.15)'; e.currentTarget.style.color = '#fca5a5' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(248,248,248,0.65)' }}>
          <LogOut size={18} className="shrink-0" /> <span>{t('w.driverDashboard.k21')}</span>
        </button>
      </div>
    </div>
  )

  // ── Sections ────────────────────────────────────────────────────────────────
  function renderApercu() {
    if (!driver) return null
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold" style={{ color: C.dark }}>{t('w.driverDashboard.k22')} {firstName}</h1>
          <p className="text-sm mt-1 capitalize" style={{ color: C.muted }}>{today}</p>
        </div>

        {/* Propositions de course en attente */}
        {offers.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: C.terra }} />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ backgroundColor: C.terra }} />
              </span>
              <h2 className="text-lg font-serif font-bold" style={{ color: C.dark }}>
                {t('w.driverDashboard.k23')}{offers.length > 1 ? 's' : ''} {t('w.driverDashboard.k24')}{offers.length > 1 ? 's' : ''} {t('w.driverDashboard.k25')}
              </h2>
            </div>
            <div className="space-y-3">
              {offers.map(offer => (
                <OfferCard key={offer.id} offer={offer}
                  responding={respondingOffer === offer.id}
                  disabled={!!respondingOffer}
                  onAccept={() => handleAccept(offer)}
                  onDecline={() => handleDecline(offer)} />
              ))}
            </div>
          </div>
        )}

        {/* Disponibilité */}
        <div className="rounded-xl p-5 shadow-sm flex items-center justify-between gap-4 flex-wrap"
          style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: driver.is_available ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.10)' }}>
              <Power size={20} style={{ color: driver.is_available ? '#16a34a' : '#dc2626' }} />
            </div>
            <div>
              <p className="text-xs font-medium mb-0.5" style={{ color: C.muted }}>{t('w.driverDashboard.k26')}</p>
              <p className="text-sm font-bold" style={{ color: driver.is_available ? '#16a34a' : '#dc2626' }}>
                {driver.is_available ? t('w.driverDashboard.k27') : t('w.driverDashboard.k28')}
              </p>
            </div>
          </div>
          <button onClick={toggleAvailability}
            className="relative w-14 h-7 rounded-full transition-all disabled:opacity-50 shrink-0"
            style={{ backgroundColor: driver.is_available ? '#22c55e' : 'rgba(80,70,64,0.25)' }}>
            <span className="absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all"
              style={{ left: driver.is_available ? 'calc(100% - 1.75rem)' : '0.125rem' }} />
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard icon={Truck}      value={history.length} label={t('w.driverDashboard.k29')} />
          <StatCard icon={Package}    value={orders.length}  label={t('w.driverDashboard.k17')} accent="#7c3aed" />
          <StatCard icon={TrendingUp} value={todayCount}     label={t('w.driverDashboard.k30')} accent="#16a34a" />
        </div>

        {/* GPS status */}
        <div className="rounded-xl p-5 shadow-sm flex items-center gap-3"
          style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
          <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: geoStatus === 'active' ? 'rgba(34,197,94,0.12)' : geoStatus === 'denied' ? 'rgba(239,68,68,0.10)' : 'rgba(80,70,64,0.08)' }}>
            {geoStatus === 'active' ? <Wifi size={20} style={{ color: '#16a34a' }} /> : <WifiOff size={20} style={{ color: geoStatus === 'denied' ? '#dc2626' : C.muted }} />}
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold" style={{ color: C.dark }}>
              {geoStatus === 'active' ? t('w.driverDashboard.k31') : geoStatus === 'denied' ? t('w.driverDashboard.k32') : t('w.driverDashboard.k33')}
            </p>
            <p className="text-xs mt-0.5" style={{ color: C.muted }}>
              {geoStatus === 'active'
                ? t('w.driverDashboard.k34')
                : geoStatus === 'denied'
                ? t('w.driverDashboard.k35')
                : t('w.driverDashboard.k36')}
            </p>
          </div>
        </div>

        {/* Aperçu commandes en cours */}
        {orders.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-serif font-bold" style={{ color: C.dark }}>{t('w.driverDashboard.k37')}</h2>
              <button onClick={() => setSection('encours')} className="text-sm font-medium hover:underline" style={{ color: C.terra }}>
                {t('w.driverDashboard.k38')}
              </button>
            </div>
            <div className="space-y-3">
              {orders.slice(0, 2).map((order, i) => (
                <ActiveOrderCard key={order.id} order={order} locked={i > 0}
                  onNavigateRestaurant={() => openMaps(order.restaurant?.latitude ?? null, order.restaurant?.longitude ?? null, order.restaurant?.address ?? order.restaurant?.location ?? order.restaurant?.name ?? null)}
                  onNavigateClient={() => openMaps(order.delivery_lat, order.delivery_lng, order.delivery_address)}
                  onDeliver={() => markDelivered(order.id)} />
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  function renderEnCours() {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-serif font-bold flex items-center gap-2" style={{ color: C.dark }}>
          <Package size={24} style={{ color: C.terra }} /> {t('w.driverDashboard.k37')}
        </h1>
        {orders.length === 0 ? (
          <EmptyState icon={Bike} text={t('w.driverDashboard.k39')} />
        ) : (
          <div className="space-y-3">
            {orders.map((order, i) => (
              <ActiveOrderCard key={order.id} order={order} locked={i > 0}
                onNavigateRestaurant={() => openMaps(order.restaurant?.latitude ?? null, order.restaurant?.longitude ?? null, order.restaurant?.address ?? order.restaurant?.location ?? order.restaurant?.name ?? null)}
                onNavigateClient={() => openMaps(order.delivery_lat, order.delivery_lng, order.delivery_address)}
                onDeliver={() => markDelivered(order.id)} />
            ))}
          </div>
        )}
      </div>
    )
  }

  function renderHistorique() {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-serif font-bold flex items-center gap-2" style={{ color: C.dark }}>
          <History size={24} style={{ color: C.terra }} /> {t('w.driverDashboard.k40')}
        </h1>
        {history.length === 0 ? (
          <EmptyState icon={History} text={t('w.driverDashboard.k41')} />
        ) : (
          <div className="space-y-2">
            {history.map(order => <HistoryCard key={order.id} order={order} />)}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ backgroundColor: C.cream }}>
      {user && driver?.type !== 'restaurant' && <PartnerRulesGate role="driver" userId={user.id} />}
      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <aside
          className={`fixed top-0 left-0 h-full w-64 z-30 flex-shrink-0 transform transition-all duration-300
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 lg:static lg:z-auto lg:w-64`}
          style={{ backgroundColor: C.dark }}>
          {sidebarContent}
        </aside>

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Mobile bar */}
          <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b flex-shrink-0"
            style={{ backgroundColor: C.creamLight, borderColor: 'rgba(80,70,64,0.10)' }}>
            <button onClick={() => setSidebarOpen(true)} style={{ color: C.dark }}><Menu size={22} /></button>
            <span className="font-serif font-bold" style={{ color: C.dark }}>DiaTable</span>
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ backgroundColor: C.terra, color: C.creamLight }}>
              {driver?.full_name.charAt(0).toUpperCase()}
            </div>
          </div>

          <main className="flex-1 overflow-y-auto p-5 lg:p-8">
            <div className="max-w-3xl mx-auto">
              {section === 'apercu'     && renderApercu()}
              {section === 'encours'    && renderEnCours()}
              {section === 'historique' && renderHistorique()}
              {section === 'dossier'    && user && <PartnerFilePanel role="driver" userId={user.id} />}
            </div>
          </main>
        </div>
      </div>

      {/* ── Edit profile modal ── */}
      {editing && driver && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditing(false)} />
          <div className="relative rounded-2xl w-full max-w-md p-6 shadow-2xl"
            style={{ backgroundColor: C.creamLight }}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-serif text-lg font-bold" style={{ color: C.dark }}>{t('w.driverDashboard.k42')}</h2>
              <button onClick={() => setEditing(false)} className="p-1.5 rounded-lg transition-all hover:bg-black/[0.05]" style={{ color: C.muted }}>
                <XIcon size={18} />
              </button>
            </div>
            <form onSubmit={saveProfile} className="space-y-4">
              {[
                { label: t('w.driverDashboard.k43'), field: 'full_name', type: 'text',  ph: 'Youssef Benali',   icon: null },
                { label: t('w.driverDashboard.k45'),   field: 'phone',     type: 'tel',   ph: '+212 6XX XXX XXX', icon: Phone },
                { label: t('w.driverDashboard.k47'),       field: 'email',     type: 'email', ph: 'votre@email.com',  icon: Mail },
              ].map(({ label, field, type, ph, icon: Icon }) => (
                <div key={field}>
                  <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: C.muted }}>{label}</label>
                  <div className="relative">
                    {Icon && <Icon size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: C.muted }} />}
                    <input type={type} value={editForm[field as keyof typeof editForm]}
                      onChange={e => setEditForm(p => ({ ...p, [field]: e.target.value }))}
                      placeholder={ph}
                      className={`w-full border rounded-xl py-3 text-sm focus:outline-none focus:ring-2 ${Icon ? 'pl-10 pr-4' : 'px-4'}`}
                      style={{ borderColor: 'rgba(80,70,64,0.15)', color: C.dark }} />
                  </div>
                </div>
              ))}
              <div>
                <label className="block text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: C.muted }}>{t('w.driverDashboard.k48')}</label>
                <div className="grid grid-cols-2 gap-2">
                  {VEHICLE_OPTIONS.map(v => (
                    <button key={v.value} type="button"
                      onClick={() => setEditForm(p => ({ ...p, vehicle_type: v.value }))}
                      className="py-2.5 px-3 rounded-xl text-sm font-medium border transition-all"
                      style={editForm.vehicle_type === v.value
                        ? { backgroundColor: C.terra, borderColor: C.terra, color: C.creamLight }
                        : { borderColor: 'rgba(80,70,64,0.15)', color: C.muted }}>
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              {editErr && (
                <div className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm"
                  style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', color: '#dc2626' }}>
                  <AlertCircle size={14} className="shrink-0" /> {editErr}
                </div>
              )}
              <button type="submit" disabled={saving}
                className="w-full text-white font-semibold py-3.5 rounded-xl transition-all disabled:opacity-60 text-sm mt-2"
                style={{ backgroundColor: C.terra }}
                onMouseEnter={e => { if (!saving) e.currentTarget.style.backgroundColor = C.terraLight }}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = C.terra}>
                {saving ? t('w.driverDashboard.k49') : t('w.driverDashboard.k50')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating edit button (bottom-right, visible on apercu) */}
      {driver && section === 'apercu' && (
        <button onClick={() => setEditing(true)}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 text-white font-semibold px-4 py-3 rounded-full shadow-lg transition-all"
          style={{ backgroundColor: C.terra }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = C.terraLight}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = C.terra}>
          <Pencil size={16} /> <span className="hidden sm:inline text-sm">{t('w.driverDashboard.k42')}</span>
        </button>
      )}

      {handover && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="handover-title">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h2 id="handover-title" className="text-lg font-bold" style={{ color: C.dark }}>{t('w.driverDashboard.k51')}</h2>
              <button type="button" onClick={() => setHandover(null)} aria-label={t('w.driverDashboard.k52')} className="text-gray-500 hover:text-gray-800"><XIcon size={18} /></button>
            </div>
            {handover.locked ? (
              <p className="mt-4 text-sm font-semibold text-red-700">{handover.msg}</p>
            ) : (
              <form onSubmit={e => { e.preventDefault(); void submitHandover() }}>
                <label htmlFor="handover-code" className="mt-3 block text-sm text-gray-600">{t('w.driverDashboard.k53')}</label>
                <input id="handover-code" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={4}
                  value={handover.code}
                  onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setHandover(h => h && { ...h, code: v, msg: '' }) }}
                  className="mt-3 w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-center text-3xl font-bold tracking-[0.5em] outline-none focus:border-gray-800" />
                {handover.msg && <p className="mt-2 text-sm font-semibold text-red-700">{handover.msg}</p>}
                <button type="submit" disabled={handover.code.length !== 4 || handover.busy}
                  className="mt-4 w-full rounded-xl py-3 font-bold text-white disabled:opacity-50" style={{ backgroundColor: C.terra }}>
                  {handover.busy ? '…' : t('w.driverDashboard.k54')}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Sub-components ─────────────────────────────────────────────────────────────

function OfferCard({ offer, responding, disabled, onAccept, onDecline }: {
  offer: DeliveryOffer
  responding: boolean
  disabled: boolean
  onAccept: () => void
  onDecline: () => void
}) {
  const { t } = useTranslation()
  const o = offer.order
  return (
    <div className="rounded-xl overflow-hidden shadow-sm"
      style={{ backgroundColor: C.creamLight, border: `1.5px solid ${C.terra}` }}>
      {/* Bandeau */}
      <div className="px-5 py-2.5 flex items-center gap-2"
        style={{ backgroundColor: 'rgba(197,97,26,0.10)' }}>
        <Hand size={14} style={{ color: C.terra }} />
        <span className="text-xs font-bold uppercase tracking-wide" style={{ color: C.terra }}>
          {t('w.driverDashboard.k55')}
        </span>
        {offer.distance_km != null && (
          <span className="ml-auto flex items-center gap-1 text-xs font-semibold" style={{ color: C.muted }}>
            <Route size={12} /> {offer.distance_km.toFixed(1)} {t('w.driverDashboard.k56')}
          </span>
        )}
      </div>

      {/* Contenu */}
      <div className="px-5 py-4">
        {o?.restaurant && (
          <p className="text-xs font-bold mb-1" style={{ color: C.terra }}>{o.restaurant.name}</p>
        )}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold" style={{ color: C.dark }}>{o?.customer_name || t('w.driverDashboard.k57')}</p>
            {o?.delivery_address && (
              <p className="text-xs mt-0.5 flex items-start gap-1" style={{ color: C.muted }}>
                <MapPin size={11} className="shrink-0 mt-0.5" style={{ color: C.terra }} /> {o.delivery_address}
              </p>
            )}
          </div>
          {o && (
            <span className="text-base font-bold shrink-0" style={{ color: C.terra }}>
              {Number(o.total).toFixed(2)} MAD
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button onClick={onDecline} disabled={disabled}
            className="flex items-center justify-center gap-1.5 text-sm font-semibold py-2.5 rounded-xl border transition-all disabled:opacity-50"
            style={{ borderColor: 'rgba(80,70,64,0.20)', color: C.muted, backgroundColor: 'transparent' }}
            onMouseEnter={e => { if (!disabled) e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.06)' }}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
            <XIcon size={15} /> {t('w.driverDashboard.k58')}
          </button>
          <button onClick={onAccept} disabled={disabled}
            className="flex items-center justify-center gap-1.5 text-white text-sm font-bold py-2.5 rounded-xl transition-all disabled:opacity-60"
            style={{ backgroundColor: C.terra }}
            onMouseEnter={e => { if (!disabled) e.currentTarget.style.backgroundColor = C.terraLight }}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = C.terra}>
            {responding ? '…' : <><CheckCircle size={15} /> {t('w.driverDashboard.k59')}</>}
          </button>
        </div>
      </div>
    </div>
  )
}

function EmptyState({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
    <div className="rounded-xl p-12 text-center shadow-sm"
      style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
      <Icon size={40} className="mx-auto mb-3" style={{ color: 'rgba(80,70,64,0.20)' }} />
      <p className="text-sm font-medium" style={{ color: C.muted }}>{text}</p>
    </div>
  )
}

function ActiveOrderCard({ order, locked = false, onNavigateRestaurant, onNavigateClient, onDeliver }: {
  order: AssignedOrder
  /** Not this run's turn yet: no customer contact, no hand-over (order received). */
  locked?: boolean
  onNavigateRestaurant: () => void
  onNavigateClient: () => void
  onDeliver: () => void
}) {
  const { t } = useTranslation()
  const cfg     = STATUS_CONFIG[order.status]
  const Icon    = cfg?.icon ?? Clock
  const isReady = order.status === 'ready'
  const time    = new Date(order.created_at).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="rounded-xl overflow-hidden shadow-sm"
      style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
      {/* Header */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3"
        style={{ borderBottom: '1px solid rgba(80,70,64,0.08)' }}>
        <div>
          {order.restaurant && (
            <p className="text-xs font-bold mb-0.5" style={{ color: C.terra }}>{order.restaurant.name}</p>
          )}
          <p className="text-sm font-bold" style={{ color: C.dark }}>#{order.id.slice(0, 8)}</p>
          <p className="text-xs mt-0.5" style={{ color: C.muted }}>{order.customer_name || t('w.driverDashboard.k57')} · {time}</p>
        </div>
        {cfg && (
          <span className="flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-full shrink-0"
            style={{ color: cfg.color, backgroundColor: cfg.bg }}>
            <Icon size={11} /> {cfg.label}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="px-5 py-4 space-y-3">
        {locked && (
          <p className="text-xs" style={{ color: C.muted }}>{t('w.driverDashboard.k60')}</p>
        )}
        {!locked && order.delivery_phone && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs" style={{ color: C.muted }}>
              <Phone size={13} /> {order.delivery_phone}
            </div>
            <a href={`tel:${order.delivery_phone}`}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl transition-all"
              style={{ backgroundColor: 'rgba(22,163,74,0.10)', color: '#16a34a', border: '1px solid rgba(22,163,74,0.25)' }}>
              <Phone size={11} /> {t('w.driverDashboard.k61')}
            </a>
          </div>
        )}

        {!locked && order.delivery_address && (
          <div className="flex items-start gap-2 text-xs" style={{ color: C.muted }}>
            <MapPin size={13} className="shrink-0 mt-0.5" style={{ color: C.terra }} />
            <span className="leading-relaxed">{order.delivery_address}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button onClick={onNavigateRestaurant}
            className="flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2.5 rounded-xl border transition-all"
            style={{ borderColor: 'rgba(80,70,64,0.15)', color: C.dark, backgroundColor: 'transparent' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(80,70,64,0.05)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
            <ChefHat size={13} style={{ color: C.terra }} /> {t('w.driverDashboard.k62')}
          </button>
          {!locked && <button onClick={onNavigateClient}
            className="flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2.5 rounded-xl border transition-all"
            style={isReady
              ? { backgroundColor: C.terra, borderColor: C.terra, color: C.creamLight }
              : { borderColor: 'rgba(80,70,64,0.15)', color: C.dark, backgroundColor: 'transparent' }}
            onMouseEnter={e => { if (isReady) e.currentTarget.style.backgroundColor = C.terraLight; else e.currentTarget.style.backgroundColor = 'rgba(80,70,64,0.05)' }}
            onMouseLeave={e => { if (isReady) e.currentTarget.style.backgroundColor = C.terra; else e.currentTarget.style.backgroundColor = 'transparent' }}>
            <Navigation2 size={13} /> {t('w.driverDashboard.k63')}
          </button>}
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 pb-4 flex items-center justify-between">
        <span className="text-base font-bold" style={{ color: C.terra }}>{Number(order.total).toFixed(2)} MAD</span>
        {isReady && !locked && (
          <button onClick={onDeliver}
            className="flex items-center gap-1.5 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all"
            style={{ backgroundColor: '#16a34a' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#15803d'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#16a34a'}>
            <CheckCircle size={13} /> {t('w.driverDashboard.k64')}
          </button>
        )}
      </div>
    </div>
  )
}

function HistoryCard({ order }: { order: AssignedOrder }) {
  const { t } = useTranslation()
  const date = new Date(order.created_at).toLocaleDateString(dateLocale(), {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
  return (
    <div className="rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm"
      style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
      <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
        style={{ backgroundColor: 'rgba(22,163,74,0.10)' }}>
        <CheckCircle size={16} style={{ color: '#16a34a' }} />
      </div>
      <div className="flex-1 min-w-0">
        {order.restaurant && (
          <p className="text-xs truncate" style={{ color: C.muted }}>{order.restaurant.name}</p>
        )}
        <p className="text-sm font-semibold truncate" style={{ color: C.dark }}>{order.customer_name || t('w.driverDashboard.k57')}</p>
        <p className="text-xs mt-0.5" style={{ color: 'rgba(80,70,64,0.6)' }}>{date}</p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-bold" style={{ color: C.terra }}>{Number(order.total).toFixed(2)}</p>
        <p className="text-[0.6rem]" style={{ color: C.muted }}>MAD</p>
      </div>
    </div>
  )
}

// ─── Complétion du profil (documents de validation) ───────────────────────────

type DocKey = 'license' | 'front' | 'back' | 'left' | 'right'

function PhotoPicker({ label, preview, onChange, compact }: {
  label: string; preview?: string | null; onChange: (f: File | null) => void; compact?: boolean
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const inputId = 'driver-doc-' + label.replace(/\s+/g, '-').toLowerCase()
  return (
    <div>
      {!compact && (
        <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'rgba(248,248,248,0.60)' }}>
          {label}
        </label>
      )}
      <label htmlFor={inputId}
        className="relative flex flex-col items-center justify-center rounded-xl border border-dashed cursor-pointer overflow-hidden transition-all hover:border-[#c5611a]/50"
        style={{ borderColor: 'rgba(248,248,248,0.20)', height: compact ? 90 : 120, backgroundColor: 'rgba(248,248,248,0.04)' }}>
        {preview ? (
          <img src={preview} alt={label} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <>
            {compact
              ? <Camera size={18} style={{ color: 'rgba(248,248,248,0.30)' }} />
              : <FileText size={22} style={{ color: 'rgba(248,248,248,0.30)' }} />}
            {compact && <span className="text-[0.65rem] mt-1" style={{ color: 'rgba(248,248,248,0.40)' }}>{label}</span>}
          </>
        )}
        <input id={inputId} type="file" accept="image/*" className="hidden"
          onChange={e => { const f = e.target.files?.[0] || null; e.target.value = ''; if (f && !isAllowedPhoto(f)) { toast.error(t('common.image_invalid')); return } onChange(f) }} />
      </label>
    </div>
  )
}

function DriverDocsForm({ driver, onSubmitted, onSignOut }: {
  driver: DriverProfile
  onSubmitted: (updated: DriverProfile) => void
  onSignOut: () => void
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState({
    vehicle_brand:  driver.vehicle_brand || '',
    vehicle_plate:  driver.vehicle_plate || '',
    license_number: driver.license_number || '',
  })
  const [files, setFiles] = useState<Record<DocKey, File | null>>({
    license: null, front: null, back: null, left: null, right: null,
  })
  const [previews, setPreviews] = useState<Partial<Record<DocKey, string>>>({})
  const [storedLicense, storedFront, storedBack, storedLeft, storedRight] = useDriverDocumentUrls([
    driver.license_photo_url, driver.photo_front, driver.photo_back, driver.photo_left, driver.photo_right,
  ])
  const stored: Record<DocKey, string | null> = { license: storedLicense, front: storedFront, back: storedBack, left: storedLeft, right: storedRight }
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

  function pick(key: DocKey, file: File | null) {
    setFiles(prev => ({ ...prev, [key]: file }))
    if (file) setPreviews(prev => ({ ...prev, [key]: URL.createObjectURL(file) }))
  }

  async function uploadDoc(key: DocKey, file: File): Promise<string> {
    const path = `${driver.id}/${key}_${Date.now()}.${photoExt(file)}`
    const { error: upErr } = await supabase.storage.from('driver-documents').upload(path, file, { contentType: file.type, upsert: true })
    if (upErr) throw upErr
    // Private bucket: the row stores the path, shown through signed URLs.
    return path
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!form.vehicle_brand.trim())  return setError(t('w.driverDashboard.k65'))
    if (!form.vehicle_plate.trim())  return setError(t('w.driverDashboard.k66'))
    if (!form.license_number.trim()) return setError(t('w.driverDashboard.k67'))
    if (!driver.license_photo_url && !files.license) return setError(t('w.driverDashboard.k68'))
    if ((!driver.photo_front && !files.front) || (!driver.photo_back && !files.back) ||
        (!driver.photo_left && !files.left)   || (!driver.photo_right && !files.right)) {
      return setError(t('w.driverDashboard.k69'))
    }

    setSaving(true)
    try {
      const updates: Record<string, string> = {}
      if (files.license) updates.license_photo_url = await uploadDoc('license', files.license)
      if (files.front)   updates.photo_front        = await uploadDoc('front', files.front)
      if (files.back)    updates.photo_back         = await uploadDoc('back', files.back)
      if (files.left)    updates.photo_left         = await uploadDoc('left', files.left)
      if (files.right)   updates.photo_right        = await uploadDoc('right', files.right)

      const payload = {
        vehicle_brand:  form.vehicle_brand.trim(),
        vehicle_plate:  form.vehicle_plate.trim(),
        license_number: form.license_number.trim(),
        ...updates,
      }
      const { error: dbErr } = await (supabase.from('delivery_drivers') as any).update(payload).eq('id', driver.id)
      if (dbErr) throw dbErr
      onSubmitted({ ...driver, ...payload })
    } catch (err) {
      setError((err as Error).message || t('w.driverDashboard.k70'))
    } finally {
      setSaving(false)
    }
  }

  const photoSlots: { key: 'front' | 'back' | 'left' | 'right'; label: string }[] = [
    { key: 'front', label: t('w.driverDashboard.k71') },
    { key: 'back',  label: t('w.driverDashboard.k72') },
    { key: 'left',  label: t('w.driverDashboard.k73') },
    { key: 'right', label: t('w.driverDashboard.k74') },
  ]

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: C.dark }}>
      <div className="w-full max-w-lg rounded-2xl p-8"
        style={{ backgroundColor: 'rgba(248,248,248,0.04)', border: '1px solid rgba(248,248,248,0.10)' }}>
        <div className="flex justify-center mb-5">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ backgroundColor: 'rgba(197,97,26,0.15)' }}>
            <Bike size={28} style={{ color: C.terra }} />
          </div>
        </div>
        <h1 className="font-serif text-2xl font-bold text-center mb-1" style={{ color: C.creamLight }}>
          {t('w.driverDashboard.k75')}
        </h1>
        <p className="text-sm text-center mb-8" style={{ color: 'rgba(248,248,248,0.45)' }}>
          {t('w.driverDashboard.k76')}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'rgba(248,248,248,0.60)' }}>
                {t('w.driverDashboard.k77')}
              </label>
              <input value={form.vehicle_brand} onChange={e => setForm(p => ({ ...p, vehicle_brand: e.target.value }))}
                placeholder={t('w.driverDashboard.k78')} className={inputClsDark} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'rgba(248,248,248,0.60)' }}>
                {t('w.driverDashboard.k79')}
              </label>
              <input value={form.vehicle_plate} onChange={e => setForm(p => ({ ...p, vehicle_plate: e.target.value }))}
                placeholder={t('w.driverDashboard.k80')} className={inputClsDark} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'rgba(248,248,248,0.60)' }}>
              {t('w.driverDashboard.k81')}
            </label>
            <input value={form.license_number} onChange={e => setForm(p => ({ ...p, license_number: e.target.value }))}
              placeholder={t('w.driverDashboard.k82')} className={inputClsDark} />
          </div>

          <PhotoPicker
            label={t('w.driverDashboard.k83')}
            preview={previews.license || stored.license}
            onChange={f => pick('license', f)}
          />

          <div>
            <label className="block text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: 'rgba(248,248,248,0.60)' }}>
              {t('w.driverDashboard.k84')}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {photoSlots.map(s => (
                <PhotoPicker key={s.key} label={s.label} compact
                  preview={previews[s.key] || stored[s.key]}
                  onChange={f => pick(s.key, f)} />
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm"
              style={{ backgroundColor: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.30)', color: '#f87171' }}>
              <AlertCircle size={14} className="shrink-0" /> {error}
            </div>
          )}

          <button type="submit" disabled={saving}
            className="w-full font-semibold py-3.5 rounded-xl transition-all text-sm disabled:opacity-60 mt-2"
            style={{ backgroundColor: C.terra, color: C.creamLight }}>
            {saving ? t('w.driverDashboard.k85') : t('w.driverDashboard.k86')}
          </button>
        </form>

        <button onClick={onSignOut} className="w-full text-center text-sm mt-6 transition-colors"
          style={{ color: 'rgba(248,248,248,0.40)' }}>
          {t('w.driverDashboard.k21')}
        </button>
      </div>
    </div>
  )
}

function DriverPendingApproval({ firstName, onSignOut, children }: { firstName: string; onSignOut: () => void; children?: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-4" style={{ backgroundColor: C.cream }}>
      <div className="w-full max-w-md rounded-2xl p-8 text-center shadow-sm"
        style={{ backgroundColor: C.creamLight, border: '1px solid rgba(80,70,64,0.10)' }}>
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
          style={{ backgroundColor: 'rgba(197,97,26,0.12)' }}>
          <Clock size={30} style={{ color: C.terra }} />
        </div>
        <h1 className="font-serif text-xl font-bold mb-2" style={{ color: C.dark }}>
          {t('w.driverDashboard.k87')}
        </h1>
        <p className="text-sm mb-6 leading-relaxed" style={{ color: C.muted }}>
          {t('w.driverDashboard.k88')}{firstName ? ` ${firstName}` : ''} {t('w.driverDashboard.k89')}
        </p>
        <button onClick={onSignOut} className="text-sm font-semibold" style={{ color: C.terra }}>
          {t('w.driverDashboard.k21')}
        </button>
      </div>
      {children && <div className="w-full max-w-2xl">{children}</div>}
    </div>
  )
}
