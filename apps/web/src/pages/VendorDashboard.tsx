import { dateLocale } from '../lib/locale'
import i18n from 'i18next'
import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation, Trans } from 'react-i18next'
import { plainCuisineLabel } from '../lib/cuisineLabel'
import Logo from '../assets/LogoBlanc.png'
import LogoDark from '../assets/Logo.png'
import {
  LayoutDashboard, Store, Utensils, Star, BarChart2, Bell,
  Eye, LogOut, TrendingUp, TrendingDown, Minus, Phone,
  Instagram, Menu, ChevronRight, ChevronLeft, Edit2, Trash2, Plus,
  CheckCircle, AlertCircle, MessageSquare, Lock, ImageIcon, X as XIcon,
  Heart, Package, MessageCircle, Crown, Sparkles, Zap, MapPin, Power, Clock, Bike,
  Wallet, Banknote, ArrowDownLeft, ArrowUpRight, RefreshCw, ShieldCheck, Gift
} from 'lucide-react'
import PartnerFilePanel, { PartnerRulesGate } from '../components/partner/PartnerFilePanel'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { isAllowedPhoto, photoExt } from '../lib/photoFile'

/** Public photos are cached one year; their URL changes when the photo does. */
const PHOTO_CACHE_SECONDS = '31536000'
import { useConfirm } from '../context/ConfirmContext'
import { supabase, callEdgeFunction } from '../lib/supabase'
import VendorOrders from '../components/vendor/VendorOrders'
import VendorDrivers from '../components/vendor/VendorDrivers'
import MessagingPanel from '../components/MessagingPanel'
import AddressAutocomplete from '../components/AddressAutocomplete'
import { ALLERGENS, DIETARY_TAGS, fetchOptionGroups, getEffectivelyOpen, getClosedReason, parseSchedule, prepWindow, promoPercent, saveOptionGroups, sortOptionGroups } from '@diatable/core'
import DishOptionsEditor, { toOptionGroups, type OptionGroupDraft } from '../components/vendor/DishOptionsEditor'
import { openPaymentWindow } from '../lib/paymentWindow'
import { useCachedSnapshot } from '../lib/useCachedSnapshot'
import PaginationControls from '../components/ui/PaginationControls'

const REVIEWS_PAGE_SIZE = 10
const DISHES_PAGE_SIZE = 8
const WALLET_PAGE_SIZE = 8

// ─── Palette DiaTable ─────────────────────────────────────────────────────────
// Same palette as the public site (paper, ink, terracotta).
const C = {
  terra:      '#a8481c',
  terraLight: '#b9562a',
  terraDark:  '#8f3d17',
  bronze:     '#bd9f87',
  cream:      '#f7f2ea',
  creamLight: '#fffdf9',
  dark:       '#1f1a17',
  dark2:      '#4a3f38',
  muted:      '#6b5d54',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const WEEK_DAYS = [i18n.t('w.vendorDashboard.k1'), i18n.t('w.vendorDashboard.k2'), i18n.t('w.vendorDashboard.k3'), i18n.t('w.vendorDashboard.k4'), i18n.t('w.vendorDashboard.k5'), i18n.t('w.vendorDashboard.k6'), i18n.t('w.vendorDashboard.k7')]

const JOURS_OPTIONS = [
  'Lundi – Vendredi',
  'Lundi – Samedi',
  'Lundi – Dimanche',
  'Mardi – Dimanche',
  'Mercredi – Dimanche',
  'Weekends uniquement',
  'Sur commande uniquement',
]
const HEURE_OPTIONS = [
  '07h00','08h00','09h00','10h00','11h00','11h30',
  '12h00','12h30','13h00','14h00','15h00','16h00',
  '17h00','18h00','18h30','19h00','19h30','20h00',
  '20h30','21h00','21h30','22h00','22h30','23h00','23h30',
]

function parseHoursForm(str: string | null | undefined) {
  if (!str) return { jours: 'Lundi – Samedi', open: '11h00', close: '22h00' }
  if (str === 'Sur commande uniquement') return { jours: 'Sur commande uniquement', open: '11h00', close: '22h00' }
  const sep = str.includes('·') ? '·' : ':'
  const [jourPart, timePart] = str.split(sep).map(s => s.trim())
  if (timePart) {
    const [o, c] = timePart.replace(/\s/g, '').split('–')
    return {
      jours: JOURS_OPTIONS.includes(jourPart) ? jourPart : 'Lundi – Samedi',
      open:  HEURE_OPTIONS.includes(o) ? o : '11h00',
      close: HEURE_OPTIONS.includes(c) ? c : '22h00',
    }
  }
  return { jours: 'Lundi – Samedi', open: '11h00', close: '22h00' }
}

function timeAgo(iso: string | null | undefined, t?: (key: string, opts?: Record<string, unknown>) => string): string {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return t ? t('vd.time_now') : i18n.t('w.vendorDashboard.k15')
  if (m < 60) return t ? t('vd.time_min', { m }) : `Il y a ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return t ? t('vd.time_h', { h }) : `Il y a ${h}h`
  const d = Math.floor(h / 24)
  if (d === 1) return t ? t('vd.time_yesterday') : i18n.t('w.vendorDashboard.k16')
  if (d < 7) return t ? t('vd.time_days', { d }) : `Il y a ${d} jours`
  return new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })
}

function svgPolyline(data: number[], w = 560, h = 120, pad = 20): string {
  const maxV = Math.max(...data, 1)
  const step = (w - pad * 2) / Math.max(data.length - 1, 1)
  return data.map((v, i) => {
    const x = pad + i * step
    const y = pad + (1 - v / maxV) * (h - pad * 2)
    return `${x},${y}`
  }).join(' ')
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Stars({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} size={size} style={i <= count ? { color: '#a8481c', fill: '#a8481c' } : { color: '#d9cfc2' }} />
      ))}
    </span>
  )
}

function StatCard({ icon: Icon, value, label, trend, up }: { icon: React.ElementType; value: React.ReactNode; label: string; trend?: string; up?: boolean | null }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-[22px] p-5 flex flex-col gap-4"
      style={{ backgroundColor: C.creamLight, border: '1px solid #e8dfd2' }}>
      <div className="flex items-center justify-between">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `rgba(168,72,28,0.10)` }}>
          <Icon size={20} style={{ color: C.terra }} />
        </div>
        {up === true && (
          <span className="text-xs font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded-full flex items-center gap-1">
            <TrendingUp size={12} />{trend}
          </span>
        )}
        {up === false && (
          <span className="text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1">
            <TrendingDown size={12} />{trend}
          </span>
        )}
        {up === null && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
            style={{ backgroundColor: 'rgba(80,70,64,0.08)', color: C.muted }}>
            <Minus size={12} />{t('w.vendorDashboard.k17')}
          </span>
        )}
      </div>
      <div>
        <p className="font-serif font-black text-[2rem] leading-none" style={{ color: C.dark }}>{value}</p>
        <p className="text-sm mt-0.5" style={{ color: C.muted }}>{label}</p>
      </div>
    </div>
  )
}

function NavItem({ icon: Icon, label, active, badge, onClick, collapsed }: { icon: React.ElementType; label: string; active: boolean; badge?: number; onClick: () => void; collapsed: boolean }) {
  return (
    <button
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all
        ${collapsed ? 'justify-center px-0' : ''}`}
      style={active ? {
        backgroundColor: C.terra,
        color: C.creamLight,
        fontWeight: 600,
      } : { color: 'rgba(248,248,248,0.65)' }}
      onMouseEnter={e => { if (!active) { e.currentTarget.style.backgroundColor = 'rgba(248,248,248,0.08)'; e.currentTarget.style.color = C.creamLight } }}
      onMouseLeave={e => { if (!active) { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(248,248,248,0.65)' } }}
    >
      <Icon size={18} className="shrink-0" />
      {!collapsed && <span className="flex-1 text-left truncate">{label}</span>}
      {!collapsed && badge && (
        <span className="bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0">
          {badge}
        </span>
      )}
    </button>
  )
}

// ─── Input style helpers ──────────────────────────────────────────────────────
const inputCls = "w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#1f1a17]"
const inputStyle = { color: C.dark }

// ─── Main component ───────────────────────────────────────────────────────────

export default function VendorDashboard() {
  const toast = useToast()
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const confirm = useConfirm()

  const vendorName = profile?.full_name || user?.user_metadata?.full_name || t('vd.rest_name')
  const today = new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const [activeSection, setActiveSection] = useState('apercu')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [menuCategory, setMenuCategory] = useState("Plats Principaux")
  const [dishPage, setDishPage] = useState(0)
  const [withdrawalPage, setWithdrawalPage] = useState(0)
  const [txPage, setTxPage] = useState(0)
  // A new category starts on its first page.
  useEffect(() => { setDishPage(0) }, [menuCategory])
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingDish, setEditingDish] = useState<any | null>(null)
  const [newDish, setNewDish] = useState({ nom: '', prix: '', description: '', categorie: 'Plats Principaux', populaire: false, prepMin: '', prepMax: '', promoPrice: '' })
  // Diet tags and allergens of the dish being edited (menu_items.dietary_tags / allergens).
  const [dishTags, setDishTags] = useState<string[]>([])
  const [dishAllergens, setDishAllergens] = useState<string[]>([])
  // For the curious, weekly rendezvous and limited portions (migration 20261215).
  const [dishStory, setDishStory] = useState({ explanation: '', eatenWith: '', weeklyDay: '', portions: '' })
  const [dishError, setDishError] = useState('')
  const [optionDrafts, setOptionDrafts] = useState<OptionGroupDraft[]>([])
  const [vendorNotifs, setVendorNotifs] = useState<any[]>([])
  const [notifsLoading, setNotifsLoading] = useState(true)
  const [notifsLoadingMore, setNotifsLoadingMore] = useState(false)
  const [notifsHasMore, setNotifsHasMore] = useState(true)
  const [restaurantForm, setRestaurantForm] = useState({ nom: '', cuisine: '', ville: '', adresse: '', telephone: '', whatsapp: '', instagram: '', description: '', horaires: '' })
  const [restaurantCoords, setRestaurantCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [bankForm, setBankForm] = useState({ rib: '', bank_name: '', account_name: '' })
  const [savingBank, setSavingBank] = useState(false)
  const [bankMsg, setBankMsg] = useState('')
  const [subscription, setSubscription] = useState<any | null>(null)
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null)
  const [preparingSubPayment, setPreparingSubPayment] = useState(false)
  const [subPaymentUrl, setSubPaymentUrl] = useState<string | null>(null)
  const [paymentMsg, setPaymentMsg] = useState('')
  const subPaymentPopupRef = useRef<Window | null>(null)
  // Plan prices, commissions and limits (platform_settings, migration 20261238).
  const [planSettings, setPlanSettings] = useState<any | null>(null)
  const [billingPeriod, setBillingPeriod] = useState<'month' | 'year'>('month')

  const [restaurant, setRestaurant] = useState<any | null>(null)
  const [menuItems, setMenuItems] = useState<any[]>([])
  // reviewStats holds every review's rating/date (two light columns) for
  // accurate averages/distribution; `reviews` is just the current page of
  // full review details (profile + text) shown in the list.
  const [reviewStats, setReviewStats] = useState<{ rating: number; created_at: string; text: string | null }[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [reviewsTotal, setReviewsTotal] = useState(0)
  const [reviewsPage, setReviewsPage] = useState(0)
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [savingRest, setSavingRest] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [editingRestInfo, setEditingRestInfo] = useState(false)
  const [hoursForm, setHoursForm] = useState({ jours: 'Lundi – Samedi', open: '11h00', close: '22h00' })
  const [creatingRest, setCreatingRest] = useState(false)
  const [createForm, setCreateForm] = useState({ nom: '', cuisine: '', cuisine_label: '', flag: '', ville: '', description: '' })
  const [dishImageFile, setDishImageFile] = useState<File | null>(null)
  const [dishImagePreview, setDishImagePreview] = useState<string | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [restImageFile, setRestImageFile] = useState<File | null>(null)
  const [restImagePreview, setRestImagePreview] = useState<string | null>(null)
  const [uploadingRestImage, setUploadingRestImage] = useState(false)
  const [viewsThisMonth, setViewsThisMonth] = useState(0)
  const [viewsLastMonth, setViewsLastMonth] = useState(0)
  const [viewsAllTime, setViewsAllTime] = useState(0)
  // Views of each of the last 6 months, oldest first.
  const [viewsMonthlyRaw, setViewsMonthlyRaw] = useState<number[]>([])
  const [ordersCount, setOrdersCount] = useState(0)
  const [likesCount, setLikesCount] = useState(0)

  // ── Wallet (solde + retraits) ──
  const [wallet, setWallet] = useState<any | null>(null)
  const [walletTx, setWalletTx] = useState<any[]>([])
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [walletLoading, setWalletLoading] = useState(true)
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [withdrawMsg, setWithdrawMsg] = useState('')
  const [requestingWithdraw, setRequestingWithdraw] = useState(false)

  const avgRating = useMemo(() =>
    reviewStats.length > 0 ? (reviewStats.reduce((s, r) => s + r.rating, 0) / reviewStats.length).toFixed(1) : null
  , [reviewStats])

  const starDist = useMemo(() =>
    [5, 4, 3, 2, 1].map(n => ({
      stars: n,
      count: reviewStats.filter(r => r.rating === n).length,
      pct: reviewStats.length > 0 ? Math.round(reviewStats.filter(r => r.rating === n).length / reviewStats.length * 100) : 0,
    }))
  , [reviewStats])

  const reviewsByDay = useMemo(() => {
    const counts = Array(7).fill(0)
    const cutoff = Date.now() - 30 * 86400000
    reviewStats.filter(r => new Date(r.created_at).getTime() > cutoff)
      .forEach(r => { counts[(new Date(r.created_at).getDay() + 6) % 7]++ })
    return counts
  }, [reviewStats])

  const unreadCount = vendorNotifs.filter(n => !n.is_read).length

  // Whole dashboard load as one snapshot: shown at once when coming back to
  // the dashboard, refreshed silently (lib/useCachedSnapshot).
  const { loading: dbLoading } = useCachedSnapshot(
    ['vendor-dashboard', user?.id],
    async () => {
      // 1re requête : restaurant (son id est requis pour les suivantes)
      const { data: rest } = await (supabase.from('restaurants') as any).select('*').eq('owner_id', user!.id).maybeSingle()
      // A home cook's exact address and position are private (migration
      // 20261232): the public row has them masked, the cook reads them here.
      if (rest?.type === 'homecook') {
        const { data: exact } = await (supabase.from('restaurant_private_locations') as any)
          .select('address, latitude, longitude').eq('restaurant_id', rest.id).maybeSingle()
        if (exact) {
          rest.address = exact.address ?? rest.address
          if (exact.latitude != null && exact.longitude != null) { rest.latitude = exact.latitude; rest.longitude = exact.longitude }
        }
      }

      if (rest) {
        const now          = new Date()
        const monthStart    = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
        const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString()

        // Toutes les requêtes en parallèle
        const [
          { data: menu },
          { data: revs },
          { count: vCount },
          { count: vLastMonth },
          { count: vAllTime },
          { data: vMonthlyRaw },
          { count: lCount },
          { count: oCount },
          { data: prof },
          { data: sub },
        ] = await Promise.all([
          (supabase.from('menu_items') as any).select('*').eq('restaurant_id', rest.id).order('category'),
          (supabase.from('reviews') as any).select('rating, created_at, text').eq('restaurant_id', rest.id).order('created_at', { ascending: false }),
          (supabase.from('restaurant_views') as any).select('*', { count: 'exact', head: true }).eq('restaurant_id', rest.id).gte('created_at', monthStart),
          (supabase.from('restaurant_views') as any).select('*', { count: 'exact', head: true }).eq('restaurant_id', rest.id).gte('created_at', lastMonthStart).lt('created_at', monthStart),
          (supabase.from('restaurant_views') as any).select('*', { count: 'exact', head: true }).eq('restaurant_id', rest.id),
          // Views per month for the chart: 6 counts (index restaurant_id, created_at) instead of every visit row.
          Promise.all(Array.from({ length: 6 }, (_, i) => (supabase.from('restaurant_views') as any)
            .select('*', { count: 'exact', head: true }).eq('restaurant_id', rest.id)
            .gte('created_at', new Date(now.getFullYear(), now.getMonth() - 5 + i, 1).toISOString())
            .lt('created_at', new Date(now.getFullYear(), now.getMonth() - 4 + i, 1).toISOString())))
            .then((rs: { count: number | null }[]) => ({ data: rs.map(r => r.count ?? 0) })),
          (supabase.from('restaurant_likes') as any).select('*', { count: 'exact', head: true }).eq('restaurant_id', rest.id),
          (supabase.from('orders') as any).select('*', { count: 'exact', head: true }).eq('restaurant_id', rest.id),
          (supabase.from('profiles') as any).select('rib, bank_name, account_name').eq('id', user!.id).maybeSingle(),
          (supabase.from('subscriptions') as any).select('*').eq('vendor_id', user!.id).maybeSingle(),
        ])

        return { rest, menu, revs, vCount, vLastMonth, vAllTime, vMonthlyRaw, lCount, oCount, prof, sub }
      }
      // Pas de restaurant — profile et subscription en parallèle quand même
      const [{ data: prof }, { data: sub }] = await Promise.all([
        (supabase.from('profiles') as any).select('rib, bank_name, account_name').eq('id', user!.id).maybeSingle(),
        (supabase.from('subscriptions') as any).select('*').eq('vendor_id', user!.id).maybeSingle(),
      ])
      return { rest: null, prof, sub } as any
    },
    (s, first) => {
      const rest = s.rest
      if (rest) {
        setRestaurant(rest)
        if (rest.image_url) setRestImagePreview(rest.image_url)
        setRestaurantCoords(rest.latitude && rest.longitude ? { lat: Number(rest.latitude), lng: Number(rest.longitude) } : null)
        // Later snapshots leave the forms alone: the vendor may be typing.
        if (first) {
          setRestaurantForm({ nom: rest.name || '', cuisine: plainCuisineLabel(rest.cuisine_label) || '', ville: rest.location || '', adresse: rest.address || '', telephone: rest.phone || '', whatsapp: rest.whatsapp || '', instagram: rest.instagram || '', description: rest.description || '', horaires: rest.hours || '' })
          setHoursForm(parseHoursForm(rest.hours))
        }
        // The vendor works with their own prices; customers see them with the
        // platform markup (menu_items.price, migration 20261220).
        const menu = s.menu
        setMenuItems(((menu || []) as any[]).map((m: any) => ({ ...m, price: m.vendor_price ?? m.price })))
        if (first && menu && menu.length > 0) { setMenuCategory(menu[0].category || 'Plats Principaux'); setNewDish(prev => ({ ...prev, categorie: menu[0].category || 'Plats Principaux' })) }
        setReviewStats((s.revs as any[]) || [])
        setViewsThisMonth(s.vCount || 0)
        setViewsLastMonth(s.vLastMonth || 0)
        setViewsAllTime(s.vAllTime || 0)
        setViewsMonthlyRaw(s.vMonthlyRaw || [])
        setOrdersCount(s.oCount || 0)
        setLikesCount(s.lCount || 0)
      }
      if (first && s.prof) setBankForm({ rib: s.prof.rib || '', bank_name: s.prof.bank_name || '', account_name: s.prof.account_name || '' })
      if (s.sub) setSubscription(s.sub)
    },
    !!user,
  )

  // Paginated review details (name/comment) shown in the "Avis" list —
  // separate from reviewStats above, which holds every review for accurate
  // averages/distribution.
  useEffect(() => {
    if (!restaurant?.id) return
    let cancelled = false
    async function loadReviewsPage() {
      setReviewsLoading(true)
      const from = reviewsPage * REVIEWS_PAGE_SIZE
      const to = from + REVIEWS_PAGE_SIZE - 1
      const { data } = await (supabase.from('reviews') as any)
        .select('*, profiles(full_name)')
        .eq('restaurant_id', restaurant.id)
        .order('created_at', { ascending: false })
        .range(from, to)
      if (cancelled) return
      setReviews((data as any[] || []).map((r: any) => ({
        ...r,
        initials: (r.profiles?.full_name || 'U').split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2),
        name: r.profiles?.full_name || t('w.vendorDashboard.k19'),
        stars: r.rating,
        date: new Date(r.created_at).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' }),
        comment: r.text || '',
      })))
      setReviewsLoading(false)
    }
    loadReviewsPage()
    return () => { cancelled = true }
  }, [restaurant?.id, reviewsPage])

  // Wallet : solde, mouvements (crédits) et historique des retraits.
  useEffect(() => {
    if (!restaurant?.id) { setWalletLoading(false); return }
    let cancelled = false
    async function loadWallet() {
      setWalletLoading(true)
      const [{ data: w }, { data: tx }, { data: wd }] = await Promise.all([
        (supabase.from('restaurant_wallets') as any).select('*').eq('restaurant_id', restaurant.id).maybeSingle(),
        (supabase.from('wallet_transactions') as any).select('*').eq('restaurant_id', restaurant.id).order('created_at', { ascending: false }).limit(50),
        (supabase.from('withdrawals') as any).select('*').eq('restaurant_id', restaurant.id).order('created_at', { ascending: false }).limit(50),
      ])
      if (cancelled) return
      setWallet(w || null)
      setWalletTx((tx as any[]) || [])
      setWithdrawals((wd as any[]) || [])
      setWalletLoading(false)
    }
    loadWallet()
    return () => { cancelled = true }
  }, [restaurant?.id])

  // Fetch notifications from Supabase
  const NOTIFS_PAGE_SIZE = 50

  useEffect(() => {
    if (!user) { setNotifsLoading(false); return }
    async function loadNotifs() {
      setNotifsLoading(true)
      const { data } = await (supabase.from('notifications') as any)
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .range(0, NOTIFS_PAGE_SIZE - 1)
      setVendorNotifs(data || [])
      setNotifsHasMore((data || []).length === NOTIFS_PAGE_SIZE)
      setNotifsLoading(false)
    }
    loadNotifs()

    // Realtime subscription for new notifications
    const channel = supabase
      .channel('vendor-notifs')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user!.id}` },
        (payload) => { setVendorNotifs(prev => [payload.new, ...prev]) }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [user])

  async function loadMoreNotifs() {
    if (!user) return
    setNotifsLoadingMore(true)
    const { data } = await (supabase.from('notifications') as any)
      .select('*')
      .eq('user_id', user!.id)
      .order('created_at', { ascending: false })
      .range(vendorNotifs.length, vendorNotifs.length + NOTIFS_PAGE_SIZE - 1)
    setVendorNotifs(prev => [...prev, ...(data || [])])
    setNotifsHasMore((data || []).length === NOTIFS_PAGE_SIZE)
    setNotifsLoadingMore(false)
  }

  const menuByCategory = menuItems.reduce((acc, item) => {
    const cat = item.category || 'Plats Principaux'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(item)
    return acc
  }, {})
  const menuCategories = Object.keys(menuByCategory)

  function handleSignOut() { signOut(); navigate('/') }

  async function markRead(id: any) {
    const { error } = await (supabase.from('notifications') as any).update({ is_read: true }).eq('id', id)
    if (error) { toast.error(t('common.action_failed')); return }
    setVendorNotifs(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
  }

  async function markAllNotifsRead() {
    if (!user) return
    const { error } = await (supabase.from('notifications') as any).update({ is_read: true }).eq('user_id', user.id).eq('is_read', false)
    if (error) { toast.error(t('common.action_failed')); return }
    setVendorNotifs(prev => prev.map(n => ({ ...n, is_read: true })))
  }

  async function deleteAllNotifs() {
    if (!user || vendorNotifs.length === 0) return
    if (!(await confirm(t('vd.confirm_delete_all_notifs')))) return
    const { error } = await (supabase.from('notifications') as any).delete().eq('user_id', user.id)
    if (error) { toast.error(t('common.action_failed')); return }
    setVendorNotifs([])
    setNotifsHasMore(false)
  }

  async function toggleActive() {
    if (!restaurant) return
    const next = !restaurant.is_active
    // Optimistic: switched at once, put back if the server refuses.
    setRestaurant((prev: any) => ({ ...prev, is_active: next }))
    const { error } = await (supabase.from('restaurants') as any).update({ is_active: next }).eq('id', restaurant.id)
    if (error) { setRestaurant((prev: any) => ({ ...prev, is_active: !next })); toast.error(t('common.action_failed')) }
  }

  async function toggleOpen() {
    if (!restaurant) return
    const next = !(restaurant.is_open !== false)
    // Optimistic: switched at once, put back if the server refuses.
    setRestaurant((prev: any) => ({ ...prev, is_open: next }))
    const { error } = await (supabase.from('restaurants') as any).update({ is_open: next }).eq('id', restaurant.id)
    if (!error) return
    setRestaurant((prev: any) => ({ ...prev, is_open: !next }))
    // Home Chef: the table opens only once the file is complete (migration 20261220).
    if (String(error.message).includes('partner_not_ready')) { window.alert(t('w.vendorDashboard.k20')); navigate_to('dossier') }
    else toast.error(t('common.action_failed'))
  }

  async function createRestaurant() {
    if (!createForm.nom.trim() || !createForm.cuisine.trim() || !createForm.ville.trim()) return
    setCreatingRest(true)
    const { data, error } = await (supabase.from('restaurants') as any).insert({ owner_id: user!.id, name: createForm.nom, cuisine: createForm.cuisine.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ''), cuisine_label: createForm.cuisine, flag: createForm.flag, emoji: createForm.flag, gradient: 'linear-gradient(135deg,#a8481c,#8f3d17)', location: createForm.ville, description: createForm.description, is_active: false }).select().single()
    setCreatingRest(false)
    if (error || !data) { toast.error(t('common.action_failed')); return }
    { setRestaurant(data); setRestaurantForm({ nom: data.name || '', cuisine: plainCuisineLabel(data.cuisine_label) || '', ville: data.location || '', adresse: data.address || '', telephone: data.phone || '', whatsapp: data.whatsapp || '', instagram: data.instagram || '', description: data.description || '', horaires: data.hours || '' }); setActiveSection('restaurant') }
  }

  async function uploadRestaurantImage() {
    if (!restImageFile || !restaurant) return
    setUploadingRestImage(true)
    const path = `${restaurant.id}/cover.${photoExt(restImageFile)}`
    // Cached one year (browsers, CDN): a new photo gets a new ?v= in its URL.
    const { error } = await supabase.storage.from('restaurant-images').upload(path, restImageFile, { contentType: restImageFile.type, upsert: true, cacheControl: PHOTO_CACHE_SECONDS })
    if (error) toast.error(t('common.action_failed'))
    else {
      const { data } = supabase.storage.from('restaurant-images').getPublicUrl(path)
      const url = data?.publicUrl ? `${data.publicUrl}?v=${Date.now()}` : null
      const saved = url ? await (supabase.from('restaurants') as any).update({ image_url: url }).eq('id', restaurant.id) : null
      if (saved?.error) toast.error(t('common.action_failed'))
      else if (url) { setRestaurant((prev: any) => ({ ...prev, image_url: url })); setRestImagePreview(url); setRestImageFile(null) }
    }
    setUploadingRestImage(false)
  }

  async function saveRestaurant() {
    if (!restaurant) return
    setSavingRest(true); setSaveMsg('')
    const hoursString = hoursForm.jours === 'Sur commande uniquement'
      ? 'Sur commande uniquement'
      : `${hoursForm.jours} · ${hoursForm.open}–${hoursForm.close}`
    const { error } = await (supabase.from('restaurants') as any).update({
      name: restaurantForm.nom, cuisine_label: restaurantForm.cuisine, location: restaurantForm.ville,
      address: restaurantForm.adresse, phone: restaurantForm.telephone, whatsapp: restaurantForm.whatsapp,
      instagram: restaurantForm.instagram, description: restaurantForm.description, hours: hoursString,
      latitude: restaurantCoords?.lat ?? null, longitude: restaurantCoords?.lng ?? null,
    }).eq('id', restaurant.id)
    setSavingRest(false)
    if (!error) setRestaurant((prev: any) => ({ ...prev, hours: hoursString }))
    setSaveMsg(error ? t('vd.save_error') : t('vd.save_success'))
    setTimeout(() => setSaveMsg(''), 3000)
  }

  async function saveBank() {
    if (!user) return
    setSavingBank(true); setBankMsg('')
    const { error } = await (supabase.from('profiles') as any).update({ rib: bankForm.rib, bank_name: bankForm.bank_name, account_name: bankForm.account_name }).eq('id', user.id)
    setSavingBank(false)
    setBankMsg(error ? t('vd.save_error') : t('vd.bank_save_success'))
    setTimeout(() => setBankMsg(''), 3000)
  }

  async function requestWithdrawal() {
    if (!user || !restaurant) return
    const amount = parseFloat(withdrawAmount)
    const available = Number(wallet?.available_balance || 0)
    if (!amount || amount <= 0) { setWithdrawMsg(t('vd.wallet.err_amount')); return }
    if (!bankForm.rib?.trim()) { setWithdrawMsg(t('vd.wallet.err_no_bank')); return }
    if (amount > available) { setWithdrawMsg(t('vd.wallet.err_exceeds')); return }
    setRequestingWithdraw(true); setWithdrawMsg('')
    const { data, error } = await (supabase.from('withdrawals') as any).insert({
      restaurant_id: restaurant.id, vendor_id: user.id, amount,
      rib: bankForm.rib, bank_name: bankForm.bank_name, account_name: bankForm.account_name,
    }).select().single()
    setRequestingWithdraw(false)
    if (error) { setWithdrawMsg(error.message || t('vd.wallet.err_generic')); return }
    setWithdrawals(prev => [data, ...prev])
    setWallet((prev: any) => prev ? {
      ...prev,
      available_balance: Number(prev.available_balance) - amount,
      pending_withdrawals: Number(prev.pending_withdrawals) + amount,
    } : prev)
    setWithdrawAmount('')
    setWithdrawMsg(t('vd.wallet.request_sent'))
    setTimeout(() => setWithdrawMsg(''), 4000)
  }

  function startUpgrade(plan: any) {
    if (plan === 'free') {
      if (!user) return
      ;(supabase.from('subscriptions') as any).update({ plan: 'free' }).eq('vendor_id', user.id).then(({ error }: { error: unknown }) => {
        if (error) toast.error(t('common.action_failed'))
        else setSubscription((prev: any) => prev ? { ...prev, plan: 'free' } : null)
      })
      return
    }
    setUpgradingPlan(plan)
    setPaymentMsg('')
    requestSubscriptionPayment(plan)
  }

  // Fetches a YouCan Pay payment link for the chosen plan. Payment is
  // confirmed automatically by the youcanpay-webhook function (no admin
  // review) — see the Realtime subscription below that picks up the
  // resulting subscriptions row update.
  async function requestSubscriptionPayment(plan: string) {
    setPreparingSubPayment(true)
    setSubPaymentUrl(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await callEdgeFunction('create-subscription-payment-token', { plan, period: billingPeriod }, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || t('vd.payment_err'))
      setSubPaymentUrl(data.payment_url)
    } catch (e) {
      setPaymentMsg((e as Error).message)
      setUpgradingPlan(null)
    } finally {
      setPreparingSubPayment(false)
    }
  }

  function openSubPaymentPopup() {
    if (!subPaymentUrl) return
    subPaymentPopupRef.current = openPaymentWindow(subPaymentUrl, 'youcanpay_subscription')
  }

  // Realtime: once youcanpay-webhook activates the new plan, reflect it and
  // close the popup + payment panel automatically.
  useEffect(() => {
    if (!user || !upgradingPlan) return
    const channel = supabase
      .channel(`subscription-payment-${user.id}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'subscriptions', filter: `vendor_id=eq.${user.id}`,
      }, (payload: any) => {
        if (payload.new.plan === upgradingPlan) {
          setSubscription(payload.new)
          setUpgradingPlan(null)
          setSubPaymentUrl(null)
          if (subPaymentPopupRef.current && !subPaymentPopupRef.current.closed) {
            subPaymentPopupRef.current.close()
          }
        }
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, upgradingPlan])

  useEffect(() => {
    ;(supabase.from('platform_settings') as any)
      .select('plan_commission_free_pct, plan_commission_pro_pct, plan_commission_premium_pct, plan_price_pro, plan_price_premium, plan_price_pro_year, plan_price_premium_year, plan_trial_days, plan_free_max_dishes, plan_pro_max_own_drivers')
      .eq('id', 1).maybeSingle()
      .then(({ data }: { data: any }) => { if (data) setPlanSettings(data) })
  }, [])

  const planInForce = planInForceOf(subscription)
  const freeMaxDishes = Number(planSettings?.plan_free_max_dishes ?? 10)


  function handleDishImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!isAllowedPhoto(file)) { toast.error(t('common.image_invalid')); return }
    setDishImageFile(file); setDishImagePreview(URL.createObjectURL(file))
  }

  function clearDishImage() { setDishImageFile(null); setDishImagePreview(null) }

  async function uploadDishImage(dishId: any) {
    if (!dishImageFile) return null
    setUploadingImage(true)
    const path = `${restaurant.id}/${dishId}.${photoExt(dishImageFile)}`
    const { error } = await supabase.storage.from('menuimages').upload(path, dishImageFile, { contentType: dishImageFile.type, upsert: true, cacheControl: PHOTO_CACHE_SECONDS })
    setUploadingImage(false)
    if (error) { setSaveMsg(`Erreur upload : ${error.message}`); setTimeout(() => setSaveMsg(''), 4000); return null }
    const { data } = supabase.storage.from('menuimages').getPublicUrl(path)
    // Same path on every change: the version makes browsers and the CDN load the new photo.
    return data?.publicUrl ? `${data.publicUrl}?v=${Date.now()}` : null
  }

  async function saveDish() {
    if (!newDish.nom.trim() || !restaurant) return
    const cat = newDish.categorie || menuCategory
    if (!editingDish && planInForce === 'free' && menuItems.length >= freeMaxDishes) return
    const prepMin = Number(newDish.prepMin)
    const prepMax = Number(newDish.prepMax)
    if (!newDish.prepMin.trim() || !newDish.prepMax.trim()) { setDishError(t('vd.prep_required')); return }
    if (!Number.isInteger(prepMin) || !Number.isInteger(prepMax) || prepMin < 1 || prepMax > 300 || prepMax < prepMin) { setDishError(t('vd.prep_invalid')); return }
    const price = parseFloat(newDish.prix) || 0
    const promoPrice = newDish.promoPrice.trim() ? Number(newDish.promoPrice) : null
    if (promoPrice != null && !(promoPrice >= 0 && promoPrice < price)) { setDishError(t('vd.promo_price_invalid')); return }
    const parsedOptions = toOptionGroups(optionDrafts)
    if ('error' in parsedOptions) { setDishError(t(parsedOptions.error)); return }
    setDishError('')
    const portions = dishStory.portions.trim() ? Number(dishStory.portions) : null
    if (portions != null && !(Number.isInteger(portions) && portions >= 1 && portions <= 500)) { setDishError(t('vd.portions_invalid')); return }
    const prep = {
      prep_time_min: prepMin, prep_time_max: prepMax, promo_price: promoPrice, dietary_tags: dishTags, allergens: dishAllergens,
      explanation: dishStory.explanation.trim().slice(0, 300) || null,
      eaten_with: dishStory.eatenWith.trim().slice(0, 120) || null,
      weekly_day: dishStory.weeklyDay === '' ? null : Number(dishStory.weeklyDay),
      daily_portions: portions,
    }
    const saveOptions = async (dishId: string) => {
      try { await saveOptionGroups(supabase, dishId, parsedOptions.groups) } catch { setSaveMsg(t('vd.options_save_error')); setTimeout(() => setSaveMsg(''), 4000) }
    }
    if (editingDish) {
      let imageUrl = null
      if (dishImageFile) imageUrl = await uploadDishImage(editingDish)
      const vendorPrice = parseFloat(newDish.prix) || 0
      const editedRow = menuItems.find(d => d.id === editingDish) as Record<string, unknown> | undefined
      const { error: updateError } = await (supabase.from('menu_items') as any).update({ name: newDish.nom, price: vendorPrice, ...(editedRow && 'vendor_price' in editedRow ? { vendor_price: vendorPrice } : {}), description: newDish.description, category: cat, is_popular: newDish.populaire, ...prep, ...(imageUrl ? { image_url: imageUrl } : {}) }).eq('id', editingDish)
      if (updateError) { toast.error(t('common.action_failed')); return }
      await saveOptions(editingDish)
      setMenuItems(prev => prev.map(d => d.id === editingDish ? { ...d, name: newDish.nom, price: newDish.prix, description: newDish.description, category: cat, is_popular: newDish.populaire, ...prep, option_groups_count: parsedOptions.groups.length, ...(dishImageFile && dishImagePreview ? { image_url: dishImagePreview } : {}) } : d))
      setEditingDish(null)
    } else {
      const { data, error: insertError } = await (supabase.from('menu_items') as any).insert({ restaurant_id: restaurant.id, name: newDish.nom, price: parseFloat(newDish.prix) || 0, description: newDish.description, category: cat, is_popular: newDish.populaire, is_available: true, ...prep }).select().single()
      if (insertError || !data) {
        toast.error(String(insertError?.message || '').includes('plan_dish_limit') ? t('vd.plans.err_dish_limit', { n: freeMaxDishes }) : t('common.action_failed'))
        return
      }
      {
        await saveOptions(data.id)
        data.option_groups_count = parsedOptions.groups.length
        if (dishImageFile) { const imageUrl = await uploadDishImage(data.id); if (imageUrl) { await (supabase.from('menu_items') as any).update({ image_url: imageUrl }).eq('id', data.id); data.image_url = imageUrl } }
        setMenuItems(prev => [...prev, data]); setNewDish({ nom: '', prix: '', description: '', categorie: menuCategory, populaire: false, prepMin: '', prepMax: '', promoPrice: '' }); setDishTags([]); setDishAllergens([]); setDishStory({ explanation: '', eatenWith: '', weeklyDay: '', portions: '' }); setOptionDrafts([]); clearDishImage(); setShowAddForm(false); return
      }
    }
    setNewDish({ nom: '', prix: '', description: '', categorie: menuCategory, populaire: false, prepMin: '', prepMax: '', promoPrice: '' }); setDishTags([]); setDishAllergens([]); setDishStory({ explanation: '', eatenWith: '', weeklyDay: '', portions: '' }); setOptionDrafts([]); clearDishImage(); setShowAddForm(false)
  }

  async function deleteDish(id: any) {
    const { error } = await supabase.from('menu_items').delete().eq('id', id)
    if (error) { toast.error(t('common.action_failed')); return }
    setMenuItems(prev => prev.filter(d => d.id !== id))
  }

  async function loadOptionDrafts(dishId: string) {
    try {
      const groups = await fetchOptionGroups(supabase, dishId)
      setOptionDrafts(sortOptionGroups(groups).map(g => ({
        name: g.name,
        required: g.min_select > 0,
        max: String(g.max_select),
        options: g.menu_options.map(o => ({ name: o.name, price: String(o.price_delta), is_available: o.is_available })),
      })))
    } catch { /* options table not migrated yet: edit without options */ }
  }

  function startEdit(dish: any) {
    setEditingDish(dish.id); setNewDish({ nom: dish.name, prix: String(dish.price), description: dish.description, categorie: dish.category || menuCategory, populaire: dish.is_popular, prepMin: dish.prep_time_max != null ? String(dish.prep_time_min ?? '') : '', prepMax: dish.prep_time_max != null ? String(dish.prep_time_max) : '', promoPrice: dish.promo_price != null ? String(dish.promo_price) : '' }); setDishTags(dish.dietary_tags ?? []); setDishAllergens(dish.allergens ?? []); setDishStory({ explanation: dish.explanation ?? '', eatenWith: dish.eaten_with ?? '', weeklyDay: dish.weekly_day != null ? String(dish.weekly_day) : '', portions: dish.daily_portions != null ? String(dish.daily_portions) : '' }); setDishError(''); setOptionDrafts([]); void loadOptionDrafts(dish.id); clearDishImage(); setDishImagePreview(dish.image_url || null); setShowAddForm(true)
  }

  function navigate_to(section: string) { setActiveSection(section); setSidebarOpen(false) }

  // ── Sidebar ───────────────────────────────────────────────────────────────

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className={`${collapsed ? 'px-2 py-5 justify-center' : 'px-6 py-5'} flex items-center`}
        style={{ borderBottom: '1px solid rgba(248,248,248,0.10)' }}>
        {!collapsed ? (
          <div className="flex flex-col gap-1.5">
            <img src={Logo} alt="DiaTable" className="h-9 w-auto object-contain self-start" />
            <p className="text-xs font-semibold" style={{ color: 'rgba(248,248,248,0.5)' }}>{t('vd.vendor_space')}</p>
          </div>
        ) : (
          <img src={Logo} alt="DiaTable" className="w-8 h-8 object-contain" />
        )}
      </div>

      <div className={`${collapsed ? 'px-2 py-4 justify-center' : 'px-6 py-4'} flex items-center gap-3`}
        style={{ borderBottom: '1px solid rgba(248,248,248,0.10)' }}>
        <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0"
          style={{ backgroundColor: C.terra, color: C.creamLight }}>
          {vendorName.charAt(0).toUpperCase()}
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-medium truncate" style={{ color: C.creamLight }}>{vendorName}</p>
            <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `rgba(168,72,28,0.25)`, color: C.terra }}>{t('vd.vendor_badge')}</span>
          </div>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <NavItem icon={LayoutDashboard} label={t('vd.overview')}        active={activeSection === 'apercu'}      onClick={() => navigate_to('apercu')}      collapsed={collapsed} />
        <NavItem icon={Package}         label={t('vd.orders')}          active={activeSection === 'commandes'}   onClick={() => navigate_to('commandes')}   collapsed={collapsed} />
        <NavItem icon={MessageCircle}   label={t('vd.messages')}        active={activeSection === 'messages'}    onClick={() => navigate_to('messages')}    collapsed={collapsed} />
        <NavItem icon={Store}           label={t('vd.my_restaurant')}   active={activeSection === 'restaurant'}  onClick={() => navigate_to('restaurant')}  collapsed={collapsed} />
        <NavItem icon={Utensils}        label={t('vd.menu')}            active={activeSection === 'menu'}        onClick={() => navigate_to('menu')}        collapsed={collapsed} />
        <NavItem icon={Star}            label={t('vd.reviews')}         active={activeSection === 'avis'}        onClick={() => navigate_to('avis')}        collapsed={collapsed} />
        <NavItem icon={BarChart2}       label={t('vd.stats')}           active={activeSection === 'stats'}       onClick={() => navigate_to('stats')}       collapsed={collapsed} />
        <NavItem icon={Crown}           label={t('vd.subscription')}    active={activeSection === 'abonnement'}  onClick={() => navigate_to('abonnement')}  collapsed={collapsed} />
        <NavItem icon={Wallet}          label={t('vd.wallet.nav')}      active={activeSection === 'wallet'}      onClick={() => navigate_to('wallet')}      collapsed={collapsed} />
        <NavItem icon={Bell}            label={t('vd.notifications')}   active={activeSection === 'notifs'}      onClick={() => navigate_to('notifs')}      badge={unreadCount > 0 ? unreadCount : undefined} collapsed={collapsed} />
        <NavItem icon={Bike}            label={t('w.vendorDashboard.k22')}                active={activeSection === 'livreurs'}    onClick={() => navigate_to('livreurs')}    collapsed={collapsed} />
        {restaurant?.type === 'homecook' && (
          <NavItem icon={ShieldCheck}   label={t('w.vendorDashboard.k23')}             active={activeSection === 'dossier'}     onClick={() => navigate_to('dossier')}     collapsed={collapsed} />
        )}
      </nav>

      <div className="px-3 py-4 space-y-1" style={{ borderTop: '1px solid rgba(248,248,248,0.10)' }}>
        <Link to={restaurant?.id ? `/restaurants/${restaurant.id}` : '/restaurants'} title={collapsed ? t('vd.view_page') : undefined}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${collapsed ? 'justify-center px-0' : ''}`}
          style={{ color: 'rgba(248,248,248,0.65)' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(248,248,248,0.08)'; e.currentTarget.style.color = C.creamLight }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(248,248,248,0.65)' }}>
          <Eye size={18} className="shrink-0" />
          {!collapsed && <span>{t('vd.view_page')}</span>}
        </Link>
        <button onClick={handleSignOut} title={collapsed ? t('vd.sign_out') : undefined}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${collapsed ? 'justify-center px-0' : ''}`}
          style={{ color: 'rgba(248,248,248,0.65)' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.15)'; e.currentTarget.style.color = '#fca5a5' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(248,248,248,0.65)' }}>
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>{t('vd.sign_out')}</span>}
        </button>
      </div>

      <button onClick={() => setCollapsed(v => !v)}
        className="hidden lg:flex w-full items-center justify-center py-3 transition-colors"
        style={{ borderTop: '1px solid rgba(248,248,248,0.10)', color: 'rgba(248,248,248,0.35)' }}
        onMouseEnter={e => e.currentTarget.style.color = C.creamLight}
        onMouseLeave={e => e.currentTarget.style.color = 'rgba(248,248,248,0.35)'}
        title={collapsed ? t('vd.expand') : t('vd.collapse')}>
        <ChevronLeft size={18} className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </div>
  )

  // ── Sections ──────────────────────────────────────────────────────────────

  function renderApercu() {
    const maxBar = Math.max(...reviewsByDay, 1)
    return (
      <div className="space-y-6">
        <div>
          <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.hello', { name: vendorName.split(' ')[0] })}</h1>
          <p className="text-sm mt-1 capitalize" style={{ color: C.muted }}>{today}</p>
        </div>

        {/* ── Statut ouvert / fermé ─────────────────────────────── */}
        {restaurant && (() => {
          const effectivelyOpen = getEffectivelyOpen(restaurant)
          const manuallyOpen = restaurant.is_open !== false
          const scheduleResult = parseSchedule(restaurant.hours)
          const autoClosedBySchedule = manuallyOpen && scheduleResult === false
          return (
            <div className="rounded-[22px] p-5"
              style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: effectivelyOpen ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.10)' }}>
                    <Power size={20} style={{ color: effectivelyOpen ? '#16a34a' : '#dc2626' }} />
                  </div>
                  <div>
                    <p className="text-xs font-medium mb-0.5" style={{ color: C.muted }}>{t('vd.status_visible')}</p>
                    <p className="text-sm font-bold" style={{ color: effectivelyOpen ? '#16a34a' : '#dc2626' }}>
                      {effectivelyOpen ? t('vd.open_status') : t('vd.closed_status')}
                    </p>
                    {autoClosedBySchedule && (
                      <p className="text-xs mt-0.5" style={{ color: C.muted }}>
                        {t('vd.auto_closed')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <button
                    onClick={toggleOpen}
                    className="flex-shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-all"
                    style={manuallyOpen ? {
                      backgroundColor: 'rgba(239,68,68,0.10)',
                      color: '#dc2626',
                      border: '1px solid rgba(239,68,68,0.25)',
                    } : {
                      backgroundColor: 'rgba(34,197,94,0.12)',
                      color: '#16a34a',
                      border: '1px solid rgba(34,197,94,0.30)',
                    }}
                  >
                    {manuallyOpen ? t('vd.close_manually') : t('vd.reopen_manually')}
                  </button>
                  <p className="text-[0.68rem]" style={{ color: C.muted }}>
                    {manuallyOpen ? t('vd.manual_close_off') : t('vd.manual_close_on')}
                  </p>
                </div>
              </div>
            </div>
          )
        })()}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Eye}          value={viewsThisMonth} label={t('vd.views_this_month')}   trend={viewsThisMonth > 0 ? 'profil consulté' : 'aucune vue'} up={viewsThisMonth > 0 ? true : null} />
          <StatCard icon={Star}         value={avgRating ?? '—'} label={t('vd.avg_rating')} trend={avgRating ? 'réel' : 'aucun avis'} up={null} />
          <StatCard icon={MessageSquare} value={reviewStats.length} label={t('vd.reviews_published')}  trend={reviewStats.length > 0 ? t('w.tpl.this_month', { count: reviewStats.filter(r => Date.now() - new Date(r.created_at).getTime() < 30 * 86400000).length }) : t('w.tpl.none')} up={reviewStats.length > 0 ? true : null} />
          <StatCard icon={Heart}        value={likesCount}     label={t('vd.likes')}         trend={likesCount > 0 ? 'favoris' : 'aucun like'} up={likesCount > 0 ? true : null} />
        </div>

        <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
          <h3 className="text-sm font-semibold mb-1" style={{ color: C.dark }}>{t('vd.reviews_by_day')}</h3>
          <p className="text-xs mb-4" style={{ color: C.muted }}>{t('vd.last_30_days')}</p>
          {reviewStats.length === 0 ? (
            <div className="h-32 flex items-center justify-center text-sm" style={{ color: 'rgba(80,70,64,0.30)' }}>{t('vd.no_reviews_yet')}</div>
          ) : (
            <div className="flex items-end gap-2 h-32">
              {reviewsByDay.map((v, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  {v > 0 && <span className="text-xs" style={{ color: C.muted }}>{v}</span>}
                  <div className="w-full rounded-t-md transition-all"
                    style={{ height: `${(v / maxBar) * 96}px`, minHeight: v > 0 ? '4px' : '0', backgroundColor: C.terra }} />
                  <span className="text-xs" style={{ color: C.muted }}>{WEEK_DAYS[i]}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: C.dark }}>{t('vd.recent_activity')}</h3>
          {reviewStats.length === 0 ? (
            <p className="text-sm text-center py-4" style={{ color: C.muted }}>{t('vd.no_activity')}</p>
          ) : (
            <div className="space-y-3">
              {reviews.slice(0, 5).map((r, i) => (
                <div key={r.id || i} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: `rgba(168,72,28,0.10)` }}>
                    <Star size={15} style={{ color: C.terra }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm" style={{ color: C.dark }}>{r.name} {t('vd.left_review')} <span className="font-semibold" style={{ color: C.terra }}>{r.rating}★</span></p>
                    {r.comment && <p className="text-xs mt-0.5 line-clamp-1" style={{ color: C.muted }}>"{r.comment}"</p>}
                    <p className="text-xs mt-0.5" style={{ color: 'rgba(80,70,64,0.40)' }}>{timeAgo(r.created_at, t)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  function renderRestaurant() {
    const effectivelyOpen = getEffectivelyOpen(restaurant)
    const manuallyOpen = restaurant?.is_open !== false

    const fi = (Icon: any, label: any, field: any, type = 'text', placeholder = '') => (
      <div key={field}>
        <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{label}</label>
        <div className="relative">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.terra }}>
            <Icon size={14} />
          </div>
          <input
            type={type}
            value={(restaurantForm as Record<string, string>)[field]}
            onChange={e => setRestaurantForm(prev => ({ ...prev, [field]: e.target.value }))}
            placeholder={placeholder}
            className="w-full pl-10 pr-4 py-3 rounded-xl text-sm border transition-all"
            style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}
            onFocus={e => e.target.style.borderColor = C.terra}
            onBlur={e => e.target.style.borderColor = 'rgba(80,70,64,0.15)'}
          />
        </div>
      </div>
    )

    return (
      <div className="space-y-6">

        {/* ── En-tête ──────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.rest_title')}</h1>
            <p className="text-sm mt-0.5" style={{ color: C.muted }}>{t('vd.rest_subtitle')}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {restaurant?.is_verified && (
              <span className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border"
                style={{ color: '#16a34a', backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }}>
                <CheckCircle size={12} /> {t('vd.verified')}
              </span>
            )}
            <button onClick={toggleOpen}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border transition-all"
              style={manuallyOpen
                ? { color: '#16a34a', backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }
                : { color: '#dc2626', backgroundColor: '#fef2f2', borderColor: '#fecaca' }}>
              <Power size={12} />
              {manuallyOpen ? t('vd.open') : t('vd.closed')}
            </button>
          </div>
        </div>

        {/* ── Carte preview (style fiche publique) ─────────────── */}
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid #e8dfd2' }}>

          {/* Hero image */}
          <div className="relative h-52"
            style={!restImagePreview ? { background: 'linear-gradient(135deg,#1f1a17 0%,#2a2520 55%,rgba(168,72,28,0.55) 100%)' } : {}}>
            {restImagePreview
              ? <img src={restImagePreview} alt={restaurant?.name} className="w-full h-full object-cover" />
              : <div className="absolute inset-0 flex items-center justify-center"><Store size={56} style={{ color: 'rgba(168,72,28,0.30)' }} /></div>
            }
            <div className="absolute inset-0"
              style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.12) 55%, transparent 100%)' }} />

            {/* Statut badge */}
            <div className="absolute top-3 left-3">
              <span className={`text-[0.65rem] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${effectivelyOpen ? 'bg-green-500/85 text-white' : 'bg-black/55 text-white/70'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${effectivelyOpen ? 'bg-white' : 'bg-white/40'}`} />
                {effectivelyOpen ? t('vd.open') : t('vd.closed')}
              </span>
            </div>

            {/* Bouton photo */}
            <div className="absolute top-3 right-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full cursor-pointer transition-all"
                style={{ backgroundColor: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)', color: '#f8f8f8', border: '1px solid rgba(255,255,255,0.18)' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.65)'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.45)'}>
                <ImageIcon size={12} />
                {restImagePreview ? t('vd.change_photo') : t('vd.add_photo')}
                <input type="file" accept="image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (!isAllowedPhoto(f)) { toast.error(t('common.image_invalid')); return } setRestImageFile(f); setRestImagePreview(URL.createObjectURL(f)) }} />
              </label>
            </div>

            {/* Infos overlay */}
            <div className="absolute bottom-0 left-0 right-0 px-5 pb-5">
              <p className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: C.terra }}>
                {plainCuisineLabel(restaurant?.cuisine_label) || t('w.vendorDashboard.k24')}
              </p>
              <h2 className="font-serif text-xl font-black text-white leading-tight">
                {restaurant?.name || t('w.vendorDashboard.k25')}
              </h2>
              {restaurant?.location && (
                <p className="text-xs mt-1 flex items-center gap-1" style={{ color: 'rgba(248,248,248,0.55)' }}>
                  <MapPin size={11} /> {restaurant.location}
                </p>
              )}
            </div>
          </div>

          {/* Barre upload photo */}
          {restImageFile && (
            <div className="px-5 py-3 flex items-center justify-between"
              style={{ backgroundColor: 'rgba(168,72,28,0.07)', borderBottom: '1px solid rgba(168,72,28,0.15)' }}>
              <p className="text-xs font-medium" style={{ color: C.terra }}>{t('vd.new_photo_selected')}</p>
              <button onClick={uploadRestaurantImage} disabled={uploadingRestImage}
                className="text-xs font-bold px-4 py-1.5 rounded-full transition-all disabled:opacity-50"
                style={{ backgroundColor: C.terra, color: '#fff' }}
                onMouseEnter={e => { if (!uploadingRestImage) e.currentTarget.style.backgroundColor = C.terraLight }}
                onMouseLeave={e => { if (!uploadingRestImage) e.currentTarget.style.backgroundColor = C.terra }}>
                {uploadingRestImage ? t('vd.uploading') : t('vd.save_photo')}
              </button>
            </div>
          )}

          {/* Lignes d'info */}
          <div className="bg-white px-5 pt-5 pb-4 space-y-4">
            {[
              { icon: MapPin,        label: t('w.vendorDashboard.k26'),   value: restaurant?.address || restaurant?.location },
              { icon: Clock,         label: t('w.vendorDashboard.k27'),  value: restaurant?.hours },
              { icon: Phone,         label: t('w.vendorDashboard.k28'), value: restaurant?.phone },
              { icon: MessageSquare, label: t('w.vendorDashboard.k29'),  value: restaurant?.whatsapp },
              { icon: Instagram,     label: t('w.vendorDashboard.k30'), value: restaurant?.instagram },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: 'rgba(168,72,28,0.09)' }}>
                  <Icon size={14} style={{ color: C.terra }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[0.65rem] font-bold uppercase tracking-widest" style={{ color: C.muted }}>{label}</p>
                  <p className="text-sm truncate"
                    style={{ color: value ? C.dark : 'rgba(80,70,64,0.28)', fontStyle: value ? 'normal' : 'italic' }}>
                    {value || t('vd.not_set')}
                  </p>
                </div>
              </div>
            ))}
            {restaurant?.description && (
              <div className="pt-3.5" style={{ borderTop: '1px solid rgba(80,70,64,0.07)' }}>
                <p className="text-[0.65rem] font-bold uppercase tracking-widest mb-1.5" style={{ color: C.muted }}>{t('w.vendorDashboard.k31')}</p>
                <p className="text-sm leading-relaxed" style={{ color: C.dark }}>{restaurant.description}</p>
              </div>
            )}
          </div>

          {/* Bouton Modifier */}
          <div className="bg-white px-5 pb-5 pt-2">
            <button
              onClick={() => setEditingRestInfo(v => !v)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border transition-all"
              style={editingRestInfo
                ? { backgroundColor: C.terra, color: '#fff', borderColor: C.terra }
                : { backgroundColor: 'transparent', color: C.terra, borderColor: 'rgba(168,72,28,0.30)' }}
              onMouseEnter={e => { if (!editingRestInfo) e.currentTarget.style.backgroundColor = 'rgba(168,72,28,0.05)' }}
              onMouseLeave={e => { if (!editingRestInfo) e.currentTarget.style.backgroundColor = 'transparent' }}>
              <Edit2 size={14} />
              {editingRestInfo ? t('vd.hide_form') : t('vd.edit_info')}
            </button>
          </div>
        </div>

        {/* ── Formulaire d'édition ─────────────────────────────── */}
        {editingRestInfo && (
          <div className="rounded-2xl overflow-hidden" style={{ border: `1.5px solid ${C.terra}` }}>
            <div className="px-6 py-5" style={{ background: 'linear-gradient(135deg,#1f1a17 0%,#2a2520 100%)' }}>
              <h2 className="font-serif text-base font-bold" style={{ color: '#f8f8f8' }}>{t('vd.edit_info_title')}</h2>
              <p className="text-xs mt-1" style={{ color: 'rgba(248,248,248,0.38)' }}>
                {t('vd.edit_info_subtitle')}
              </p>
            </div>
            <div className="p-6 space-y-5" style={{ backgroundColor: C.creamLight }}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fi(Store,         t('vd.rest_name'),  'nom',      'text', t('w.vendorDashboard.k32'))}
                {fi(MapPin,        t('vd.city'),        'ville',    'text', t('w.vendorDashboard.k33'))}
                {fi(Phone,         t('vd.phone'),       'telephone','tel',  '+212 6 XX XX XX')}
                {fi(MessageSquare, t('vd.whatsapp'),    'whatsapp', 'tel',  '+212 6 XX XX XX')}
                {fi(Instagram,     t('vd.instagram'),   'instagram','text', '@votre.compte')}

                {/* Horaires structurés */}
                <div className="md:col-span-2 space-y-3">
                  <label className="block text-[0.68rem] font-bold uppercase tracking-widest" style={{ color: C.muted }}>{t('vd.opening_hours')}</label>
                  {/* Jours */}
                  <div className="relative">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.terra }}>
                      <Clock size={14} />
                    </div>
                    <select value={hoursForm.jours} onChange={e => setHoursForm(p => ({ ...p, jours: e.target.value }))}
                      className="w-full pl-10 pr-4 py-3 rounded-xl text-sm border appearance-none"
                      style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}>
                      {JOURS_OPTIONS.map(j => <option key={j} value={j}>{j}</option>)}
                    </select>
                  </div>
                  {/* Heures ouverture / fermeture */}
                  {hoursForm.jours !== 'Sur commande uniquement' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs mb-1.5" style={{ color: C.muted }}>{t('vd.open_time')}</label>
                        <select value={hoursForm.open} onChange={e => setHoursForm(p => ({ ...p, open: e.target.value }))}
                          className="w-full px-4 py-3 rounded-xl text-sm border appearance-none text-center font-semibold"
                          style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}>
                          {HEURE_OPTIONS.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs mb-1.5" style={{ color: C.muted }}>{t('vd.close_time')}</label>
                        <select value={hoursForm.close} onChange={e => setHoursForm(p => ({ ...p, close: e.target.value }))}
                          className="w-full px-4 py-3 rounded-xl text-sm border appearance-none text-center font-semibold"
                          style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}>
                          {HEURE_OPTIONS.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                    </div>
                  )}
                  {/* Aperçu */}
                  <div className="flex items-center gap-2 rounded-xl px-4 py-2.5"
                    style={{ backgroundColor: 'rgba(168,72,28,0.08)', border: '1px solid rgba(168,72,28,0.18)' }}>
                    <Clock size={13} style={{ color: C.terra }} />
                    <span className="text-sm font-medium" style={{ color: C.terra }}>
                      {hoursForm.jours === 'Sur commande uniquement'
                        ? 'Sur commande uniquement'
                        : `${hoursForm.jours} · ${hoursForm.open} – ${hoursForm.close}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cuisine */}
              <div>
                <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.cuisine_type')}</label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.terra }}>
                    <Utensils size={14} />
                  </div>
                  <select value={restaurantForm.cuisine}
                    onChange={e => setRestaurantForm(prev => ({ ...prev, cuisine: e.target.value }))}
                    className="w-full pl-10 pr-4 py-3 rounded-xl text-sm border appearance-none"
                    style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}>
                    <option value="">{t('vd.choose_cuisine')}</option>
                    {['Sénégalaise','Chinoise','Libanaise','Syrienne','Française','Italienne','Nigériane','Indienne','Brésilienne','Internationale / Fusion','Autre'].map(v => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Adresse */}
              {restaurant?.type === 'homecook' ? (
                <div className="flex items-start gap-3 rounded-xl px-4 py-3"
                  style={{ backgroundColor: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
                  <Lock size={14} className="text-amber-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-amber-700 leading-relaxed">
                    {t('vd.home_cook_address')}
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.full_address')}</label>
                  <AddressAutocomplete
                    value={restaurantForm.adresse}
                    onChange={val => { setRestaurantForm(prev => ({ ...prev, adresse: val })); setRestaurantCoords(null) }}
                    onPlaceSelect={place => { setRestaurantForm(prev => ({ ...prev, adresse: place.address })); setRestaurantCoords({ lat: place.lat, lng: place.lng }) }}
                  />
                  {restaurantCoords ? (
                    <p className="text-xs mt-1.5 flex items-center gap-1" style={{ color: '#16a34a' }}>
                      <CheckCircle size={11} /> {t('vd.address_geo_ok')}
                    </p>
                  ) : (
                    <p className="text-xs mt-1.5 flex items-center gap-1" style={{ color: '#d97706' }}>
                      <AlertCircle size={11} /> {t('vd.address_geo_missing')}
                    </p>
                  )}
                </div>
              )}

              {/* Temps de préparation moyen */}
              <div>
                <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.avg_prep_time')}</label>
                <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: C.dark }}>
                  <Clock size={14} style={{ color: C.terra }} />
                  {restaurant?.prep_time_min != null && restaurant?.prep_time_max != null
                    ? t('rd.prep_value', { min: restaurant.prep_time_min, max: restaurant.prep_time_max })
                    : t('vd.prep_window_none')}
                </p>
                <p className="text-xs mt-1.5" style={{ color: C.muted }}>{t('vd.avg_prep_time_hint')}</p>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.description')}</label>
                <textarea rows={4} value={restaurantForm.description}
                  onChange={e => setRestaurantForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={t('w.vendorDashboard.k46')}
                  className="w-full px-4 py-3 rounded-xl text-sm border resize-none"
                  style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}
                  onFocus={e => e.target.style.borderColor = C.terra}
                  onBlur={e => e.target.style.borderColor = 'rgba(80,70,64,0.15)'} />
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3 flex-wrap pt-1">
                <button onClick={saveRestaurant} disabled={savingRest}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold transition-all disabled:opacity-50"
                  style={{ backgroundColor: C.terra, color: '#fff' }}
                  onMouseEnter={e => { if (!savingRest) e.currentTarget.style.backgroundColor = C.terraLight }}
                  onMouseLeave={e => { if (!savingRest) e.currentTarget.style.backgroundColor = C.terra }}>
                  <CheckCircle size={14} />
                  {savingRest ? t('vd.saving') : t('vd.save')}
                </button>
                <button onClick={() => setEditingRestInfo(false)}
                  className="px-4 py-2.5 rounded-full text-sm font-medium border transition-all"
                  style={{ color: C.muted, borderColor: 'rgba(80,70,64,0.18)' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = C.muted}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(80,70,64,0.18)'}>
                  {t('vd.cancel')}
                </button>
                {saveMsg && (
                  <p className={`text-sm font-medium ${saveMsg.includes('Erreur') ? 'text-red-500' : 'text-green-600'}`}>{saveMsg}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Informations bancaires ──────────────────────────── */}
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid #e8dfd2' }}>
          <div className="px-6 py-5" style={{ background: 'linear-gradient(135deg,#1f1a17 0%,#2a2520 100%)' }}>
            <h2 className="font-serif text-base font-bold" style={{ color: '#f8f8f8' }}>{t('vd.bank_title')}</h2>
            <p className="text-xs mt-1" style={{ color: 'rgba(248,248,248,0.38)' }}>{t('vd.bank_subtitle')}</p>
          </div>
          <div className="p-6 space-y-4" style={{ backgroundColor: C.creamLight }}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.bank_name')}</label>
                <input type="text" value={bankForm.bank_name} onChange={e => setBankForm(p => ({ ...p, bank_name: e.target.value }))}
                  placeholder={t('w.vendorDashboard.k47')}
                  className="w-full px-4 py-3 rounded-xl text-sm border"
                  style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}
                  onFocus={e => e.target.style.borderColor = C.terra}
                  onBlur={e => e.target.style.borderColor = 'rgba(80,70,64,0.15)'} />
              </div>
              <div>
                <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.account_holder')}</label>
                <input type="text" value={bankForm.account_name} onChange={e => setBankForm(p => ({ ...p, account_name: e.target.value }))}
                  placeholder={t('w.vendorDashboard.k48')}
                  className="w-full px-4 py-3 rounded-xl text-sm border"
                  style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}
                  onFocus={e => e.target.style.borderColor = C.terra}
                  onBlur={e => e.target.style.borderColor = 'rgba(80,70,64,0.15)'} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>{t('vd.rib_label')}</label>
                <input type="text" value={bankForm.rib} onChange={e => setBankForm(p => ({ ...p, rib: e.target.value }))}
                  placeholder="MA00 0000 0000 0000 0000 0000 000"
                  className="w-full px-4 py-3 rounded-xl text-sm border font-mono tracking-wide"
                  style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}
                  onFocus={e => e.target.style.borderColor = C.terra}
                  onBlur={e => e.target.style.borderColor = 'rgba(80,70,64,0.15)'} />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button onClick={saveBank} disabled={savingBank}
                className="flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold transition-all disabled:opacity-50"
                style={{ backgroundColor: C.terra, color: '#fff' }}
                onMouseEnter={e => { if (!savingBank) e.currentTarget.style.backgroundColor = C.terraLight }}
                onMouseLeave={e => { if (!savingBank) e.currentTarget.style.backgroundColor = C.terra }}>
                <CheckCircle size={14} />
                {savingBank ? t('vd.saving') : t('vd.save')}
              </button>
              {bankMsg && (
                <p className={`text-sm font-medium ${bankMsg.includes('Erreur') ? 'text-red-500' : 'text-green-600'}`}>{bankMsg}</p>
              )}
            </div>
          </div>
        </div>

        {/* ── Zone de danger ────────────────────────────────── */}
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(239,68,68,0.18)' }}>
          <div className="px-6 py-5" style={{ backgroundColor: 'rgba(239,68,68,0.04)' }}>
            <h2 className="font-serif text-base font-bold text-red-600">{t('vd.danger_zone')}</h2>
            <p className="text-xs mt-1" style={{ color: C.muted }}>
              {t('vd.danger_subtitle')}
            </p>
          </div>
          <div className="px-6 py-5" style={{ backgroundColor: C.creamLight }}>
            <button onClick={toggleActive}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold border transition-all"
              style={{ color: '#dc2626', borderColor: 'rgba(239,68,68,0.35)' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.06)'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
              {restaurant?.is_active ? t('vd.deactivate') : t('vd.reactivate')}
            </button>
          </div>
        </div>

      </div>
    )
  }

  function renderMenu() {
    const isFreeMenu      = planInForce === 'free'
    const atMenuLimit     = isFreeMenu && menuItems.length >= freeMaxDishes
    const currentDishes   = menuByCategory[menuCategory] || []
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.menu_title')}</h1>
          {atMenuLimit ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs px-3 py-1.5 rounded-full font-semibold"
                style={{ backgroundColor: 'rgba(168,72,28,0.10)', color: C.terra, border: '1px solid rgba(168,72,28,0.25)' }}>
                {t('vd.plan_limit', { n: freeMaxDishes })}
              </span>
              <button onClick={() => setActiveSection('abonnement')}
                className="font-semibold px-4 py-2 rounded-full text-sm flex items-center gap-2"
                style={{ backgroundColor: '#7c3aed', color: '#fff' }}>
                <Sparkles size={14} /> {t('vd.upgrade_pro')}
              </button>
            </div>
          ) : (
            <button onClick={() => { setShowAddForm(v => !v); setEditingDish(null); setOptionDrafts([]); setNewDish({ nom: '', prix: '', description: '', categorie: menuCategory, populaire: false, prepMin: '', prepMax: '', promoPrice: '' }); setDishTags([]); setDishAllergens([]); setDishStory({ explanation: '', eatenWith: '', weeklyDay: '', portions: '' }) }}
              className="font-semibold px-4 py-2 rounded-full text-sm transition-colors flex items-center gap-2"
              style={{ backgroundColor: C.terra, color: C.creamLight }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = C.terraLight}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = C.terra}>
              <Plus size={16} /> {t('vd.add_dish')}
            </button>
          )}
        </div>

        {/* Bandeau de limite plan Gratuit */}
        {isFreeMenu && menuItems.length > 0 && (
          <div className="rounded-lg px-4 py-3 flex items-center gap-3 flex-wrap"
            style={{ backgroundColor: 'rgba(168,72,28,0.07)', border: '1px solid rgba(168,72,28,0.18)' }}>
            <Zap size={14} style={{ color: C.terra }} />
            <p className="text-sm flex-1" style={{ color: C.terra }}>
              {t('vd.plan_free_label')} : <strong>{menuItems.length}/{freeMaxDishes} {t('vd.dishes_count').toLowerCase()}</strong>.{' '}
              {atMenuLimit
                ? t('vd.free_plan_full')
                : t('vd.free_plan_slots', { n: freeMaxDishes - menuItems.length, s: freeMaxDishes - menuItems.length > 1 ? 's' : '' })}
            </p>
            {atMenuLimit && (
              <button onClick={() => setActiveSection('abonnement')}
                className="text-xs font-semibold underline flex-shrink-0" style={{ color: C.terra }}>
                {t('vd.see_offers')}
              </button>
            )}
          </div>
        )}

        {menuItems.some((d: any) => !prepWindow(d.prep_time_min, d.prep_time_max)) && (
          <div className="rounded-lg px-4 py-3 flex items-center gap-3"
            style={{ backgroundColor: 'rgba(217,119,6,0.08)', border: '1px solid rgba(217,119,6,0.25)' }}>
            <AlertCircle size={14} style={{ color: '#d97706' }} />
            <p className="text-sm flex-1" style={{ color: '#b45309' }}>
              {t('vd.prep_missing_banner', { count: menuItems.filter((d: any) => !prepWindow(d.prep_time_min, d.prep_time_max)).length })}
            </p>
          </div>
        )}

        {menuCategories.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed rounded-2xl"
            style={{ backgroundColor: `rgba(168,72,28,0.04)`, borderColor: `rgba(168,72,28,0.25)` }}>
            <Utensils size={40} className="mx-auto mb-3" style={{ color: C.terra }} />
            <h3 className="font-serif font-bold mb-2" style={{ color: C.dark }}>{t('vd.empty_menu_title')}</h3>
            <p className="text-sm mb-4" style={{ color: C.muted }}>{t('vd.empty_menu_sub')}</p>
            <button onClick={() => setShowAddForm(true)} className="btn btn-gold text-sm flex items-center gap-1 mx-auto"><Plus size={16} /> {t('vd.add_first_dish')}</button>
          </div>
        ) : (
          <div className="flex gap-2 flex-wrap">
            {menuCategories.map(cat => (
              <button key={cat} onClick={() => { setMenuCategory(cat); setShowAddForm(false) }}
                className="px-4 py-2 rounded-full text-sm font-medium transition-all border"
                style={menuCategory === cat ? { backgroundColor: C.dark, color: C.terra, borderColor: C.dark } : { backgroundColor: C.creamLight, color: C.muted, borderColor: 'rgba(80,70,64,0.15)' }}
                onMouseEnter={e => { if (menuCategory !== cat) { e.currentTarget.style.borderColor = C.terra; e.currentTarget.style.color = C.dark } }}
                onMouseLeave={e => { if (menuCategory !== cat) { e.currentTarget.style.borderColor = 'rgba(80,70,64,0.15)'; e.currentTarget.style.color = C.muted } }}>
                {cat}
              </button>
            ))}
          </div>
        )}

        {showAddForm && (
          <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `2px solid ${C.terra}` }}>
            <h3 className="text-sm font-semibold mb-4" style={{ color: C.dark }}>{editingDish ? t('vd.edit_dish') : t('vd.new_dish')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: t('vd.dish_name'), key: 'nom', type: 'text', placeholder: t('w.vendorDashboard.k50') },
                { label: t('vd.dish_price'), key: 'prix', type: 'text', placeholder: t('w.vendorDashboard.k51') },
              ].map(({ label, key, type, placeholder }) => (
                <div key={key}>
                  <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>{label}</label>
                  <input type={type} value={(newDish as Record<string, string | boolean>)[key] as string} onChange={e => setNewDish(p => ({ ...p, [key]: e.target.value }))} placeholder={placeholder}
                    className="w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f1a17]" style={{ color: C.dark }} />
                </div>
              ))}
              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>{t('vd.dish_description')}</label>
                <input value={newDish.description} onChange={e => setNewDish(p => ({ ...p, description: e.target.value }))} placeholder={t('w.vendorDashboard.k52')}
                  className="w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f1a17]" style={{ color: C.dark }} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>{t('vd.dish_category')}</label>
                <select value={newDish.categorie} onChange={e => setNewDish(p => ({ ...p, categorie: e.target.value }))}
                  className="w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f1a17]" style={{ color: C.dark }}>
                  {menuCategories.length > 0 ? menuCategories.map(c => <option key={c}>{c}</option>) : <option>Plats Principaux</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>{t('vd.prep_time')} *</label>
                <div className="flex items-center gap-2">
                  <input type="number" min="1" max="300" required aria-label={t('vd.prep_min')} value={newDish.prepMin}
                    onChange={e => { setNewDish(p => ({ ...p, prepMin: e.target.value })); setDishError('') }} placeholder={t('vd.prep_min')}
                    className="w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f1a17]" style={{ color: C.dark }} />
                  <span className="text-sm" style={{ color: C.muted }}>–</span>
                  <input type="number" min="1" max="300" required aria-label={t('vd.prep_max')} value={newDish.prepMax}
                    onChange={e => { setNewDish(p => ({ ...p, prepMax: e.target.value })); setDishError('') }} placeholder={t('vd.prep_max')}
                    className="w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f1a17]" style={{ color: C.dark }} />
                  <span className="text-sm" style={{ color: C.muted }}>{t('w.vendorDashboard.k53')}</span>
                </div>
                {dishError
                  ? <p className="text-xs mt-1 text-red-500">{dishError}</p>
                  : <p className="text-xs mt-1" style={{ color: C.muted }}>{t('vd.prep_time_hint')}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: C.muted }}>{t('vd.promo_price')}</label>
                <input type="number" min="0" step="0.5" value={newDish.promoPrice}
                  onChange={e => { setNewDish(p => ({ ...p, promoPrice: e.target.value })); setDishError('') }} placeholder="—"
                  className="w-full border-[1.5px] border-[#d9cfc2] rounded-xl bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1f1a17]" style={{ color: C.dark }} />
                <p className="text-xs mt-1" style={{ color: C.muted }}>{t('vd.promo_price_hint')}</p>
              </div>
              <div className="flex items-center gap-2 mt-5">
                <input type="checkbox" id="populaire" checked={newDish.populaire} onChange={e => setNewDish(p => ({ ...p, populaire: e.target.checked }))} className="w-4 h-4 accent-[#a8481c]" />
                <label htmlFor="populaire" className="text-sm" style={{ color: C.dark }}>{t('vd.popular_label')}</label>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="dish-explanation" className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.dish_explanation')}</label>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.dish_explanation_hint')}</p>
                <textarea id="dish-explanation" rows={2} maxLength={300} value={dishStory.explanation}
                  onChange={e => setDishStory(d => ({ ...d, explanation: e.target.value }))}
                  placeholder={t('vd.dish_explanation_placeholder')}
                  className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-sm outline-none focus:border-[#a8481c]" />
              </div>
              <div>
                <label htmlFor="dish-eaten-with" className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.dish_eaten_with')}</label>
                <input id="dish-eaten-with" maxLength={120} value={dishStory.eatenWith}
                  onChange={e => setDishStory(d => ({ ...d, eatenWith: e.target.value }))}
                  placeholder={t('vd.dish_eaten_with_placeholder')}
                  className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-sm outline-none focus:border-[#a8481c]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dish-weekly" className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.dish_weekly')}</label>
                  <select id="dish-weekly" value={dishStory.weeklyDay} onChange={e => setDishStory(d => ({ ...d, weeklyDay: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm outline-none focus:border-[#a8481c]">
                    <option value="">{t('vd.dish_weekly_none')}</option>
                    {[1, 2, 3, 4, 5, 6, 0].map(d => <option key={d} value={d}>{t(`mobile.rendezvous.day_${d}`)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="dish-portions" className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.dish_portions')}</label>
                  <input id="dish-portions" type="number" min={1} max={500} inputMode="numeric" value={dishStory.portions}
                    onChange={e => setDishStory(d => ({ ...d, portions: e.target.value }))}
                    placeholder={t('vd.dish_portions_placeholder')}
                    className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2 text-sm outline-none focus:border-[#a8481c]" />
                </div>
              </div>
              <p className="text-xs sm:col-span-2" style={{ color: C.muted }}>{t('vd.dish_weekly_hint')}</p>
            </div>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.dish_tags')}</legend>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {DIETARY_TAGS.map(tag => (
                  <label key={tag} className="flex items-center gap-2 text-sm" style={{ color: C.dark }}>
                    <input type="checkbox" className="w-4 h-4 accent-[#a8481c]" checked={dishTags.includes(tag)}
                      onChange={e => setDishTags(ts => e.target.checked ? [...ts, tag] : ts.filter(x => x !== tag))} />
                    {t(`mobile.dish_info.tag_${tag}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.dish_allergens')}</legend>
              <p className="text-xs mt-1" style={{ color: C.muted }}>{t('vd.dish_allergens_hint')}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {ALLERGENS.map(a => (
                  <label key={a} className="flex items-center gap-2 text-sm" style={{ color: C.dark }}>
                    <input type="checkbox" className="w-4 h-4 accent-[#a8481c]" checked={dishAllergens.includes(a)}
                      onChange={e => setDishAllergens(xs => e.target.checked ? [...xs, a] : xs.filter(x => x !== a))} />
                    {t(`mobile.dish_info.allergen_${a}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-4">
              <DishOptionsEditor value={optionDrafts} onChange={setOptionDrafts} />
            </div>
            <div className="mt-4">
              <label className="block text-xs font-medium mb-2" style={{ color: C.muted }}>{t('vd.dish_photo')}</label>
              {dishImagePreview ? (
                <div className="relative w-full h-40 rounded-xl overflow-hidden border border-gray-200 group">
                  <img src={dishImagePreview} alt={t('w.vendorDashboard.k54')} className="w-full h-full object-cover" />
                  <button onClick={clearDishImage} className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"><XIcon size={14} /></button>
                  <label className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-lg cursor-pointer hover:bg-black/80 transition-colors">{t('w.vendorDashboard.k55')}<input type="file" accept="image/*" className="hidden" onChange={handleDishImageSelect} /></label>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-xl cursor-pointer transition-all group"
                  style={{ borderColor: 'rgba(168,72,28,0.25)' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = C.terra}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(168,72,28,0.25)'}>
                  <ImageIcon size={24} className="mb-1 transition-colors" style={{ color: 'rgba(168,72,28,0.40)' }} />
                  <span className="text-xs" style={{ color: C.muted }}>{t('vd.click_add_photo')}</span>
                  <span className="text-xs mt-0.5" style={{ color: 'rgba(80,70,64,0.40)' }}>{t('vd.photo_formats')}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleDishImageSelect} />
                </label>
              )}
            </div>
            <div className="flex gap-3 mt-4">
              <button onClick={saveDish} disabled={uploadingImage}
                className="font-semibold px-4 py-2 rounded-full text-sm transition-colors disabled:opacity-60"
                style={{ backgroundColor: C.terra, color: C.creamLight }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = C.terraLight}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = C.terra}>
                {uploadingImage ? t('vd.uploading_image') : t('vd.save')}
              </button>
              <button onClick={() => { setShowAddForm(false); setEditingDish(null); setDishError(''); clearDishImage() }}
                className="border border-gray-200 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition-colors" style={{ color: C.muted }}>
                {t('vd.cancel')}
              </button>
            </div>
            {dishError && <p className="text-sm mt-2 text-red-500">{dishError}</p>}
            {saveMsg && <p className={`text-sm mt-2 ${saveMsg.includes('Erreur') ? 'text-red-500' : 'text-green-600'}`}>{saveMsg}</p>}
          </div>
        )}

        {menuCategories.length > 0 && (
          <div className="space-y-3">
            {currentDishes.slice(dishPage * DISHES_PAGE_SIZE, (dishPage + 1) * DISHES_PAGE_SIZE).map((dish: any) => (
              <div key={dish.id} className="rounded-[22px] p-4 flex items-start gap-4"
                style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden border border-gray-100"
                  style={{ backgroundColor: `rgba(168,72,28,0.08)` }}>
                  {dish.image_url
                    ? <img src={dish.image_url} alt={dish.name} className="w-full h-full object-cover" loading="lazy" />
                    : <Utensils size={20} style={{ color: C.terra }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold" style={{ color: C.dark }}>{dish.name}</p>
                    {dish.is_popular && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{ backgroundColor: `rgba(168,72,28,0.12)`, color: C.terraDark }}>{t('vd.popular_badge')}</span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: C.muted }}>{dish.description}</p>
                  {(() => {
                    const w = prepWindow(dish.prep_time_min, dish.prep_time_max)
                    return w
                      ? <p className="text-xs mt-1 flex items-center gap-1" style={{ color: C.muted }}><Clock size={11} /> {t('rd.prep_value', { min: w.min, max: w.max })}</p>
                      : <p className="text-xs mt-1 flex items-center gap-1 font-medium" style={{ color: '#d97706' }}><AlertCircle size={11} /> {t('vd.prep_missing')}</p>
                  })()}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-sm font-bold text-right" style={{ color: C.dark }}>
                    {promoPercent(dish) ? (
                      <><span style={{ color: C.terraDark }}>{dish.promo_price} MAD</span><span className="block text-xs font-normal line-through" style={{ color: C.muted }}>{dish.price} MAD</span></>
                    ) : <>{dish.price} MAD</>}
                  </span>
                  <button onClick={() => startEdit(dish)} className="transition-colors" style={{ color: C.muted }}
                    onMouseEnter={e => e.currentTarget.style.color = C.dark} onMouseLeave={e => e.currentTarget.style.color = C.muted}><Edit2 size={15} /></button>
                  <button onClick={() => deleteDish(dish.id)} className="transition-colors text-red-300 hover:text-red-500"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
            {currentDishes.length === 0 && <div className="text-center py-10 text-sm" style={{ color: C.muted }}>{t('vd.no_dishes_category')}</div>}
            <PaginationControls page={dishPage} totalPages={Math.max(1, Math.ceil(currentDishes.length / DISHES_PAGE_SIZE))} onPageChange={setDishPage} className="pt-3" />
          </div>
        )}
      </div>
    )
  }

  function renderAvis() {
    return (
      <div className="space-y-6">
        <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.reviews_title')}</h1>
        <div className="rounded-[22px] p-6 flex flex-col md:flex-row gap-8 items-start md:items-center"
          style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
          <div className="text-center">
            <p className="text-6xl font-serif font-bold" style={{ color: C.dark }}>{avgRating ?? '—'}</p>
            <Stars count={5} size={20} />
            <p className="text-sm mt-1" style={{ color: C.muted }}>{t('vd.reviews_count', { count: reviewStats.length })}</p>
          </div>
          <div className="flex-1 space-y-2 w-full">
            {starDist.map(({ stars, pct }) => (
              <div key={stars} className="flex items-center gap-3">
                <span className="text-xs w-4 text-right" style={{ color: C.muted }}>{stars}</span>
                <Star size={12} className="text-[#a8481c] fill-[#a8481c] flex-shrink-0" />
                <div className="flex-1 h-2 rounded-full" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }}>
                  <div className="h-2 rounded-full" style={{ width: `${pct}%`, backgroundColor: C.terra }} />
                </div>
                <span className="text-xs w-8" style={{ color: C.muted }}>{pct}%</span>
              </div>
            ))}
          </div>
        </div>
        {reviewStats.length === 0 ? (
          <div className="text-center py-12 rounded-xl" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
            <Star size={36} className="mx-auto mb-3" style={{ color: 'rgba(80,70,64,0.20)' }} />
            <p className="text-sm font-semibold mb-1" style={{ color: C.dark }}>{t('vd.no_reviews_title')}</p>
            <p className="text-xs" style={{ color: C.muted }}>{t('vd.no_reviews_sub')}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((r, i) => (
              <div key={r.id || i} className="rounded-[22px] p-5"
                style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0"
                    style={{ backgroundColor: C.dark, color: C.terra }}>
                    {r.initials}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="text-sm font-semibold" style={{ color: C.dark }}>{r.name}</p>
                      <p className="text-xs" style={{ color: C.muted }}>{r.date}</p>
                    </div>
                    <Stars count={r.stars} size={13} />
                    <p className="text-sm mt-2 leading-relaxed" style={{ color: 'rgba(31,31,31,0.75)' }}>{r.comment}</p>
                    <button className="mt-3 text-xs font-medium flex items-center gap-1 hover:underline" style={{ color: C.terra }}>
                      <MessageSquare size={12} /> {t('vd.reply')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {reviewStats.length > 0 && !reviewsLoading && (
          <PaginationControls
            page={reviewsPage}
            totalPages={Math.max(1, Math.ceil(reviewStats.length / REVIEWS_PAGE_SIZE))}
            onPageChange={setReviewsPage}
          />
        )}
      </div>
    )
  }

  function renderStats() {
    const currentPlan = planInForce
    const isPro     = currentPlan === 'pro' || currentPlan === 'premium'
    const isPremium = currentPlan === 'premium'

    // ── Computed values ──────────────────────────────────────────────────────────
    const popularDishes  = menuItems.filter(d => d.is_popular)
    const topDishes      = popularDishes.length > 0 ? popularDishes : menuItems.slice(0, 5)
    const avgMenuPrice   = menuItems.length > 0 ? Math.round(menuItems.reduce((s, m) => s + Number(m.price || 0), 0) / menuItems.length) : null
    const priceMin       = menuItems.length > 0 ? Math.min(...menuItems.map(m => Number(m.price || 0))) : null
    const priceMax       = menuItems.length > 0 ? Math.max(...menuItems.map(m => Number(m.price || 0))) : null
    const menuWithImage  = menuItems.filter(m => m.image_url).length
    const menuWithDesc   = menuItems.filter(m => m.description && m.description.trim().length > 5).length
    const menuImgPct     = menuItems.length > 0 ? Math.round(menuWithImage / menuItems.length * 100) : 0
    const menuDescPct    = menuItems.length > 0 ? Math.round(menuWithDesc / menuItems.length * 100) : 0
    const prepWindows    = menuItems.map(m => prepWindow(m.prep_time_min, m.prep_time_max)).filter((w): w is NonNullable<typeof w> => w !== null)
    const prepTimeLabel  = prepWindows.length > 0
      ? t('rd.prep_value', { min: Math.min(...prepWindows.map(w => w.min)), max: Math.max(...prepWindows.map(w => w.max)) })
      : null

    const nowD            = new Date()
    const thisMonthStart  = new Date(nowD.getFullYear(), nowD.getMonth(), 1).getTime()
    const lastMonthStartT = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1).getTime()
    const reviewsThisMonthCount = reviewStats.filter(r => new Date(r.created_at).getTime() >= thisMonthStart).length
    const reviewsLastMonthCount = reviewStats.filter(r => { const t = new Date(r.created_at).getTime(); return t >= lastMonthStartT && t < thisMonthStart }).length
    const recentAvg      = reviewStats.length >= 5 ? (reviewStats.slice(0, 5).reduce((s, r) => s + r.rating, 0) / 5).toFixed(1) : null
    const recentVsGlobal = recentAvg && avgRating ? Number((Number(recentAvg) - Number(avgRating)).toFixed(1)) : null
    const pctPositive    = reviewStats.length > 0 ? Math.round(reviewStats.filter(r => r.rating >= 4).length / reviewStats.length * 100) : 0
    const pctNeutral     = reviewStats.length > 0 ? Math.round(reviewStats.filter(r => r.rating === 3).length / reviewStats.length * 100) : 0
    const pctNegative    = reviewStats.length > 0 ? Math.round(reviewStats.filter(r => r.rating <= 2).length / reviewStats.length * 100) : 0
    const reviewsWithCommentCount = reviewStats.filter(r => r.text && r.text.trim().length > 0).length

    const satisfactionRate = reviewStats.length > 0 ? Math.round(reviewStats.filter(r => r.rating >= 4).length / reviewStats.length * 100) : null
    const engagementRate   = viewsThisMonth > 0 ? ((likesCount / viewsThisMonth) * 100).toFixed(1) : null
    const topDayIdx        = reviewsByDay.indexOf(Math.max(...reviewsByDay))
    const viewsMoMPct      = viewsLastMonth > 0 ? Math.round((viewsThisMonth - viewsLastMonth) / viewsLastMonth * 100) : null
    const loyaltyRate      = viewsAllTime > 0 ? ((likesCount / viewsAllTime) * 100).toFixed(1) : null

    const categorySummary = menuCategories.map(cat => {
      const items = menuItems.filter(m => m.category === cat)
      return { cat, count: items.length, avg: items.length > 0 ? Math.round(items.reduce((s, m) => s + Number(m.price || 0), 0) / items.length) : 0 }
    })
    const priceBrackets = [
      { label: '< 50 MAD',    count: menuItems.filter(m => Number(m.price) < 50).length },
      { label: '50–100 MAD',  count: menuItems.filter(m => Number(m.price) >= 50  && Number(m.price) < 100).length },
      { label: '100–200 MAD', count: menuItems.filter(m => Number(m.price) >= 100 && Number(m.price) < 200).length },
      { label: '> 200 MAD',   count: menuItems.filter(m => Number(m.price) >= 200).length },
    ].filter(b => b.count > 0)
    const maxBracket = Math.max(...priceBrackets.map(b => b.count), 1)

    const sixMonthsLabels = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(nowD.getFullYear(), nowD.getMonth() - 5 + i, 1)
      return { label: d.toLocaleDateString(dateLocale(), { month: 'short' }), year: d.getFullYear(), month: d.getMonth() }
    })
    const viewsByMonth    = sixMonthsLabels.map((_, i) => viewsMonthlyRaw[i] ?? 0)
    const maxMonthViews   = Math.max(...viewsByMonth, 1)

    const revenueEstimate = avgMenuPrice && (ordersCount > 0 || reviewStats.length > 0)
      ? (avgMenuPrice * (ordersCount || reviewStats.length)).toLocaleString(dateLocale())
      : null

    const DAY_LABELS = [t('w.vendorDashboard.k56'),t('w.vendorDashboard.k57'),t('w.vendorDashboard.k58'),t('w.vendorDashboard.k59'),t('w.vendorDashboard.k60'),t('w.vendorDashboard.k61'),t('w.vendorDashboard.k62')]

    // ── Helpers locaux ───────────────────────────────────────────────────────────
    const kpiCard = (title: any, value: any, sub: any, accent = false) => (
      <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
        <p className="t-h2" style={{ color: accent ? C.terra : C.dark }}>{value}</p>
        <p className="text-xs font-medium mt-0.5" style={{ color: C.dark }}>{title}</p>
        {sub && <p className="text-xs mt-0.5" style={{ color: C.muted }}>{sub}</p>}
      </div>
    )

    // Overlay de verrouillage : floute le contenu + affiche un CTA upgrade
    function locked(plan: any, children: any) {
      const isLocked = plan === 'pro' ? !isPro : !isPremium
      if (!isLocked) return children
      const planName = plan === 'pro' ? 'Pro' : 'Premium'
      const PlanIcon = plan === 'pro' ? Sparkles : Crown
      const iconBg   = plan === 'pro' ? 'rgba(139,92,246,0.12)' : `rgba(168,72,28,0.12)`
      const iconCol  = plan === 'pro' ? '#7c3aed' : C.terra
      const btnStyle = plan === 'pro'
        ? { backgroundColor: '#7c3aed', color: '#fff' }
        : { backgroundColor: C.terra, color: C.creamLight }
      return (
        <div className="relative rounded-2xl overflow-hidden">
          <div className="blur-sm pointer-events-none select-none opacity-50">{children}</div>
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl px-6 text-center"
            style={{ background: 'rgba(234,229,217,0.88)', backdropFilter: 'blur(3px)' }}>
            <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3"
              style={{ backgroundColor: iconBg }}>
              <PlanIcon size={22} style={{ color: iconCol }} />
            </div>
            <p className="font-serif font-bold text-base mb-1" style={{ color: C.dark }}>
              {t('vd.stats_locked_title', { plan: planName })}
            </p>
            <p className="text-xs max-w-xs mb-4" style={{ color: C.muted }}>
              <Trans i18nKey="vd.stats_locked_sub" values={{ plan: planName }} components={{ strong: <strong /> }} />
            </p>
            <button onClick={() => setActiveSection('abonnement')}
              className="px-5 py-2 rounded-full text-sm font-semibold transition-all"
              style={btnStyle}>
              {t('vd.see_offers_btn')}
            </button>
          </div>
        </div>
      )
    }

    // Séparateur de section
    function tier(label: any, icon: any, color: any, isUnlocked: any) {
      return (
        <div className="flex items-center gap-2 pt-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest flex-shrink-0"
            style={{ color: isUnlocked ? color : C.muted }}>
            {icon} {label}
          </div>
          <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }} />
          {!isUnlocked && (
            <span className="text-xs px-2 py-0.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: `${color}18`, color }}>
              {t('vd.locked')}
            </span>
          )}
        </div>
      )
    }

    return (
      <div className="space-y-6">

        {/* Header + badge plan */}
        <div className="flex items-start justify-between flex-wrap gap-3">
          <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.stats_title')}</h1>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={isPremium
              ? { backgroundColor: 'rgba(168,72,28,0.12)', color: C.terra,  border: `1px solid rgba(168,72,28,0.25)` }
              : isPro
              ? { backgroundColor: 'rgba(139,92,246,0.10)', color: '#7c3aed', border: '1px solid rgba(139,92,246,0.20)' }
              : { backgroundColor: 'rgba(80,70,64,0.08)',   color: C.muted,  border: '1px solid rgba(80,70,64,0.15)' }}>
            {isPremium ? <Crown size={12} /> : isPro ? <Sparkles size={12} /> : <Zap size={12} />}
            {isPremium ? 'Premium' : isPro ? 'Pro' : t('vd.plan_free_label')}
          </div>
        </div>

        {/* ─── TIER 1 : Gratuit ────────────────────────────── */}
        {tier(t('vd.all_plans'), <Zap size={11} />, C.muted, true)}

        {/* KPIs principaux — ligne 1 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCard(t('vd.avg_rating_stat'),    avgRating ?? '—',       `sur ${reviewStats.length} avis`)}
          {kpiCard(t('vd.reviews_this_month'),    reviewsThisMonthCount,  reviewsLastMonthCount > 0 ? t('w.tpl.last_month', { count: reviewsLastMonthCount }) : t('w.vendorDashboard.k65'))}
          {kpiCard(t('vd.dishes_count'),   menuItems.length,       t('w.tpl.categories', { count: menuCategories.length }))}
          {kpiCard(t('vd.popular_dishes'), popularDishes.length,  t('w.vendorDashboard.k66'))}
        </div>

        {/* KPIs menu — ligne 2 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCard(t('vd.price_min'),   priceMin != null ? `${priceMin} MAD` : '—', t('w.vendorDashboard.k67'))}
          {kpiCard(t('vd.price_max'),   priceMax != null ? `${priceMax} MAD` : '—', t('w.vendorDashboard.k68'))}
          {kpiCard(t('vd.photos_pct'),   menuItems.length > 0 ? `${menuImgPct}%` : '—', t('w.tpl.with_image', { done: menuWithImage, total: menuItems.length }))}
          {kpiCard(t('vd.prep_time_avg'), prepTimeLabel ?? '—', prepTimeLabel ? `${prepWindows.length}/${menuItems.length} plats` : t('w.vendorDashboard.k69'))}</div>

        <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
          <h3 className="text-sm font-semibold mb-1" style={{ color: C.dark }}>{t('vd.reviews_by_day_stat')}</h3>
          <p className="text-xs mb-4" style={{ color: C.muted }}>{t('vd.last_30_days')}</p>
          {reviewStats.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-sm" style={{ color: 'rgba(80,70,64,0.30)' }}>{t('vd.no_reviews_received')}</div>
          ) : (
            <>
              <svg viewBox="0 0 560 120" className="w-full" style={{ height: 120 }}>
                <defs>
                  <linearGradient id="vendorLineGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={C.terra} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={C.terra} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon points={`20,100 ${svgPolyline(reviewsByDay)} 540,100`} fill="url(#vendorLineGrad)" />
                <polyline points={svgPolyline(reviewsByDay)} fill="none" stroke={C.terra} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                {reviewsByDay.map((v, i) => {
                  const maxV = Math.max(...reviewsByDay, 1)
                  const x = 20 + i * ((560 - 40) / 6)
                  const y = 20 + (1 - v / maxV) * 80
                  return <circle key={i} cx={x} cy={y} r="4" fill={C.terra} />
                })}
              </svg>
              <div className="flex justify-between mt-1">
                {WEEK_DAYS.map(d => <span key={d} className="text-xs" style={{ color: C.muted }}>{d}</span>)}
              </div>
            </>
          )}
        </div>

        <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: C.dark }}>{t('vd.notes_distribution')}</h3>
          {reviewStats.length === 0 ? (
            <p className="text-sm text-center py-4" style={{ color: C.muted }}>{t('vd.no_reviews_yet')}</p>
          ) : (
            <div className="space-y-2">
              {starDist.map(({ stars, count, pct }) => (
                <div key={stars} className="flex items-center gap-3">
                  <span className="text-xs font-medium w-8 text-right flex-shrink-0" style={{ color: C.dark }}>{stars}★</span>
                  <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }}>
                    <div className="h-2 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: C.terra }} />
                  </div>
                  <span className="text-xs w-12 flex-shrink-0" style={{ color: C.muted }}>{count} {t('w.vendorDashboard.k70')}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sentiment breakdown */}
        {reviewStats.length > 0 && (
          <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
            <h3 className="text-sm font-semibold mb-4" style={{ color: C.dark }}>{t('vd.sentiment')}</h3>
            <div className="flex gap-2 mb-3">
              {[
                { label: t('vd.positive'), pct: pctPositive, color: '#16a34a', bg: 'rgba(34,197,94,0.10)' },
                { label: t('vd.neutral'),  pct: pctNeutral,  color: C.terra,   bg: 'rgba(168,72,28,0.10)' },
                { label: t('vd.negative'), pct: pctNegative, color: '#dc2626', bg: 'rgba(239,68,68,0.10)' },
              ].map(({ label, pct, color, bg }) => (
                <div key={label} className="flex-1 rounded-xl p-3 text-center" style={{ backgroundColor: bg }}>
                  <p className="t-h3" style={{ color }}>{pct}%</p>
                  <p className="text-xs mt-0.5" style={{ color }}>{label}</p>
                </div>
              ))}
            </div>
            <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5">
              {pctPositive > 0 && <div style={{ width: `${pctPositive}%`, backgroundColor: '#16a34a' }} />}
              {pctNeutral  > 0 && <div style={{ width: `${pctNeutral}%`,  backgroundColor: C.terra }} />}
              {pctNegative > 0 && <div style={{ width: `${pctNegative}%`, backgroundColor: '#dc2626' }} />}
            </div>
            <p className="text-xs mt-2 text-right" style={{ color: C.muted }}>
              {t('vd.with_comment', { count: `${reviewsWithCommentCount}/${reviewStats.length}` })}
            </p>
          </div>
        )}

        {/* Tendance récente */}
        {recentAvg && (
          <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
            <h3 className="text-sm font-semibold mb-3" style={{ color: C.dark }}>{t('vd.recent_trend')}</h3>
            <div className="flex items-center gap-5">
              <div className="text-center">
                <p className="t-h2" style={{ color: C.dark }}>{recentAvg}★</p>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.last_5_reviews')}</p>
              </div>
              <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }} />
              <div className="text-center">
                <p className="t-h2" style={{ color: C.muted }}>{avgRating}★</p>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.global_avg')}</p>
              </div>
              {recentVsGlobal !== null && (
                <>
                  <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }} />
                  <div className="text-center">
                    <p className="t-h3" style={{ color: recentVsGlobal >= 0 ? '#16a34a' : '#dc2626' }}>
                      {recentVsGlobal >= 0 ? '+' : ''}{recentVsGlobal}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.evolution')}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ─── TIER 2 : Pro ────────────────────────────────── */}
        {tier(t('vd.advanced_stats'), <Sparkles size={11} />, '#7c3aed', isPro)}

        {locked('pro', (
          <div className="space-y-4">
            {/* Vues — 4 KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <p className="t-h2" style={{ color: C.dark }}>{viewsThisMonth}</p>
                <p className="text-xs font-medium mt-0.5" style={{ color: C.dark }}>{t('vd.views_this_month_stat')}</p>
                {viewsMoMPct !== null && (
                  <p className="text-xs mt-0.5 font-semibold" style={{ color: viewsMoMPct >= 0 ? '#16a34a' : '#dc2626' }}>
                    {viewsMoMPct >= 0 ? '▲' : '▼'} {Math.abs(viewsMoMPct)}{t('w.vendorDashboard.k71')}
                  </p>
                )}
              </div>
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <p className="t-h2" style={{ color: C.dark }}>{viewsLastMonth}</p>
                <p className="text-xs font-medium mt-0.5" style={{ color: C.dark }}>{t('vd.views_last_month')}</p>
              </div>
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <p className="t-h2" style={{ color: C.dark }}>{viewsAllTime}</p>
                <p className="text-xs font-medium mt-0.5" style={{ color: C.dark }}>{t('vd.views_all_time')}</p>
                <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.since_start')}</p>
              </div>
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <p className="t-h2" style={{ color: C.dark }}>{likesCount}</p>
                <p className="text-xs font-medium mt-0.5" style={{ color: C.dark }}>{t('vd.favorites')}</p>
                {loyaltyRate && <p className="text-xs mt-0.5" style={{ color: C.muted }}>{loyaltyRate}{t('w.vendorDashboard.k72')}</p>}
              </div>
            </div>

            {/* Engagement + Satisfaction */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                  <Eye size={14} style={{ color: C.terra }} /> {t('vd.engagement')}
                </h3>
                <div className="space-y-3">
                  {[
                    { label: t('w.vendorDashboard.k73'), value: engagementRate ? `${engagementRate}%` : '—', sub: t('w.vendorDashboard.k74') },
                    { label: t('w.vendorDashboard.k75'), value: loyaltyRate ? `${loyaltyRate}%` : '—', sub: t('w.vendorDashboard.k76') },
                    { label: t('w.vendorDashboard.k77'), value: `${reviewsWithCommentCount}/${reviewStats.length}`, sub: reviewStats.length > 0 ? t('w.tpl.written_pct', { pct: Math.round(reviewsWithCommentCount / reviewStats.length * 100) }) : '' },
                  ].map(({ label, value, sub }) => (
                    <div key={label} className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-medium" style={{ color: C.dark }}>{label}</p>
                        {sub && <p className="text-xs" style={{ color: C.muted }}>{sub}</p>}
                      </div>
                      <p className="text-sm font-bold flex-shrink-0 ml-3" style={{ color: C.terra }}>{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                  <Star size={14} style={{ color: C.terra }} /> {t('vd.satisfaction')}
                </h3>
                {reviewStats.length === 0 ? (
                  <p className="text-sm" style={{ color: C.muted }}>{t('vd.no_reviews_yet_short')}</p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full flex items-center justify-center flex-shrink-0 font-serif font-bold text-lg"
                        style={{
                          backgroundColor: (satisfactionRate ?? 0) >= 80 ? 'rgba(34,197,94,0.12)' : 'rgba(168,72,28,0.12)',
                          color: (satisfactionRate ?? 0) >= 80 ? '#16a34a' : C.terra,
                          border: `2px solid ${(satisfactionRate ?? 0) >= 80 ? 'rgba(34,197,94,0.30)' : 'rgba(168,72,28,0.30)'}`,
                        }}>
                        {satisfactionRate ?? 0}%
                      </div>
                      <div>
                        <p className="text-sm font-semibold" style={{ color: C.dark }}>{t('vd.satisfaction_rate')}</p>
                        <p className="text-xs mt-1 font-semibold"
                          style={{ color: (satisfactionRate ?? 0) >= 80 ? '#16a34a' : (satisfactionRate ?? 0) >= 60 ? C.terra : '#dc2626' }}>
                          {(satisfactionRate ?? 0) >= 80 ? t('vd.excellent') : (satisfactionRate ?? 0) >= 60 ? t('vd.correct') : t('vd.to_improve')}
                        </p>
                      </div>
                    </div>
                    <div className="pt-3 border-t space-y-1.5" style={{ borderColor: '#e8dfd2' }}>
                      <div className="flex justify-between text-xs">
                        <span style={{ color: C.muted }}>{t('vd.best_day')}</span>
                        <span className="font-semibold" style={{ color: C.dark }}>
                          {reviewsByDay.every(v => v === 0) ? '—' : `${DAY_LABELS[topDayIdx]} (${reviewsByDay[topDayIdx]} avis)`}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
<span style={{ color: C.muted }}>{t('vd.reviews_this_month_short')}</span>
                        <span className="font-semibold" style={{ color: C.dark }}>
                          {reviewsThisMonthCount}
                          {reviewsLastMonthCount > 0 && (
                            <span style={{ color: reviewsThisMonthCount >= reviewsLastMonthCount ? '#16a34a' : '#dc2626' }}>
                              {' '}({reviewsThisMonthCount >= reviewsLastMonthCount ? '+' : ''}{reviewsThisMonthCount - reviewsLastMonthCount} {t('w.vendorDashboard.k78')}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Top plats */}
            <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
              <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                <Utensils size={14} style={{ color: C.terra }} />
                {popularDishes.length > 0 ? t('vd.popular_dishes_title') : t('vd.top5_title')}
              </h3>
              {topDishes.length === 0 ? (
                <p className="text-sm text-center py-4" style={{ color: C.muted }}>{t('vd.no_dishes_added')}</p>
              ) : (
                <div className="space-y-3">
                  {topDishes.slice(0, 5).map((p, i) => (
                    <div key={p.id} className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: i === 0 ? C.terra : '#e8dfd2', color: i === 0 ? C.creamLight : C.muted }}>
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-sm mb-0.5">
                          <span className="font-medium truncate" style={{ color: C.dark }}>{p.name}</span>
                          <span className="font-semibold ml-2 flex-shrink-0" style={{ color: C.terraDark }}>{Number(p.price).toFixed(0)} MAD</span>
                        </div>
                        <p className="text-xs" style={{ color: C.muted }}>{p.category}{p.prep_time_max != null ? ` · ${t('rd.prep_value', { min: p.prep_time_min, max: p.prep_time_max })}` : ''}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* ─── TIER 3 : Premium ────────────────────────────── */}
        {tier(t('vd.premium_analytics'), <Crown size={11} />, C.terra, isPremium)}

        {locked('premium', (
          <div className="space-y-4">

            {/* Revenus + Commandes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                  <TrendingUp size={14} style={{ color: C.terra }} /> {t('vd.revenue_orders')}
                </h3>
                <div className="space-y-3">
                  <div>
                    <p className="t-h2" style={{ color: C.dark }}>
                      {revenueEstimate ? `${revenueEstimate} MAD` : '—'}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.total_revenue_est')}</p>
                  </div>
                  <div className="pt-3 border-t space-y-2" style={{ borderColor: '#e8dfd2' }}>
                    {[
                      { label: t('w.vendorDashboard.k79'), value: ordersCount },
                      { label: t('w.vendorDashboard.k80'),     value: avgMenuPrice ? `${avgMenuPrice} MAD` : '—' },
                      { label: t('w.vendorDashboard.k81'),          value: priceMin != null ? `${priceMin} – ${priceMax} MAD` : '—' },
                      { label: t('w.vendorDashboard.k82'),      value: reviewStats.length },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex justify-between text-sm">
                        <span style={{ color: C.muted }}>{label}</span>
                        <span className="font-semibold" style={{ color: C.dark }}>{value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs italic" style={{ color: C.muted }}>
                    {t('vd.revenue_note')}
                  </p>
                </div>
              </div>

              {/* Répartition catégories */}
              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                  <BarChart2 size={14} style={{ color: C.terra }} /> {t('vd.category_breakdown')}
                </h3>
                {categorySummary.length === 0 ? (
                  <p className="text-sm" style={{ color: C.muted }}>{t('vd.no_dishes_menu')}</p>
                ) : (
                  <div className="space-y-2.5">
                    {categorySummary.map(({ cat, count, avg }) => (
                      <div key={cat}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium truncate" style={{ color: C.dark }}>{cat}</span>
                          <span style={{ color: C.muted }}>{count} {t('w.vendorDashboard.k83')}{count !== 1 ? 's' : ''} · {avg} {t('w.vendorDashboard.k84')}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }}>
                          <div className="h-1.5 rounded-full" style={{ width: `${Math.round((count / menuItems.length) * 100)}%`, backgroundColor: C.terra }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Graphe vues 6 mois */}
            <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
              <h3 className="text-sm font-semibold mb-1" style={{ color: C.dark }}>{t('vd.views_6months')}</h3>
              <p className="text-xs mb-4" style={{ color: C.muted }}>{t('vd.views_by_month')}</p>
              {viewsAllTime === 0 ? (
                <div className="h-24 flex items-center justify-center text-sm" style={{ color: 'rgba(80,70,64,0.30)' }}>{t('vd.no_views')}</div>
              ) : (
                <div className="flex items-end gap-2 h-28">
                  {viewsByMonth.map((v, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      {v > 0 && <span className="text-xs" style={{ color: C.muted }}>{v}</span>}
                      <div className="w-full rounded-t-md transition-all"
                        style={{ height: `${Math.max((v / maxMonthViews) * 84, v > 0 ? 4 : 0)}px`, backgroundColor: i === viewsByMonth.length - 1 ? C.terra : C.bronze, opacity: 0.75 + (i / viewsByMonth.length) * 0.25 }} />
                      <span className="text-xs" style={{ color: C.muted }}>{sixMonthsLabels[i].label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Distribution prix + Tunnel */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {priceBrackets.length > 0 && (
                <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                  <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                    <BarChart2 size={14} style={{ color: C.terra }} /> {t('vd.price_dist')}
                  </h3>
                  <div className="space-y-2.5">
                    {priceBrackets.map(({ label, count }) => (
                      <div key={label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span style={{ color: C.dark }}>{label}</span>
                          <span style={{ color: C.muted }}>{count} {t('w.vendorDashboard.k83')}{count !== 1 ? 's' : ''}</span>
                        </div>
                        <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(80,70,64,0.12)' }}>
                          <div className="h-2 rounded-full" style={{ width: `${Math.round((count / maxBracket) * 100)}%`, backgroundColor: C.terra }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-[22px] p-5" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: C.dark }}>
                  <TrendingUp size={14} style={{ color: C.terra }} /> {t('vd.conversion')}
                </h3>
                <div className="flex items-end gap-3">
                  {[
                    { label: t('w.vendorDashboard.k85'),    value: viewsAllTime,    pct: 100,                                                                           color: C.terra },
                    { label: t('w.vendorDashboard.k86'), value: viewsThisMonth,  pct: viewsAllTime > 0 ? Math.round(viewsThisMonth / viewsAllTime * 100) : 0,        color: C.bronze },
                    { label: t('w.vendorDashboard.k87'), value: likesCount,      pct: viewsAllTime > 0 ? Math.round(likesCount / viewsAllTime * 100) : 0,            color: '#7c3aed' },
                    { label: t('w.vendorDashboard.k88'),    value: reviewStats.length,  pct: viewsAllTime > 0 ? Math.round(reviewStats.length / viewsAllTime * 100) : 0,        color: C.muted },
                  ].map(({ label, value, pct, color }, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                      <p className="text-xs font-medium text-center" style={{ color: C.muted }}>{label}</p>
                      <div className="w-full flex items-end justify-center" style={{ height: 64 }}>
                        <div className="w-full rounded-t-lg" style={{ height: `${Math.max(pct, 4)}%`, backgroundColor: color, opacity: 0.85 }} />
                      </div>
                      <p className="text-base font-serif font-bold leading-none" style={{ color: C.dark }}>{value}</p>
                      <p className="text-xs" style={{ color: C.muted }}>{pct}%</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        ))}

      </div>
    )
  }

  function getNotifIcon(type: any) {
    switch (type) {
      case 'order': return { icon: Package, color: 'text-blue-500' }
      case 'message': return { icon: MessageCircle, color: 'text-green-500' }
      case 'review': return { icon: Star, color: 'text-yellow-500' }
      case 'order_status': return { icon: CheckCircle, color: 'text-purple-500' }
      default: return { icon: Bell, color: 'text-[#a8481c]' }
    }
  }

  function renderNotifs() {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.notifs_title')}</h1>
          <div className="flex items-center gap-4">
            {unreadCount > 0 && (
              <button onClick={markAllNotifsRead}
                className="text-xs font-medium hover:underline" style={{ color: C.terra }}>
                {t('vd.mark_all_read')}
              </button>
            )}
            {vendorNotifs.length > 0 && (
              <button onClick={deleteAllNotifs}
                className="text-xs font-medium hover:underline text-red-500">
                {t('vd.delete_all_notifs')}
              </button>
            )}
          </div>
        </div>

        {notifsLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} className="rounded-[22px] p-4 flex items-start gap-3 animate-pulse" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <div className="w-9 h-9 rounded-full flex-shrink-0" style={{ backgroundColor: 'rgba(80,70,64,0.09)' }} />
                <div className="flex-1 space-y-2">
                  <div className="w-2/3 h-4 rounded" style={{ backgroundColor: 'rgba(80,70,64,0.09)' }} />
                  <div className="w-1/3 h-3 rounded" style={{ backgroundColor: 'rgba(80,70,64,0.09)' }} />
                </div>
              </div>
            ))}
          </div>
        ) : vendorNotifs.length === 0 ? (
          <div className="rounded-[22px] p-8 text-center" style={{ backgroundColor: C.creamLight, border: '1px solid #e8dfd2' }}>
            <Bell size={40} className="mx-auto mb-3" style={{ color: 'rgba(80,70,64,0.20)' }} />
            <p className="text-sm" style={{ color: C.muted }}>{t('vd.no_notifs')}</p>
            <p className="text-xs mt-1" style={{ color: C.muted }}>{t('vd.no_notifs_sub')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {vendorNotifs.map(n => {
              const { icon: NIcon, color } = getNotifIcon(n.type)
              return (
                <div key={n.id} className="rounded-[22px] p-4 flex items-start gap-3 transition-all"
                  style={{
                    backgroundColor: C.creamLight,
                    border: `1px solid ${n.is_read ? '#e8dfd2' : 'rgba(168,72,28,0.30)'}`,
                    opacity: n.is_read ? 0.7 : 1,
                  }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: n.is_read ? 'rgba(80,70,64,0.08)' : 'rgba(168,72,28,0.10)' }}>
                    <NIcon size={16} className={color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    {n.title && <p className="text-sm font-semibold" style={{ color: C.dark }}>{n.title}</p>}
                    <p className="text-sm" style={{ color: n.is_read ? C.muted : C.dark, fontWeight: n.is_read ? 400 : 500 }}>{n.body || n.message || '—'}</p>
                    <p className="text-xs mt-0.5" style={{ color: C.muted }}>{timeAgo(n.created_at, t)}</p>
                  </div>
                  {!n.is_read && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: C.terra }} />
                      <button onClick={() => markRead(n.id)} className="text-xs hover:underline whitespace-nowrap" style={{ color: C.muted }}>{t('vd.mark_read')}</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {!notifsLoading && notifsHasMore && (
          <div className="text-center">
            <button onClick={loadMoreNotifs} disabled={notifsLoadingMore}
              className="text-sm font-semibold px-4 py-2 rounded-full disabled:opacity-50 transition-colors"
              style={{ color: C.terra, border: `1px solid rgba(168,72,28,0.30)` }}>
              {notifsLoadingMore ? t('common.loading') : t('vd.load_more_notifs')}
            </button>
          </div>
        )}
      </div>
    )
  }

  function renderMessages() {
    const isFreeMsg = planInForce === 'free'
    if (isFreeMsg) {
      return (
        <div className="space-y-6">
          <h1 className="t-h2 flex items-center gap-2" style={{ color: C.dark }}>
            <MessageCircle size={24} style={{ color: C.terra }} /> {t('vd.messages_title')}
          </h1>
          <div className="rounded-2xl p-10 text-center"
            style={{ backgroundColor: C.creamLight, border: '2px solid rgba(124,58,237,0.18)' }}>
            <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
              style={{ backgroundColor: 'rgba(124,58,237,0.10)' }}>
              <Lock size={24} style={{ color: '#7c3aed' }} />
            </div>
            <p className="font-serif font-bold text-lg mb-2" style={{ color: C.dark }}>{t('vd.messages_pro')}</p>
            <p className="text-sm max-w-sm mx-auto mb-6" style={{ color: C.muted }}>
              <Trans i18nKey="vd.messages_pro_desc" components={{ strong: <strong /> }} />
            </p>
            <button onClick={() => setActiveSection('abonnement')}
              className="px-6 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2"
              style={{ backgroundColor: '#7c3aed', color: '#fff' }}>
              <Sparkles size={14} /> {t('vd.discover_pro')}
            </button>
          </div>
        </div>
      )
    }
    return (
      <div className="space-y-6">
        <h1 className="t-h2 flex items-center gap-2" style={{ color: C.dark }}>
          <MessageCircle size={24} style={{ color: C.terra }} /> {t('vd.messages_title')}
        </h1>
        <MessagingPanel heightClass="h-[calc(100vh-260px)] min-h-[500px]" />
      </div>
    )
  }

  function renderSubscription() {
    const currentPlan = planInForce
    const TIER_ORDER = ['free', 'pro', 'premium']
    const s = planSettings || {}
    const num = (v: any, d: number) => (v == null || v === '' ? d : Number(v))
    const pct: Record<string, number> = {
      free: num(s.plan_commission_free_pct, 12),
      pro: num(s.plan_commission_pro_pct, 8),
      premium: num(s.plan_commission_premium_pct, 5),
    }
    const prices: Record<string, { month: number; year: number }> = {
      pro: { month: num(s.plan_price_pro, 249), year: num(s.plan_price_pro_year, 2490) },
      premium: { month: num(s.plan_price_premium, 549), year: num(s.plan_price_premium_year, 5490) },
    }
    const maxDrivers = num(s.plan_pro_max_own_drivers, 3)
    const trialDays = num(s.plan_trial_days, 30)
    const yearly = billingPeriod === 'year'
    const onTrial = currentPlan !== 'free' && subscription?.status === 'trial'
    const lapsed = currentPlan === 'free' && !!subscription?.plan && subscription.plan !== 'free'
    const trialAhead = currentPlan === 'free' && !subscription?.trial_used_at && trialDays > 0 && !restaurant?.is_verified
    const daysRemaining = currentPlan !== 'free' && subscription?.expires_at
      ? Math.max(0, Math.ceil((new Date(subscription.expires_at).getTime() - Date.now()) / 86400000))
      : null
    const fmt = (n: number) => n.toLocaleString(dateLocale())
    const planName = (id: string) => id === 'free' ? t('vd.plan_free') : id === 'pro' ? 'Pro' : 'Premium'

    const plans = [
      {
        id: 'free',
        name: t('vd.plan_free'),
        price: '0',
        period: t('vd.plans.per_month'),
        icon: Zap,
        popular: false,
        accentColor: '#6b7280',
        accentBg: 'rgba(107,114,128,0.10)',
        tagline: t('vd.plan_free_tagline'),
        features: [
          t('vd.plans.free_1'),
          t('vd.plans.free_2', { n: freeMaxDishes }),
          t('vd.plans.free_3'),
          t('vd.plans.free_4'),
          t('vd.plans.free_5'),
        ],
        limits: [t('vd.plans.free_no_drivers'), t('vd.plans.free_no_messages')],
      },
      {
        id: 'pro',
        name: 'Pro',
        price: fmt(yearly ? prices.pro.year : prices.pro.month),
        period: yearly ? t('vd.plans.per_year') : t('vd.plans.per_month'),
        icon: Sparkles,
        popular: true,
        accentColor: '#7c3aed',
        accentBg: 'rgba(124,58,237,0.10)',
        tagline: t('vd.plan_pro_tagline'),
        features: [
          t('vd.plans.pro_1'),
          t('vd.plans.pro_2'),
          t('vd.plans.pro_3', { n: maxDrivers }),
          t('vd.plans.pro_4'),
          t('vd.plans.pro_5'),
          t('vd.plans.pro_6'),
          t('vd.plans.pro_7'),
        ],
        limits: [] as string[],
      },
      {
        id: 'premium',
        name: 'Premium',
        price: fmt(yearly ? prices.premium.year : prices.premium.month),
        period: yearly ? t('vd.plans.per_year') : t('vd.plans.per_month'),
        icon: Crown,
        popular: false,
        accentColor: C.terra,
        accentBg: `rgba(168,72,28,0.10)`,
        tagline: t('vd.plan_premium_tagline'),
        features: [
          t('vd.plans.premium_1'),
          t('vd.plans.premium_2'),
          t('vd.plans.premium_3'),
          t('vd.plans.premium_4'),
          t('vd.plans.premium_5'),
        ],
        limits: [] as string[],
      },
    ]

    const statusPill = onTrial
      ? { label: t('vd.plans.status_trial'), cls: 'bg-amber-50 text-amber-700 border border-amber-200' }
      : lapsed
      ? { label: t('vd.expired'), cls: 'bg-gray-100 text-gray-500 border border-gray-200' }
      : { label: t('vd.active'), cls: 'bg-green-50 text-green-600 border border-green-200' }

    return (
      <div className="space-y-6">
        <div>
          <h1 className="t-h2 flex items-center gap-2" style={{ color: C.dark }}>
            <Crown size={24} style={{ color: C.terra }} /> {t('vd.sub_title')}
          </h1>
          <p className="text-sm mt-1" style={{ color: C.muted }}>{t('vd.sub_subtitle')}</p>
        </div>

        {/* Plan actuel */}
        <div className="rounded-[22px] p-5 flex items-center justify-between flex-wrap gap-3"
          style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
          <div>
            <p className="text-sm" style={{ color: C.muted }}>{t('vd.current_plan')}</p>
            <p className="text-lg font-bold" style={{ color: C.dark }}>
              {planName(currentPlan)}
              <span className="text-sm font-normal" style={{ color: C.muted }}> · {t('vd.plans.commission_short', { pct: pct[currentPlan] })}</span>
            </p>
            {daysRemaining !== null && (
              <p className="text-xs mt-0.5" style={{ color: C.muted }}>
                {onTrial ? t('vd.plans.trial_left', { count: daysRemaining }) : t('vd.days_remaining', { count: daysRemaining })}
              </p>
            )}
            {lapsed && (
              <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.plans.lapsed', { name: planName(subscription.plan) })}</p>
            )}
          </div>
          <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${statusPill.cls}`}>{statusPill.label}</span>
        </div>

        {trialAhead && (
          <div className="rounded-[22px] p-4 flex items-start gap-3"
            style={{ backgroundColor: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.20)' }}>
            <Gift size={18} className="mt-0.5 flex-shrink-0" style={{ color: '#7c3aed' }} />
            <p className="text-sm" style={{ color: C.dark }}>{t('vd.plans.trial_ahead', { days: trialDays })}</p>
          </div>
        )}

        {/* Mensuel / annuel */}
        <div className="flex justify-center">
          <div className="inline-flex rounded-full p-1" style={{ backgroundColor: 'rgba(80,70,64,0.07)' }}>
            {(['month', 'year'] as const).map(p => (
              <button key={p} disabled={!!upgradingPlan} onClick={() => setBillingPeriod(p)}
                className="px-4 py-1.5 rounded-full text-sm font-semibold transition-colors disabled:opacity-60"
                style={billingPeriod === p ? { backgroundColor: C.creamLight, color: C.dark, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' } : { color: C.muted }}>
                {p === 'month' ? t('vd.plans.monthly') : t('vd.plans.yearly')}
              </button>
            ))}
          </div>
        </div>

        {/* Cartes des plans */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
          {plans.map(plan => {
            const PlanIcon = plan.icon
            const isCurrent = currentPlan === plan.id
            const isHigher = TIER_ORDER.indexOf(plan.id) > TIER_ORDER.indexOf(currentPlan)
            return (
              <div key={plan.id} className="relative rounded-2xl overflow-hidden flex flex-col transition-all"
                style={{
                  backgroundColor: C.creamLight,
                  border: isCurrent || plan.popular ? `2px solid ${plan.accentColor}` : '2px solid rgba(80,70,64,0.12)',
                  boxShadow: isCurrent ? `0 0 0 3px ${plan.accentColor}22` : plan.popular ? `0 4px 20px ${plan.accentColor}18` : undefined,
                }}>

                {plan.popular && (
                  <div className="text-xs font-bold text-center py-1.5 tracking-wide"
                    style={{ backgroundColor: plan.accentColor, color: '#fff' }}>
                    {t('vd.most_popular')}
                  </div>
                )}

                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: plan.accentBg }}>
                      <PlanIcon size={20} style={{ color: plan.accentColor }} />
                    </div>
                    <div>
                      <h3 className="font-serif font-bold text-base leading-tight" style={{ color: C.dark }}>{plan.name}</h3>
                      <p className="text-xs" style={{ color: C.muted }}>{plan.tagline}</p>
                    </div>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black" style={{ color: plan.accentColor }}>{plan.price}</span>
                    <span className="text-sm" style={{ color: C.muted }}>{plan.period}</span>
                  </div>
                  <p className="text-xs mt-1 mb-2 h-4" style={{ color: C.muted }}>
                    {yearly && plan.id !== 'free' ? t('vd.plans.yearly_saving') : ''}
                  </p>
                  <p className="text-sm font-semibold mb-5" style={{ color: C.dark }}>
                    {t('vd.plans.commission', { pct: pct[plan.id] })}
                  </p>

                  <ul className="space-y-2 mb-5 flex-1">
                    {plan.features.map(f => (
                      <li key={f} className="flex items-start gap-2 text-sm" style={{ color: C.dark }}>
                        <CheckCircle size={13} className="mt-0.5 flex-shrink-0" style={{ color: plan.accentColor }} />
                        <span>{f}</span>
                      </li>
                    ))}
                    {plan.limits.map(l => (
                      <li key={l} className="flex items-start gap-2 text-sm" style={{ color: C.muted }}>
                        <XIcon size={13} className="mt-0.5 flex-shrink-0" style={{ color: 'rgba(80,70,64,0.30)' }} />
                        <span>{l}</span>
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <div className="space-y-2">
                      <div className="w-full text-center py-2.5 rounded-xl text-sm font-semibold"
                        style={{ backgroundColor: `${plan.accentColor}15`, color: plan.accentColor, border: `1px solid ${plan.accentColor}30` }}>
                        {t('vd.current_plan_badge')}
                      </div>
                      {plan.id !== 'free' && (
                        <button onClick={() => startUpgrade(plan.id)} disabled={!!upgradingPlan}
                          className="w-full py-2.5 rounded-xl text-sm font-semibold border transition-opacity disabled:opacity-60"
                          style={{ backgroundColor: plan.accentColor, color: '#fff', borderColor: plan.accentColor }}>
                          {onTrial ? t('vd.plans.keep', { name: plan.name }) : t('vd.plans.renew')}
                        </button>
                      )}
                    </div>
                  ) : isHigher ? (
                    <button onClick={() => startUpgrade(plan.id)} disabled={!!upgradingPlan}
                      className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all border disabled:opacity-60"
                      style={plan.popular
                        ? { backgroundColor: plan.accentColor, color: '#fff', borderColor: plan.accentColor }
                        : { backgroundColor: 'transparent', color: C.dark, borderColor: 'rgba(80,70,64,0.20)' }}
                      onMouseEnter={e => {
                        if (plan.popular) e.currentTarget.style.opacity = '0.88'
                        else { e.currentTarget.style.borderColor = plan.accentColor; e.currentTarget.style.color = plan.accentColor }
                      }}
                      onMouseLeave={e => {
                        if (plan.popular) e.currentTarget.style.opacity = '1'
                        else { e.currentTarget.style.borderColor = 'rgba(80,70,64,0.20)'; e.currentTarget.style.color = C.dark }
                      }}>
                      {t('vd.upgrade_to', { name: plan.name })}
                    </button>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        <p className="text-xs text-center" style={{ color: C.muted }}>{t('vd.plans.cash_note')}</p>

        {paymentMsg && !upgradingPlan && (
          <div className="bg-green-50 border border-green-200 rounded-[22px] p-4 flex items-start gap-3">
            <CheckCircle size={18} className="text-green-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-green-800 font-medium">{paymentMsg}</p>
          </div>
        )}

        {upgradingPlan && (
          <div className="rounded-[22px] p-6" style={{ backgroundColor: C.creamLight, border: `2px solid ${C.terra}` }}>
            <h3 className="font-serif font-bold text-lg mb-1" style={{ color: C.dark }}>
              {t('vd.upgrade_form_title', { name: planName(upgradingPlan) })}
            </h3>
            <p className="text-sm mb-6" style={{ color: C.muted }}>
              {plans.find(p => p.id === upgradingPlan)?.price} {plans.find(p => p.id === upgradingPlan)?.period}
            </p>

            {paymentMsg && <p className="text-sm text-red-500 mb-4">{paymentMsg}</p>}

            <div className="flex gap-3">
              {preparingSubPayment || !subPaymentUrl ? (
                <button disabled
                  className="font-semibold px-6 py-2.5 rounded-full text-sm flex items-center gap-2 opacity-60"
                  style={{ backgroundColor: C.terra, color: C.creamLight }}>
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  {t('vd.sending')}
                </button>
              ) : (
                <button onClick={openSubPaymentPopup}
                  className="font-semibold px-6 py-2.5 rounded-full text-sm transition-colors flex items-center gap-2"
                  style={{ backgroundColor: C.terra, color: C.creamLight }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = C.terraLight}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = C.terra}>
                  <CheckCircle size={14} />
                  {t('w.vendorDashboard.k89')}
                </button>
              )}
              <button onClick={() => { setUpgradingPlan(null); setSubPaymentUrl(null); setPaymentMsg('') }}
                className="border border-gray-200 px-5 py-2.5 rounded-lg text-sm hover:bg-gray-50 transition-colors" style={{ color: C.muted }}>
                {t('vd.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  function renderSkeletonForSection() {
    const bg = { backgroundColor: 'rgba(80,70,64,0.09)' }
    const sk = (cls: string) => <div className={`${cls} animate-pulse`} style={bg} />
    const card = (children: React.ReactNode) => (
      <div className="rounded-[22px] p-5 space-y-3" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
        {children}
      </div>
    )

    switch (activeSection) {
      case 'restaurant':
        return (
          <div className="space-y-6">
            {sk('w-52 h-7 rounded-lg')}
            <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid #e8dfd2` }}>
              {sk('w-full h-52 rounded-none')}
              <div className="p-5 space-y-4" style={{ backgroundColor: C.creamLight }}>
                {['w-2/3', 'w-1/2', 'w-3/4', 'w-2/5'].map((w, i) => (
                  <div key={i} className="flex items-center gap-3">
                    {sk('w-5 h-5 rounded-full')}
                    {sk(`${w} h-4 rounded`)}
                  </div>
                ))}
              </div>
            </div>
            {[0, 1, 2].map(i => (
              <div key={i} className="rounded-xl overflow-hidden" style={{ border: `1px solid #e8dfd2` }}>
                {sk('w-full h-11 rounded-none')}
                <div className="p-5 space-y-3" style={{ backgroundColor: C.creamLight }}>
                  {sk('w-3/4 h-4 rounded')}
                  {sk('w-1/2 h-4 rounded')}
                </div>
              </div>
            ))}
          </div>
        )

      case 'menu':
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              {sk('w-40 h-7 rounded-lg')}
              {sk('w-36 h-9 rounded-xl')}
            </div>
            <div className="flex gap-2 flex-wrap">
              {['w-28', 'w-24', 'w-32', 'w-20'].map((w, i) => sk(`${w} h-9 rounded-lg`))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3, 4, 5].map(i => (
                <div key={i} className="rounded-xl overflow-hidden flex" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                  {sk('w-24 h-24 rounded-none flex-shrink-0')}
                  <div className="flex-1 p-4 space-y-2">
                    {sk('w-3/4 h-4 rounded')}
                    {sk('w-1/2 h-3 rounded')}
                    {sk('w-1/4 h-4 rounded')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'avis':
        return (
          <div className="space-y-5">
            {sk('w-32 h-7 rounded-lg')}
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} className="rounded-[22px] p-5 space-y-3" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <div className="flex items-center gap-3">
                  {sk('w-10 h-10 rounded-full')}
                  <div className="flex-1 space-y-1.5">
                    {sk('w-28 h-4 rounded')}
                    {sk('w-20 h-3 rounded')}
                  </div>
                  {sk('w-16 h-5 rounded-full')}
                </div>
                {sk('w-full h-3 rounded')}
                {sk('w-5/6 h-3 rounded')}
              </div>
            ))}
          </div>
        )

      case 'stats':
        return (
          <div className="space-y-6">
            {sk('w-36 h-7 rounded-lg')}
            {card(<>
              {sk('w-40 h-4 rounded')}
              {sk('w-28 h-3 rounded')}
              {sk('w-full h-28 rounded-xl')}
            </>)}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="rounded-[22px] p-5 space-y-4" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                  {sk('w-10 h-10 rounded-lg')}
                  <div className="space-y-1.5">
                    {sk('w-16 h-6 rounded')}
                    {sk('w-24 h-3 rounded')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'notifs':
        return (
          <div className="space-y-4">
            {sk('w-36 h-7 rounded-lg')}
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} className="rounded-[22px] p-4 flex items-start gap-3" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                {sk('w-9 h-9 rounded-full')}
                <div className="flex-1 space-y-1.5">
                  {sk('w-2/3 h-4 rounded')}
                  {sk('w-1/3 h-3 rounded')}
                </div>
              </div>
            ))}
          </div>
        )

      case 'abonnement':
        return (
          <div className="space-y-6">
            {sk('w-40 h-7 rounded-lg')}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[0, 1, 2].map(i => (
                <div key={i} className="rounded-2xl p-6 space-y-4" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                  {sk('w-24 h-5 rounded')}
                  {sk('w-16 h-8 rounded')}
                  {[0, 1, 2, 3].map(j => (
                    <div key={j} className="flex items-center gap-2">
                      {sk('w-4 h-4 rounded-full')}
                      {sk('w-3/4 h-3.5 rounded')}
                    </div>
                  ))}
                  {sk('w-full h-10 rounded-xl')}
                </div>
              ))}
            </div>
          </div>
        )

      case 'commandes':
      case 'messages':
        return (
          <div className="space-y-4">
            {sk('w-40 h-7 rounded-lg')}
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="rounded-[22px] p-4 space-y-3" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                <div className="flex items-center justify-between">
                  {sk('w-1/3 h-4 rounded')}
                  {sk('w-20 h-6 rounded-full')}
                </div>
                {sk('w-2/3 h-3 rounded')}
              </div>
            ))}
          </div>
        )

      default: // apercu
        return (
          <div className="space-y-6">
            <div className="space-y-2">
              {sk('w-56 h-7 rounded-lg')}
              {sk('w-40 h-4 rounded')}
            </div>
            {card(
              <div className="flex items-center gap-4 flex-wrap">
                {sk('w-10 h-10 rounded-lg')}
                <div className="flex-1 space-y-2">
                  {sk('w-36 h-3 rounded')}
                  {sk('w-56 h-4 rounded')}
                </div>
                {sk('w-40 h-9 rounded-xl')}
              </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="rounded-[22px] p-5 space-y-4" style={{ backgroundColor: C.creamLight, border: `1px solid #e8dfd2` }}>
                  {sk('w-10 h-10 rounded-lg')}
                  <div className="space-y-1.5">
                    {sk('w-16 h-6 rounded')}
                    {sk('w-24 h-3 rounded')}
                  </div>
                </div>
              ))}
            </div>
            {card(<>
              {sk('w-40 h-4 rounded')}
              {sk('w-28 h-3 rounded')}
              <div className="flex items-end gap-2 h-32 pt-2">
                {[60, 30, 80, 45, 70, 90, 40].map((h, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full rounded-t-md animate-pulse" style={{ height: `${h}%`, ...bg }} />
                    {sk('w-5 h-2.5 rounded')}
                  </div>
                ))}
              </div>
            </>)}
            {card(<>
              {sk('w-32 h-4 rounded')}
              {['w-3/4', 'w-1/2', 'w-2/3', 'w-3/5'].map((w, i) => (
                <div key={i} className="flex items-start gap-3">
                  {sk('w-8 h-8 rounded-full')}
                  <div className="flex-1 space-y-1.5">
                    {sk(`${w} h-3.5 rounded`)}
                    {sk('w-1/3 h-2.5 rounded')}
                  </div>
                </div>
              ))}
            </>)}
          </div>
        )
    }
  }

  function renderDrivers() {
    if (!restaurant) return null
    return <VendorDrivers restaurantId={restaurant.id} />
  }

  async function reloadWallet() {
    if (!restaurant?.id) return
    setWalletLoading(true)
    const [{ data: w }, { data: tx }, { data: wd }] = await Promise.all([
      (supabase.from('restaurant_wallets') as any).select('*').eq('restaurant_id', restaurant.id).maybeSingle(),
      (supabase.from('wallet_transactions') as any).select('*').eq('restaurant_id', restaurant.id).order('created_at', { ascending: false }).limit(50),
      (supabase.from('withdrawals') as any).select('*').eq('restaurant_id', restaurant.id).order('created_at', { ascending: false }).limit(50),
    ])
    setWallet(w || null)
    setWalletTx((tx as any[]) || [])
    setWithdrawals((wd as any[]) || [])
    setWalletLoading(false)
  }

  function renderWallet() {
    const money = (n: any) => `${Number(n || 0).toFixed(2)} MAD`
    const available = Number(wallet?.available_balance || 0)
    const hasBank = !!bankForm.rib?.trim()
    const statusConf: Record<string, { label: string; cls: string }> = {
      pending:  { label: t('vd.wallet.status_pending'),  cls: 'bg-amber-50 text-amber-600 border-amber-200' },
      approved: { label: t('vd.wallet.status_approved'), cls: 'bg-blue-50 text-blue-600 border-blue-200' },
      paid:     { label: t('vd.wallet.status_paid'),     cls: 'bg-green-50 text-green-600 border-green-200' },
      rejected: { label: t('vd.wallet.status_rejected'), cls: 'bg-red-50 text-red-600 border-red-200' },
    }
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h1 className="t-h2" style={{ color: C.dark }}>{t('vd.wallet.title')}</h1>
            <p className="text-sm mt-0.5" style={{ color: C.muted }}>{t('vd.wallet.subtitle')}</p>
          </div>
          <button onClick={reloadWallet}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border text-sm transition-colors"
            style={{ color: C.muted, borderColor: 'rgba(80,70,64,0.20)' }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(80,70,64,0.05)'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
            <RefreshCw size={14} /> {t('vd.wallet.refresh')}
          </button>
        </div>

        {Number(wallet?.amount_owed || 0) > 0 && (
          <div className="rounded-[22px] p-4 flex items-start gap-3"
            style={{ backgroundColor: 'rgba(168,72,28,0.07)', border: '1px solid rgba(168,72,28,0.22)' }}>
            <AlertCircle size={18} className="mt-0.5 flex-shrink-0" style={{ color: C.terra }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: C.terra }}>{t('vd.wallet.owed_title', { amount: money(wallet.amount_owed) })}</p>
              <p className="text-xs mt-0.5" style={{ color: C.muted }}>{t('vd.wallet.owed_desc')}</p>
            </div>
          </div>
        )}

        {/* ── Solde ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl p-5" style={{ background: 'linear-gradient(135deg,#a8481c 0%,#8f3d17 100%)' }}>
            <div className="flex items-center gap-2 mb-3">
              <Wallet size={18} className="text-white/90" />
              <p className="text-xs font-semibold uppercase tracking-wide text-white/80">{t('vd.wallet.available')}</p>
            </div>
            <p className="text-3xl font-bold font-serif text-white">{walletLoading ? '—' : money(available)}</p>
          </div>
          <StatCard icon={ArrowDownLeft} value={walletLoading ? '—' : money(wallet?.total_credited)} label={t('vd.wallet.total_credited')} up={null} />
          <StatCard icon={ArrowUpRight} value={walletLoading ? '—' : money(wallet?.total_withdrawn)} label={t('vd.wallet.total_withdrawn')} up={null} />
          <StatCard icon={Clock} value={walletLoading ? '—' : money(wallet?.pending_withdrawals)} label={t('vd.wallet.pending')} up={null} />
        </div>

        {/* ── Demander un retrait ───────────────────────────── */}
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid #e8dfd2' }}>
          <div className="px-6 py-5" style={{ background: 'linear-gradient(135deg,#1f1a17 0%,#2a2520 100%)' }}>
            <h2 className="font-serif text-base font-bold flex items-center gap-2" style={{ color: '#f8f8f8' }}>
              <Banknote size={16} style={{ color: C.terra }} /> {t('vd.wallet.request_title')}
            </h2>
            <p className="text-xs mt-1" style={{ color: 'rgba(248,248,248,0.38)' }}>{t('vd.wallet.request_subtitle')}</p>
          </div>
          <div className="p-6 space-y-4" style={{ backgroundColor: C.creamLight }}>
            {!hasBank ? (
              <div className="rounded-lg px-4 py-3 flex items-start gap-3"
                style={{ backgroundColor: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.20)' }}>
                <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-sm" style={{ color: '#b91c1c' }}>
                  {t('vd.wallet.no_bank_warning')}{' '}
                  <button onClick={() => setActiveSection('restaurant')} className="underline font-semibold">
                    {t('vd.wallet.go_to_bank')}
                  </button>
                </p>
              </div>
            ) : (
              <div className="flex items-end gap-3 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[0.68rem] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>
                    {t('vd.wallet.amount_label')}
                  </label>
                  <div className="relative">
                    <input type="number" min="0" step="0.01" value={withdrawAmount}
                      onChange={e => setWithdrawAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-4 pr-16 py-3 rounded-xl text-sm border"
                      style={{ backgroundColor: '#fff', borderColor: 'rgba(80,70,64,0.15)', color: C.dark, outline: 'none' }}
                      onFocus={e => e.target.style.borderColor = C.terra}
                      onBlur={e => e.target.style.borderColor = 'rgba(80,70,64,0.15)'} />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium" style={{ color: C.muted }}>MAD</span>
                  </div>
                </div>
                <button onClick={() => setWithdrawAmount(String(available))}
                  className="px-4 py-3 rounded-full text-sm font-medium border transition-all"
                  style={{ color: C.terra, borderColor: 'rgba(168,72,28,0.30)' }}>
                  {t('vd.wallet.max')}
                </button>
                <button onClick={requestWithdrawal} disabled={requestingWithdraw || available <= 0}
                  className="flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold transition-all disabled:opacity-50"
                  style={{ backgroundColor: C.terra, color: '#fff' }}
                  onMouseEnter={e => { if (!requestingWithdraw) e.currentTarget.style.backgroundColor = C.terraLight }}
                  onMouseLeave={e => { if (!requestingWithdraw) e.currentTarget.style.backgroundColor = C.terra }}>
                  <ArrowUpRight size={14} />
                  {requestingWithdraw ? t('vd.wallet.requesting') : t('vd.wallet.request_btn')}
                </button>
              </div>
            )}
            {withdrawMsg && (
              <p className={`text-sm font-medium ${/attente|envoyée|sent|request/i.test(withdrawMsg) ? 'text-green-600' : 'text-red-500'}`}>{withdrawMsg}</p>
            )}
            <p className="text-xs" style={{ color: C.muted }}>{t('vd.wallet.request_hint')}</p>
          </div>
        </div>

        {/* ── Historique des retraits ───────────────────────── */}
        <div>
          <h3 className="text-sm font-semibold mb-3" style={{ color: C.dark }}>{t('vd.wallet.withdrawals_title')}</h3>
          {withdrawals.length === 0 ? (
            <div className="rounded-[22px] p-8 text-center" style={{ backgroundColor: C.creamLight, border: '1px solid #e8dfd2' }}>
              <Banknote size={32} className="mx-auto mb-2" style={{ color: 'rgba(80,70,64,0.25)' }} />
              <p className="text-sm" style={{ color: C.muted }}>{t('vd.wallet.no_withdrawals')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {withdrawals.slice(withdrawalPage * WALLET_PAGE_SIZE, (withdrawalPage + 1) * WALLET_PAGE_SIZE).map(w => {
                const conf = statusConf[w.status] || statusConf.pending
                return (
                  <div key={w.id} className="rounded-[22px] p-4 flex items-center gap-4 flex-wrap"
                    style={{ backgroundColor: C.creamLight, border: '1px solid #e8dfd2' }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: 'rgba(168,72,28,0.10)' }}>
                      <ArrowUpRight size={16} style={{ color: C.terra }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: C.dark }}>{money(w.amount)}</p>
                      <p className="text-xs" style={{ color: C.muted }}>{new Date(w.created_at).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                      {w.admin_note && <p className="text-xs mt-0.5 italic" style={{ color: C.muted }}>"{w.admin_note}"</p>}
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${conf.cls}`}>{conf.label}</span>
                  </div>
                )
              })}
              <PaginationControls page={withdrawalPage} totalPages={Math.max(1, Math.ceil(withdrawals.length / WALLET_PAGE_SIZE))} onPageChange={setWithdrawalPage} className="pt-3" />
            </div>
          )}
        </div>

        {/* ── Mouvements (crédits) ──────────────────────────── */}
        <div>
          <h3 className="text-sm font-semibold mb-3" style={{ color: C.dark }}>{t('vd.wallet.movements_title')}</h3>
          {walletTx.length === 0 ? (
            <div className="rounded-[22px] p-8 text-center" style={{ backgroundColor: C.creamLight, border: '1px solid #e8dfd2' }}>
              <Wallet size={32} className="mx-auto mb-2" style={{ color: 'rgba(80,70,64,0.25)' }} />
              <p className="text-sm" style={{ color: C.muted }}>{t('vd.wallet.no_movements')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {walletTx.slice(txPage * WALLET_PAGE_SIZE, (txPage + 1) * WALLET_PAGE_SIZE).map(tx => {
                const negative = Number(tx.amount) < 0
                return (
                <div key={tx.id} className="rounded-[22px] p-4 flex items-center gap-4 flex-wrap"
                  style={{ backgroundColor: C.creamLight, border: '1px solid #e8dfd2' }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: negative ? 'rgba(168,72,28,0.10)' : 'rgba(34,197,94,0.10)' }}>
                    {negative ? <ArrowUpRight size={16} style={{ color: C.terra }} /> : <ArrowDownLeft size={16} style={{ color: '#16a34a' }} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm" style={{ color: C.dark }}>{tx.description || t('vd.wallet.credit_default')}</p>
                    <p className="text-xs" style={{ color: C.muted }}>
                      {new Date(tx.created_at).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' })}
                      {tx.commission_amount != null && ` · ${t('vd.wallet.commission')} ${money(tx.commission_amount)} (${Number(tx.commission_pct || 0)}%)`}
                    </p>
                  </div>
                  <span className="text-sm font-bold flex-shrink-0" style={{ color: negative ? C.terra : '#16a34a' }}>{negative ? '−' : '+'}{money(Math.abs(Number(tx.amount)))}</span>
                </div>
                )
              })}
              <PaginationControls page={txPage} totalPages={Math.max(1, Math.ceil(walletTx.length / WALLET_PAGE_SIZE))} onPageChange={setTxPage} className="pt-3" />
            </div>
          )}
        </div>
      </div>
    )
  }

  function renderSection() {
    if (dbLoading) return renderSkeletonForSection()

    if (!restaurant) {
      return (
        <div className="max-w-xl mx-auto text-center py-16 px-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
            style={{ backgroundColor: `rgba(168,72,28,0.10)` }}>
            <Store size={40} style={{ color: C.terra }} />
          </div>
          <h2 className="font-serif text-2xl font-bold mb-3" style={{ color: C.dark }}>{t('vd.no_restaurant_title')}</h2>
          <p className="mb-8 leading-relaxed" style={{ color: C.muted }}>
            {t('vd.no_restaurant_sub')}
          </p>
          <div className="space-y-3">
            <Link to="/devenir-vendeur" className="btn btn-gold w-full justify-center py-3 text-base">
              {t('vd.create_restaurant')}
            </Link>
            <p className="text-xs" style={{ color: C.muted }}>{t('vd.create_time')}</p>
          </div>
          <div className="mt-10 grid grid-cols-3 gap-4 text-center">
            {[
              { icon: Store, label: t('vd.step_restaurant'), done: false, idx: 0 },
              { icon: Utensils, label: t('vd.step_menu'), done: false, idx: 1 },
              { icon: Star, label: t('vd.step_reviews'), done: false, idx: 2 },
            ].map(({ icon: Icon, label, done, idx }) => (
              <div key={label} className="rounded-[22px] p-4"
                style={{ backgroundColor: done ? '#f0fdf4' : idx === 0 ? '#fffbeb' : C.cream }}>
                <Icon size={24} className="mx-auto mb-2" style={{ color: done ? '#22c55e' : idx === 0 ? '#f59e0b' : C.muted }} />
                <p className="text-xs font-medium" style={{ color: C.muted }}>{label}</p>
                <p className="text-xs font-bold mt-1" style={{ color: done ? '#22c55e' : idx === 0 ? '#d97706' : '#ef4444' }}>
                  {done ? t('vd.step_done') : idx === 0 ? t('vd.step_pending') : t('vd.step_todo')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )
    }

    switch (activeSection) {
      case 'apercu':      return renderApercu()
      case 'commandes':   return <VendorOrders restaurantId={restaurant.id} />
      case 'messages':    return renderMessages()
      case 'restaurant':  return renderRestaurant()
      case 'menu':        return renderMenu()
      case 'avis':        return renderAvis()
      case 'stats':       return renderStats()
      case 'abonnement':  return renderSubscription()
      case 'wallet':      return renderWallet()
      case 'notifs':      return renderNotifs()
      case 'livreurs':    return renderDrivers()
      case 'dossier':     return user ? <PartnerFilePanel role="homecook" userId={user.id} /> : null
      default:            return renderApercu()
    }
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ backgroundColor: C.cream }}>
      {user && restaurant?.type === 'homecook' && <PartnerRulesGate role="homecook" userId={user.id} />}
      <div className="flex flex-1 overflow-hidden">
        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <aside
          className={`fixed top-0 left-0 h-full w-64 z-30 flex-shrink-0 transform transition-all duration-300
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
            lg:translate-x-0 lg:static lg:z-auto ${collapsed ? 'lg:w-16' : 'lg:w-64'}`}
          style={{ backgroundColor: C.dark }}
        >
          {sidebarContent}
        </aside>

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b flex-shrink-0"
            style={{ backgroundColor: C.creamLight, borderColor: '#e8dfd2' }}>
            <button onClick={() => setSidebarOpen(true)} style={{ color: C.dark }}><Menu size={22} /></button>
            <img src={LogoDark} alt="DiaTable" className="h-8 w-auto" />
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ backgroundColor: C.terra, color: C.creamLight }}>
              {vendorName.charAt(0).toUpperCase()}
            </div>
          </div>

          <main className={`flex-1 overflow-y-auto transition-all duration-300 ${collapsed ? 'lg:pl-16' : 'lg:pl-8'}`}>
            {!dbLoading && restaurant && !restaurant.is_verified && (
              <div className="flex items-center gap-3 bg-amber-50 border-b border-amber-200 px-5 py-3 lg:px-8">
                <AlertCircle size={16} className="text-amber-500 flex-shrink-0" />
                <p className="text-sm text-amber-800 font-medium"><Trans i18nKey="vd.pending_verification" components={{ strong: <strong /> }} /></p>
              </div>
            )}
            {!dbLoading && restaurant && menuItems.length === 0 && (
              <div className="flex items-center gap-3 bg-red-50 border-b border-red-200 px-5 py-3 lg:px-8">
                <AlertCircle size={16} className="text-red-500 flex-shrink-0" />
                <p className="text-sm text-red-800 font-medium">
                  {t('vd.empty_card')}{' '}
                  <button onClick={() => setActiveSection('menu')} className="underline font-bold hover:text-red-900">{t('vd.add_dishes_cta')}</button>
                </p>
              </div>
            )}
            <div className="p-5 lg:p-8">
              <div className="max-w-6xl mx-auto">{renderSection()}</div>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
/** The plan in force: a paid or trial plan until it expires, else Découverte (same rule as effective_plan() in the database). */
function planInForceOf(sub: any): string {
  if (!sub || !sub.plan || !['active', 'trial'].includes(sub.status)) return 'free'
  if (sub.expires_at && new Date(sub.expires_at).getTime() <= Date.now()) return 'free'
  return sub.plan
}
