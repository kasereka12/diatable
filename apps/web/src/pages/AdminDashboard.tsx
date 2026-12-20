import { dateLocale } from '../lib/locale'
import { keepSnapshot, peekSnapshot } from '../lib/memorySnapshot'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { plainCuisineLabel } from '../lib/cuisineLabel'
import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../assets/Logo.png'
import {
  LayoutDashboard, Users, Store, ImageIcon, Users2, LogOut,
  Plus, Pencil, Trash2, CheckCircle, XCircle, Search,
  ShieldCheck, AlertCircle, RefreshCw, Menu, X, ChevronLeft,
  Phone, MessageCircle, Instagram, Clock, MapPin, Utensils, Eye, ChevronRight,
  Package, Star, TrendingUp, Ban, UserCheck, Mail, Calendar, ArrowLeft,
  BarChart2, ShoppingBag, Heart, Crown, Sparkles, Zap, CreditCard, Monitor, Bike, FileText, Truck, Save,
  Wallet, Banknote, Download, ArrowUpRight
} from 'lucide-react'
// Excel export library (~900 kB): loaded only when an export is clicked.
import type ExcelJS from 'exceljs'
import { ilikeTerm } from '@diatable/core'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useConfirm } from '../context/ConfirmContext'
import { useDriverDocumentUrls } from '../hooks/useDriverDocumentUrls'
import PaginationControls from '../components/ui/PaginationControls'
import PromoCodesSection from '../components/admin/PromoCodesSection'
import PartnerTrustSection from '../components/admin/PartnerTrustSection'
import { canOpenSection, canEditOrders, canManageDriverFleet, restaurantReviewTeam, canTrustIdentity, canTrustMoney, STAFF_TEAMS, type AdminAccess, type StaffTeam } from '../lib/staffAccess'
import { Tag as PromoIcon, AlertTriangle as IncidentIcon, Landmark, Briefcase, LineChart, History, Activity, Lock, Timer } from 'lucide-react'
import { SectionIncidents, SectionFinance, SectionPipeline, SectionGrowth, SectionAudit, SectionAudience, SectionTiming } from '../components/admin/InsightsSections'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="w-8 h-8 rounded-full border-4 border-[#a8481c]/30 border-t-[#a8481c] animate-spin" />
    </div>
  )
}

function ErrorMsg({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
      <AlertCircle className="w-4 h-4 shrink-0" />
      {msg}
    </div>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted gap-2">
      <AlertCircle className="w-8 h-8 opacity-40" />
      <p className="text-sm">{text}</p>
    </div>
  )
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(dateLocale(), { day: '2-digit', month: 'short', year: 'numeric' })
}

// ─── Skeleton primitives ───────────────────────────────────────────────────────

function Sk({ w, h, className }: { w?: string; h?: string; className?: string }) {
  return (
    <div
      className={`rounded bg-black/[0.06] animate-pulse ${className ?? ''}`}
      style={{ width: w, height: h ?? '0.75rem' }}
    />
  )
}

function SkeletonOverview() {
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl p-5 flex flex-col gap-3 border border-black/[0.05] shadow-sm">
            <Sk w="2.5rem" h="2.5rem" className="rounded-xl" />
            <Sk w="3rem" h="1.75rem" />
            <Sk w="5rem" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5">
            <Sk w="9rem" h="1.1rem" className="mb-5" />
            <div className="space-y-1 divide-y divide-black/[0.05]">
              {Array.from({ length: 5 }).map((_, j) => (
                <div key={j} className="flex items-center gap-3 py-3">
                  <Sk w="2rem" h="2rem" className="rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Sk w="7rem" />
                    <Sk w="4.5rem" h="0.6rem" />
                  </div>
                  <Sk w="3rem" h="1.1rem" className="rounded-full shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

function SkeletonTable({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-black/[0.05] shadow-sm">
      <table className="w-full">
        <thead>
          <tr className="bg-cream">
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i} className="px-4 py-3 text-left">
                <Sk w="4rem" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.05]">
          {Array.from({ length: rows }).map((_, i) => (
            <tr key={i} className="bg-white">
              <td className="px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <Sk w="2rem" h="2rem" className="rounded-full shrink-0" />
                  <Sk w="7rem" />
                </div>
              </td>
              {Array.from({ length: cols - 1 }).map((_, j) => (
                <td key={j} className="px-4 py-3.5">
                  <Sk w={`${5 + ((i + j) % 4)}rem`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SkeletonRestaurantList({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-black/[0.05] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-sm">
          <div className="flex-1 min-w-0 space-y-2">
            <Sk w={`${8 + (i % 3) * 2}rem`} h="1rem" />
            <Sk w={`${10 + (i % 4) * 2}rem`} h="0.7rem" />
          </div>
          <Sk w="2.5rem" h="2.5rem" className="rounded-full shrink-0" />
          <Sk w="3.5rem" h="1.2rem" className="rounded-full shrink-0" />
          <Sk w="1rem" h="1rem" className="rounded shrink-0" />
        </div>
      ))}
    </div>
  )
}

function SkeletonReviews({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5">
          <div className="flex items-start gap-3">
            <Sk w="2rem" h="2rem" className="rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <Sk w="8rem" h="0.9rem" />
              <Sk w="12rem" h="0.7rem" />
              <Sk w="5rem" h="0.6rem" />
              <Sk w="100%" h="0.75rem" className="mt-2" />
              <Sk w="75%" h="0.75rem" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function SkeletonTeam({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Sk w="3rem" h="3rem" className="rounded-full shrink-0" />
            <div className="space-y-2 flex-1">
              <Sk w="7rem" h="1rem" />
              <Sk w="5rem" h="0.7rem" />
            </div>
          </div>
          <Sk w="100%" />
          <Sk w="80%" />
          <div className="flex gap-2 pt-2 border-t border-black/[0.05]">
            <Sk w="5rem" h="1.75rem" className="rounded-lg" />
            <Sk w="6rem" h="1.75rem" className="rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  )
}

function SkeletonUserDetail() {
  return (
    <div className="space-y-5">
      <div className="bg-cream rounded-2xl p-5 space-y-3">
        <Sk w="7rem" h="0.65rem" className="mb-4" />
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Sk w="3rem" h="0.6rem" />
              <Sk w="6rem" h="0.9rem" />
            </div>
          ))}
        </div>
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Sk w="8rem" h="0.65rem" />
          {Array.from({ length: 2 }).map((_, j) => (
            <div key={j} className="bg-cream rounded-xl px-4 py-3 flex items-center justify-between">
              <div className="space-y-1.5">
                <Sk w="8rem" h="0.85rem" />
                <Sk w="6rem" h="0.7rem" />
              </div>
              <Sk w="4rem" h="1.1rem" className="rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

// ─── Section 1: Vue globale ────────────────────────────────────────────────────

interface OverviewStats {
  profilesCount: number | null
  restaurantsCount: number | null
  ordersCount: number | null
  reviewsCount: number | null
}

/** KPIs of the overview, and which teams see each one (super admin sees all). */
type Kpi = { key: string; teams: StaffTeam[]; icon: React.ElementType; color: string; bg: string; count: () => PromiseLike<{ count: number | null; error: unknown }> }
const since = (days: number) => new Date(Date.now() - days * 86400000).toISOString()
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString() }
const OVERVIEW_KPIS: Kpi[] = [
  { key: 'users',        teams: ['marketing'],          icon: Users,   color: 'text-blue-600',   bg: 'bg-blue-50',   count: () => supabase.from('profiles').select('*', { count: 'exact', head: true }) },
  { key: 'signups_7d',   teams: ['marketing'],          icon: Users,   color: 'text-violet-600', bg: 'bg-violet-50', count: () => supabase.from('profiles').select('*', { count: 'exact', head: true }).gte('created_at', since(7)) },
  { key: 'reviews',      teams: ['marketing'],          icon: Star,    color: 'text-amber-600',  bg: 'bg-amber-50',  count: () => supabase.from('reviews').select('*', { count: 'exact', head: true }) },
  { key: 'promos',       teams: ['marketing'],          icon: PromoIcon, color: 'text-[#a8481c]', bg: 'bg-orange-50', count: () => (supabase as any).from('promo_codes').select('*', { count: 'exact', head: true }).eq('is_active', true) },
  { key: 'restaurants',  teams: ['sales'],              icon: Store,   color: 'text-[#a8481c]',  bg: 'bg-orange-50', count: () => supabase.from('restaurants').select('*', { count: 'exact', head: true }) },
  { key: 'to_validate',  teams: ['quality', 'sales'],   icon: Store,   color: 'text-amber-600',  bg: 'bg-amber-50',  count: () => supabase.from('restaurants').select('*', { count: 'exact', head: true }).eq('is_verified', false) },
  { key: 'live',         teams: ['sales'],              icon: Store,   color: 'text-green-600',  bg: 'bg-green-50',  count: () => supabase.from('restaurants').select('*', { count: 'exact', head: true }).eq('is_active', true).eq('is_verified', true) },
  { key: 'drivers_wait', teams: ['quality'],            icon: Bike,    color: 'text-amber-600',  bg: 'bg-amber-50',  count: () => supabase.from('delivery_drivers').select('*', { count: 'exact', head: true }).eq('is_active', false) },
  { key: 'orders_live',  teams: ['quality'],            icon: Package, color: 'text-blue-600',   bg: 'bg-blue-50',   count: () => supabase.from('orders').select('*', { count: 'exact', head: true }).in('status', ['pending', 'confirmed', 'preparing', 'ready']) },
  { key: 'low_reviews',  teams: ['quality'],            icon: Star,    color: 'text-red-600',    bg: 'bg-red-50',    count: () => supabase.from('reviews').select('*', { count: 'exact', head: true }).lte('rating', 2) },
  { key: 'orders',       teams: [],                     icon: Package, color: 'text-green-600',  bg: 'bg-green-50',  count: () => supabase.from('orders').select('*', { count: 'exact', head: true }) },
  { key: 'delivered_month', teams: ['finance'],         icon: Package, color: 'text-green-600',  bg: 'bg-green-50',  count: () => supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'delivered').gte('created_at', monthStart()) },
  { key: 'withdrawals',  teams: ['finance'],            icon: Wallet,  color: 'text-[#a8481c]',  bg: 'bg-orange-50', count: () => (supabase as any).from('withdrawals').select('*', { count: 'exact', head: true }).in('status', ['pending', 'approved']) },
]
/** Lists at the bottom of the overview, per team. */
const OVERVIEW_LISTS: Record<'users' | 'restaurants' | 'orders', StaffTeam[]> = {
  users: ['marketing'],
  restaurants: ['quality', 'sales'],
  orders: ['quality', 'finance'],
}

function SectionOverview({ access }: { access: AdminAccess }) {
  const { t } = useTranslation()
  const sees = (teams: StaffTeam[]) => access.isSuperAdmin || (!!access.team && teams.includes(access.team))
  const kpiList = OVERVIEW_KPIS.filter(k => access.isSuperAdmin ? ['users', 'restaurants', 'orders', 'reviews', 'to_validate', 'withdrawals'].includes(k.key) : sees(k.teams))
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [latestUsers, setLatestUsers] = useState<any[]>([])
  const [latestRestaurants, setLatestRestaurants] = useState<any[]>([])
  const [latestOrders, setLatestOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      // Seen before in this tab: shown at once, refreshed silently.
      const snapKey = "[]"
      const known = peekSnapshot<any>('admin-SectionOverview', snapKey)
      if (known) { setCounts(known.setCounts); setStats({ profilesCount: null, restaurantsCount: null, ordersCount: null, reviewsCount: null }); setLatestUsers(known.setLatestUsers); setLatestRestaurants(known.setLatestRestaurants); setLatestOrders(known.setLatestOrders); setLoading(false) } else setLoading(true)

      setError(null)
      try {
        const results = await Promise.all(kpiList.map(k => k.count()))
        const err = results.find(r => r.error)?.error
        if (err) throw err
        setCounts(Object.fromEntries(kpiList.map((k, i) => [k.key, results[i].count ?? 0])))
        setStats({ profilesCount: null, restaurantsCount: null, ordersCount: null, reviewsCount: null })

        const empty = Promise.resolve({ data: [] as any[] })
        const [{ data: users }, { data: restaurants }, { data: orders }] = await Promise.all([
          sees(OVERVIEW_LISTS.users) ? supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(5) : empty,
          sees(OVERVIEW_LISTS.restaurants) ? supabase.from('restaurants').select('*').order('created_at', { ascending: false }).limit(5) : empty,
          sees(OVERVIEW_LISTS.orders) ? supabase.from('orders').select('*, restaurant:restaurants(name)').order('created_at', { ascending: false }).limit(5) : empty,
        ])
        setLatestUsers(users || [])
        setLatestRestaurants(restaurants || [])
        setLatestOrders(orders || [])
        keepSnapshot('admin-SectionOverview', snapKey, { setCounts: Object.fromEntries(kpiList.map((k, i) => [k.key, results[i].count ?? 0])), setLatestUsers: users || [], setLatestRestaurants: restaurants || [], setLatestOrders: orders || [] })
      } catch (err) {
        setError((err as Error).message || t('w.adminDashboard.k1'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const kpis = stats ? kpiList.map(k => ({ label: t(`w.overview.${k.key}`), value: counts[k.key] ?? 0, icon: k.icon, color: k.color, bg: k.bg })) : []
  const lists = (['users', 'restaurants', 'orders'] as const).filter(l => sees(OVERVIEW_LISTS[l]))

  const roleBadge = (role: string): string => {
    const map: Record<string, string> = { admin: 'bg-red-100 text-red-700', vendor: 'bg-orange-100 text-[#a8481c]', client: 'bg-blue-100 text-blue-700' }
    return map[role] || 'bg-gray-100 text-gray-600'
  }

  const statusBadge = (status: string): string => {
    const map: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      confirmed: 'bg-blue-100 text-blue-700',
      preparing: 'bg-orange-100 text-orange-700',
      ready: 'bg-purple-100 text-purple-700',
      delivered: 'bg-green-100 text-green-700',
      cancelled: 'bg-red-100 text-red-700',
    }
    return map[status] || 'bg-gray-100 text-gray-600'
  }

  return (
    <div>
      <h2 className="t-h2 text-dark">{t('w.adminDashboard.k7')}</h2>
      <p className="text-[15px] text-muted mt-1 mb-6">{access.isSuperAdmin ? t('w.overview.sub_super') : access.team ? t(`w.overview.sub_${access.team}`) : ''}</p>
      {loading && <SkeletonOverview />}
      {error && <ErrorMsg msg={error} />}
      {!loading && !error && stats && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4 mb-8">
            {kpis.map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="bg-white rounded-2xl p-5 flex flex-col gap-2 border border-black/[0.05] shadow-sm">
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <span className="text-3xl font-bold text-dark">{value.toLocaleString(dateLocale())}</span>
                <span className="text-xs text-muted">{label}</span>
              </div>
            ))}
          </div>

          <div className={`grid grid-cols-1 gap-6 ${lists.length >= 3 ? 'lg:grid-cols-3' : lists.length === 2 ? 'lg:grid-cols-2' : ''}`}>
            {/* Latest users */}
            {lists.includes('users') && <div className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5">
              <h3 className="t-h4 text-dark mb-4">{t('w.adminDashboard.k8')}</h3>
              {latestUsers.length === 0 ? <EmptyState text={t('w.adminDashboard.k9')} /> : (
                <ul className="divide-y divide-black/[0.05]">
                  {latestUsers.map((u) => (
                    <li key={u.id} className="flex items-center justify-between py-3 gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#b9562a] to-[#8f3d17] flex items-center justify-center text-white font-bold text-xs shrink-0">
                          {(u.full_name || u.email || '?')[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm text-dark truncate font-medium">{u.full_name || u.email || '—'}</p>
                          <p className="text-xs text-muted">{formatDate(u.created_at)}</p>
                        </div>
                      </div>
                      <span className={`text-[0.65rem] px-2 py-0.5 rounded-full font-semibold ${roleBadge(u.role)}`}>{u.role || '—'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>}

            {/* Latest restaurants */}
            {lists.includes('restaurants') && <div className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5">
              <h3 className="t-h4 text-dark mb-4">{t('w.adminDashboard.k10')}</h3>
              {latestRestaurants.length === 0 ? <EmptyState text={t('w.adminDashboard.k11')} /> : (
                <ul className="divide-y divide-black/[0.05]">
                  {latestRestaurants.map((r) => (
                    <li key={r.id} className="flex items-center justify-between py-3 gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-dark truncate font-medium">{r.name || '—'}</p>
                        <p className="text-xs text-muted">{plainCuisineLabel(r.cuisine_label) || '—'} · {r.location || '—'}</p>
                      </div>
                      {r.is_verified
                        ? <span className="text-[0.65rem] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold shrink-0">{t('w.adminDashboard.k12')}</span>
                        : <span className="text-[0.65rem] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold shrink-0">{t('w.adminDashboard.k13')}</span>
                      }
                    </li>
                  ))}
                </ul>
              )}
            </div>}

            {/* Latest orders */}
            {lists.includes('orders') && <div className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5">
              <h3 className="t-h4 text-dark mb-4">{t('w.adminDashboard.k14')}</h3>
              {latestOrders.length === 0 ? <EmptyState text={t('w.adminDashboard.k15')} /> : (
                <ul className="divide-y divide-black/[0.05]">
                  {latestOrders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between py-3 gap-3">
                      <div className="min-w-0">
                        <p className="text-sm text-dark truncate font-medium">{o.restaurant?.name || '—'}</p>
                        <p className="text-xs text-muted">{Number(o.total ?? 0).toFixed(2)} {t('w.adminDashboard.k16')} {formatDate(o.created_at)}</p>
                      </div>
                      <span className={`text-[0.65rem] px-2 py-0.5 rounded-full font-semibold shrink-0 ${statusBadge(o.status)}`}>
                        {o.status || '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>}
          </div>
        </>
      )}
    </div>
  )
}

// ─── Section 2: Utilisateurs ───────────────────────────────────────────────────

function UserDetailPanel({ user: u, onClose }: { user: any; onClose: () => void }) {
  const { t } = useTranslation()
  const [orders, setOrders] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [restaurants, setRestaurants] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const [{ data: ordersData }, { data: reviewsData }, { data: restaurantsData }] = await Promise.all([
        supabase.from('orders').select('*, restaurant:restaurants(name)').eq('customer_id', u.id).order('created_at', { ascending: false }).limit(10),
        supabase.from('reviews').select('*, restaurant:restaurants(name)').eq('user_id', u.id).order('created_at', { ascending: false }).limit(10),
        supabase.from('restaurants').select('*').eq('owner_id', u.id),
      ])
      setOrders(ordersData || [])
      setReviews(reviewsData || [])
      setRestaurants(restaurantsData || [])
      setLoading(false)
    }
    load()
  }, [u.id])

  const initials = (u.full_name || u.email || 'U').split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)

  const statusBadge = (status: string): string => {
    const map: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      confirmed: 'bg-blue-100 text-blue-700',
      preparing: 'bg-orange-100 text-orange-700',
      ready: 'bg-purple-100 text-purple-700',
      delivered: 'bg-green-100 text-green-700',
      cancelled: 'bg-red-100 text-red-700',
    }
    return map[status] || 'bg-gray-100 text-gray-600'
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-xl h-full bg-white border-l border-black/[0.05] overflow-y-auto flex flex-col shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-black/[0.05] px-6 py-5 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#b9562a] to-[#8f3d17] flex items-center justify-center text-white font-bold text-lg shrink-0">
                {initials}
              </div>
              <div>
                <h3 className="t-h4 text-dark">{u.full_name || '—'}</h3>
                <p className="text-muted text-sm">{u.email || '—'}</p>
              </div>
            </div>
            <button onClick={onClose} className="text-muted hover:text-dark transition-colors p-2 rounded-lg hover:bg-cream">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 px-6 py-5 space-y-6">
          {/* Info */}
          <div className="bg-cream rounded-2xl p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-3">{t('w.adminDashboard.k17')}</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted">{t('w.adminDashboard.k18')}</p>
                <p className="text-sm font-semibold text-dark capitalize">{u.role || 'client'}</p>
              </div>
              <div>
                <p className="text-xs text-muted">{t('w.adminDashboard.k19')}</p>
                <p className="text-sm font-semibold text-dark">{formatDate(u.created_at)}</p>
              </div>
              <div>
                <p className="text-xs text-muted">{t('w.adminDashboard.k20')}</p>
                <p className="text-sm font-semibold text-dark">{u.phone || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted">{t('w.adminDashboard.k21')}</p>
                <p className="text-sm font-semibold text-dark">{u.address || '—'}</p>
              </div>
            </div>
          </div>

          {loading ? <SkeletonUserDetail /> : (
            <>
              {/* Restaurants (if vendor) */}
              {restaurants.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-3">{t('w.adminDashboard.k22')}{restaurants.length})</h4>
                  <div className="space-y-2">
                    {restaurants.map(r => (
                      <div key={r.id} className="bg-cream rounded-xl px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-dark">{r.name}</p>
                          <p className="text-xs text-muted">{plainCuisineLabel(r.cuisine_label)} · {r.location}</p>
                        </div>
                        {r.is_verified
                          ? <span className="text-[0.65rem] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold">{t('w.adminDashboard.k12')}</span>
                          : <span className="text-[0.65rem] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold">{t('w.adminDashboard.k13')}</span>
                        }
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Orders */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-3">{t('w.adminDashboard.k23')}{orders.length})</h4>
                {orders.length === 0 ? (
                  <p className="text-sm text-muted">{t('w.adminDashboard.k15')}</p>
                ) : (
                  <div className="space-y-2">
                    {orders.map(o => (
                      <div key={o.id} className="bg-cream rounded-xl px-4 py-3 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-dark">{o.restaurant?.name || '—'}</p>
                          <p className="text-xs text-muted">{Number(o.total ?? 0).toFixed(2)} {t('w.adminDashboard.k16')} {formatDate(o.created_at)}</p>
                        </div>
                        <span className={`text-[0.65rem] px-2 py-0.5 rounded-full font-semibold ${statusBadge(o.status)}`}>{o.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reviews */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-3">{t('w.adminDashboard.k24')}{reviews.length})</h4>
                {reviews.length === 0 ? (
                  <p className="text-sm text-muted">{t('w.adminDashboard.k25')}</p>
                ) : (
                  <div className="space-y-2">
                    {reviews.map(r => (
                      <div key={r.id} className="bg-cream rounded-xl px-4 py-3">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-sm font-medium text-dark">{r.restaurant?.name || '—'}</p>
                          <div className="flex items-center gap-1">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} size={12} className={i < r.rating ? 'text-amber-500 fill-amber-500' : 'text-gray-300'} />
                            ))}
                          </div>
                        </div>
                        {r.text && <p className="text-xs text-muted">{r.text}</p>}
                        <p className="text-[0.65rem] text-muted mt-1">{formatDate(r.created_at)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const USERS_PAGE_SIZE = 20

function SectionUsers() {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('tous')
  const [page, setPage] = useState(0)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<any | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(id)
  }, [search])

  useEffect(() => { setPage(0) }, [roleFilter, debouncedSearch])

  const fetchUsers = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, roleFilter, debouncedSearch])
    const known = peekSnapshot<any>('admin-SectionUsers', snapKey)
    if (known) { setUsers(known.setUsers); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * USERS_PAGE_SIZE
      const to = from + USERS_PAGE_SIZE - 1
      let query = supabase.from('profiles').select('*', { count: 'exact' })
      if (roleFilter !== 'tous') query = query.eq('role', roleFilter)
      if (debouncedSearch) {
        const term = ilikeTerm(debouncedSearch)
        if (term) query = query.or(`full_name.ilike.${term},email.ilike.${term}`)
      }
      const { data, error: err, count } = await query.order('created_at', { ascending: false }).range(from, to)
      if (err) throw err
      setUsers(data || [])
      setTotal(count ?? 0)
      keepSnapshot('admin-SectionUsers', snapKey, { setUsers: data || [], setTotal: count ?? 0 })
    } catch (err) {
      setError((err as Error).message || t('w.adminDashboard.k1'))
    } finally {
      setLoading(false)
    }
  }, [page, roleFilter, debouncedSearch])

  useEffect(() => { fetchUsers() }, [fetchUsers])
  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE))

  const updateRole = async (userId: string, access: string) => {
    setUpdatingId(userId)
    try {
      // "team:finance" → staff member of that team; otherwise a plain role.
      const patch = access.startsWith('team:') ? { role: 'staff', staff_team: access.slice(5) } : { role: access, staff_team: null }
      const { error: err } = await (supabase.from('profiles') as any).update(patch).eq('id', userId)
      if (err) throw err
      await fetchUsers()
    } catch (err) {
      toast.error((err as Error).message || 'Erreur')
    } finally {
      setUpdatingId(null)
    }
  }

  const updateStatus = async (userId: string, status: string) => {
    if (status !== 'active' && !(await confirm(
      status === 'banned' ? t('w.adminDashboard.k26') : t('w.adminDashboard.k27')
    ))) return
    setUpdatingId(userId)
    try {
      const { error: err } = await (supabase.from('profiles') as any).update({ status }).eq('id', userId)
      if (err) throw err
      await fetchUsers()
    } catch (err) {
      toast.error((err as Error).message || 'Erreur')
    } finally {
      setUpdatingId(null)
    }
  }

  const deleteUser = async (userId: string) => {
    if (!(await confirm(t('w.adminDashboard.k28')))) return
    try {
      const { error: err } = await supabase.from('profiles').delete().eq('id', userId)
      if (err) throw err
      await fetchUsers()
    } catch (err) {
      toast.error((err as Error).message || 'Erreur')
    }
  }

  const roleBadgeClass = (role: string): string => {
    const map: Record<string, string> = { admin: 'bg-red-100 text-red-700', vendor: 'bg-orange-100 text-[#a8481c]', client: 'bg-blue-100 text-blue-700' }
    return map[role] || 'bg-gray-100 text-gray-600'
  }

  const statusBadge = (status: string): { label: string; cls: string } | null => {
    if (status === 'banned') return { label: t('w.adminDashboard.k29'), cls: 'bg-red-100 text-red-700' }
    if (status === 'suspended') return { label: t('w.adminDashboard.k30'), cls: 'bg-amber-100 text-amber-700' }
    return null
  }

  const roleFilters = [
    { key: 'tous', label: t('w.adminDashboard.k31') },
    { key: 'client', label: t('w.adminDashboard.k32') },
    { key: 'vendor', label: t('w.adminDashboard.k33') },
    { key: 'admin', label: t('w.adminDashboard.k34') },
    { key: 'staff', label: t('w.staff.teams') },
  ]
  // What a person can reach: their role, or their admin team.
  const accessValue = (u: { role?: string; staff_team?: string | null }) => u.role === 'staff' && u.staff_team ? `team:${u.staff_team}` : (u.role || 'client')
  const accessLabel = (u: { role?: string; staff_team?: string | null }) =>
    u.role === 'admin' ? t('w.staff.super_admin')
      : u.role === 'staff' && u.staff_team ? t(`w.staff.team_${u.staff_team}`)
      : u.role === 'vendor' ? t('w.adminDashboard.k43') : u.role === 'driver' ? t('w.staff.driver') : t('w.adminDashboard.k44')

  return (
    <div>
      <h2 className="t-h2 text-dark mb-6">{t('w.adminDashboard.k2')}</h2>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('w.adminDashboard.k35')}
            className="w-full bg-white border border-black/[0.08] rounded-xl pl-9 pr-3 py-2.5 text-sm text-dark placeholder-muted outline-none focus:border-[#1f1a17] focus:border-[#a8481c]"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {roleFilters.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setRoleFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${roleFilter === key ? 'bg-[#a8481c] text-white shadow-sm' : 'bg-white text-muted border border-black/[0.08] hover:border-[#a8481c]/40'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button onClick={fetchUsers} className="p-2.5 rounded-xl bg-white border border-black/[0.08] text-muted hover:text-[#a8481c] hover:border-[#a8481c]/40 transition-colors" title={t('w.adminDashboard.k36')}>
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && <ErrorMsg msg={error} />}
      {loading ? <SkeletonTable rows={7} cols={5} /> : users.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k37')} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-black/[0.05] shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-cream text-muted text-left">
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k38')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k39')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k18')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k19')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k40')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {users.map((u) => (
                <tr key={u.id} className="bg-white hover:bg-cream/50 transition-colors">
                  <td className="px-4 py-3 text-dark">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#b9562a] to-[#8f3d17] flex items-center justify-center text-white font-bold text-xs shrink-0">
                        {(u.full_name || u.email || '?')[0].toUpperCase()}
                      </div>
                      <span className="font-medium">{u.full_name || '—'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{u.email || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${roleBadgeClass(u.role)}`}>{accessLabel(u)}</span>
                      {statusBadge(u.status) && (
                        <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${statusBadge(u.status)!.cls}`}>
                          {statusBadge(u.status)!.label}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDate(u.created_at)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 flex-wrap">
                      <button
                        onClick={() => setSelectedUser(u)}
                        className="p-1.5 rounded-lg text-[#a8481c] hover:bg-orange-50 transition-colors"
                        title={t('w.adminDashboard.k41')}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {u.id !== currentUser?.id && (
                        <select
                          value={accessValue(u)}
                          disabled={updatingId === u.id}
                          onChange={e => void updateRole(u.id, e.target.value)}
                          aria-label={t('w.staff.access')}
                          className="text-xs rounded-full border-[1.5px] border-[#d9cfc2] bg-white px-2.5 py-1 font-semibold text-[#1f1a17] outline-none focus:border-[#1f1a17] disabled:opacity-50"
                        >
                          <option value="client">{t('w.adminDashboard.k44')}</option>
                          <option value="vendor">{t('w.adminDashboard.k43')}</option>
                          <option value="driver">{t('w.staff.driver')}</option>
                          <optgroup label={t('w.staff.teams')}>
                            {STAFF_TEAMS.map(team => <option key={team} value={`team:${team}`}>{t(`w.staff.team_${team}`)}</option>)}
                          </optgroup>
                          <option value="admin">{t('w.staff.super_admin')}</option>
                        </select>
                      )}
                      {u.id !== currentUser?.id && (
                        (u.status ?? 'active') === 'active' ? (
                          <>
                            <button
                              onClick={() => updateStatus(u.id, 'suspended')}
                              disabled={updatingId === u.id}
                              className="px-2 py-1 rounded-lg text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 disabled:opacity-50 transition-colors font-medium"
                            >
                              {t('w.adminDashboard.k45')}
                            </button>
                            <button
                              onClick={() => updateStatus(u.id, 'banned')}
                              disabled={updatingId === u.id}
                              className="px-2 py-1 rounded-lg text-xs bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors font-medium"
                            >
                              {t('w.adminDashboard.k46')}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => updateStatus(u.id, 'active')}
                            disabled={updatingId === u.id}
                            className="px-2 py-1 rounded-lg text-xs bg-green-50 text-green-700 hover:bg-green-100 disabled:opacity-50 transition-colors font-medium"
                          >
                            {t('w.adminDashboard.k47')}
                          </button>
                        )
                      )}
                      <button
                        onClick={() => deleteUser(u.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                        title={t('w.adminDashboard.k48')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}

      {selectedUser && <UserDetailPanel user={selectedUser} onClose={() => setSelectedUser(null)} />}
    </div>
  )
}

// ─── Profile completion scorer ─────────────────────────────────────────────────

const PROFILE_FIELDS = [
  { key: 'name', get label() { return i18n.t('w.adminDashboard.k49') }, weight: 15 },
  { key: 'description', get label() { return i18n.t('w.adminDashboard.k50') }, weight: 15 },
  { key: 'cuisine_label', get label() { return i18n.t('w.adminDashboard.k51') }, weight: 10 },
  { key: 'location', get label() { return i18n.t('w.adminDashboard.k52') }, weight: 10 },
  { key: 'address', get label() { return i18n.t('w.adminDashboard.k21') }, weight: 10 },
  { key: 'hours', get label() { return i18n.t('w.adminDashboard.k53') }, weight: 10 },
  { key: 'phone', get label() { return i18n.t('w.adminDashboard.k20') }, weight: 10 },
  { key: 'whatsapp', label: 'WhatsApp', weight: 5 },
  { key: 'instagram', label: 'Instagram', weight: 5 },
]
const MENU_WEIGHT = 10

function profileScore(r: Record<string, unknown>, menuCount = 0): number {
  let score = 0
  for (const f of PROFILE_FIELDS) {
    if (r[f.key] && String(r[f.key]).trim() !== '') score += f.weight
  }
  score += menuCount === 0 ? 0 : menuCount < 3 ? 5 : MENU_WEIGHT
  return Math.min(score, 100)
}

// ─── Restaurant detail panel ───────────────────────────────────────────────────

function RestaurantDetailPanel({ r, access, onClose, onUpdate }: { r: any; access: AdminAccess; onClose: () => void; onUpdate: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const toast = useToast()
  const myTeam = restaurantReviewTeam(access)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState(false)
  const [menuItems, setMenuItems] = useState<any[]>([])
  const [loadingMenu, setLoadingMenu] = useState(true)
  const [updating, setUpdating] = useState(false)
  // A home cook's exact address is private (migration 20261232); the
  // restaurants team may read it for its checks.
  const [privateAddress, setPrivateAddress] = useState<string | null>(null)

  useEffect(() => {
    setPrivateAddress(null)
    if (r.type !== 'homecook') return
    let cancelled = false
    ;(supabase.from('restaurant_private_locations') as any)
      .select('address').eq('restaurant_id', r.id).maybeSingle()
      .then(({ data }: { data: { address: string | null } | null }) => { if (!cancelled) setPrivateAddress(data?.address ?? null) })
    return () => { cancelled = true }
  }, [r.id, r.type])

  useEffect(() => {
    async function fetchMenu() {
      setLoadingMenu(true)
      const { data } = await supabase.from('menu_items').select('*').eq('restaurant_id', r.id).order('category')
      setMenuItems(data || [])
      setLoadingMenu(false)
    }
    fetchMenu()
  }, [r.id])

  const menuByCategory = menuItems.reduce<Record<string, any[]>>((acc, item) => {
    const cat = item.category || t('w.adminDashboard.k56')
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(item)
    return acc
  }, {})

  const score = profileScore(r, menuItems.length)
  const scoreColor = score >= 80 ? 'bg-green-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500'
  const scoreText = score >= 80 ? 'text-green-600' : score >= 50 ? 'text-amber-600' : 'text-red-600'

  async function toggle(field: string) {
    setUpdating(true)
    const { error } = await (supabase.from('restaurants') as any).update({ [field]: !r[field] }).eq('id', r.id)
    setUpdating(false)
    if (error) toast.error(t('common.action_failed'))
    onUpdate()
  }

  // Both the quality and the sales team must approve; the database derives
  // is_verified from the two approvals (migration 20261227).
  async function review(decision: 'approve' | 'refuse' | 'withdraw') {
    if (decision === 'refuse' && !note.trim()) { setNoteError(true); return }
    if (decision === 'withdraw' && !(await confirm(t('w.validation.withdraw_confirm')))) return
    setUpdating(true)
    const { error } = await (supabase.rpc as any)('review_restaurant', { p_restaurant: r.id, p_decision: decision, p_note: note.trim() || null })
    setUpdating(false)
    if (error) { toast.error(`${t('w.validation.failed')} ${error.message}`); return }
    toast.success(t('w.validation.done'))
    onUpdate()
  }

  const INFO_ROWS = [
    { Icon: Store, label: t('w.adminDashboard.k51'), value: plainCuisineLabel(r.cuisine_label) || '—' },
    { Icon: MapPin, label: t('w.adminDashboard.k52'), value: r.location || '—' },
    { Icon: MapPin, label: t('w.adminDashboard.k21'), value: privateAddress
      ? <span>{privateAddress} <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted"><Lock size={11} />{t('w.adminDashboard.private_address')}</span></span>
      : r.address || <span className="text-red-500 text-xs">{t('w.adminDashboard.k58')}</span> },
    { Icon: Clock, label: t('w.adminDashboard.k53'), value: r.hours || <span className="text-red-500 text-xs">{t('w.adminDashboard.k58')}</span> },
    { Icon: Phone, label: t('w.adminDashboard.k20'), value: r.phone || <span className="text-red-500 text-xs">{t('w.adminDashboard.k58')}</span> },
    { Icon: MessageCircle, label: 'WhatsApp', value: r.whatsapp || <span className="text-red-500 text-xs">{t('w.adminDashboard.k58')}</span> },
    { Icon: Instagram, label: 'Instagram', value: r.instagram ? `@${r.instagram.replace('@', '')}` : <span className="text-red-500 text-xs">{t('w.adminDashboard.k58')}</span> },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-xl h-full bg-white border-l border-black/[0.05] overflow-y-auto flex flex-col shadow-2xl">
        <div className="sticky top-0 bg-white border-b border-black/[0.05] px-6 py-4 flex items-start justify-between z-10">
          <div>
            <h3 className="t-h4 text-dark leading-tight">{r.name}</h3>
            <p className="text-muted text-xs mt-0.5">{r.profiles?.full_name || r.profiles?.email || t('w.adminDashboard.k59')}</p>
          </div>
          <button onClick={onClose} className="text-muted hover:text-dark transition-colors p-2 rounded-lg hover:bg-cream">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 px-6 py-5 space-y-6">
          {/* Completion score */}
          <div className="bg-cream rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-dark">{t('w.adminDashboard.k60')}</span>
              <span className={`text-2xl font-bold ${scoreText}`}>{score}%</span>
            </div>
            <div className="h-2.5 bg-black/[0.06] rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${scoreColor}`} style={{ width: `${score}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {PROFILE_FIELDS.map(f => {
                const filled = r[f.key] && String(r[f.key]).trim() !== ''
                return (
                  <div key={f.key} className={`flex items-center gap-1.5 text-xs rounded-lg px-2 py-1 ${filled ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                    {filled ? <CheckCircle size={10} /> : <XCircle size={10} />}
                    {f.label}
                  </div>
                )
              })}
              <div className={`flex items-center gap-1.5 text-xs rounded-lg px-2 py-1 ${menuItems.length >= 3 ? 'bg-green-50 text-green-700' : menuItems.length > 0 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600'}`}>
                {menuItems.length >= 3 ? <CheckCircle size={10} /> : <XCircle size={10} />}
                {t('w.adminDashboard.k61')}{menuItems.length})
              </div>
            </div>
          </div>

          {/* Description */}
          {r.description && (
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-2">{t('w.adminDashboard.k50')}</p>
              <p className="text-sm text-dark leading-relaxed bg-cream rounded-xl px-4 py-3">{r.description}</p>
            </div>
          )}

          {/* Info rows */}
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-3">{t('w.adminDashboard.k17')}</p>
            <div className="bg-cream rounded-xl divide-y divide-black/[0.05]">
              {INFO_ROWS.map(({ Icon, label, value }) => (
                <div key={label} className="flex items-center gap-3 px-4 py-3">
                  <Icon size={14} className="text-muted flex-shrink-0" />
                  <span className="text-muted text-xs w-24 flex-shrink-0">{label}</span>
                  <span className="text-sm text-dark flex-1">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Menu */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <p className="text-xs font-bold uppercase tracking-widest text-[#a8481c]">{t('w.adminDashboard.k62')}</p>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${menuItems.length === 0 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                {menuItems.length} {t('w.adminDashboard.k63')}{menuItems.length !== 1 ? 's' : ''}
              </span>
            </div>
            {loadingMenu ? (
              <div className="text-center py-4 text-muted text-sm">{t('w.adminDashboard.k64')}</div>
            ) : menuItems.length === 0 ? (
              <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-4 text-center">
                <Utensils size={24} className="text-red-400 mx-auto mb-2 opacity-60" />
                <p className="text-red-600 text-sm font-medium">{t('w.adminDashboard.k65')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {Object.entries(menuByCategory).map(([cat, items]) => (
                  <div key={cat} className="bg-cream rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-[#a8481c]/10">
                      <p className="text-xs font-bold uppercase tracking-widest text-[#a8481c]">{cat}</p>
                    </div>
                    {items.map(item => (
                      <div key={item.id} className="flex items-center justify-between px-4 py-2.5 border-t border-black/[0.05]">
                        <div>
                          <span className="text-sm text-dark font-medium">{item.name}</span>
                          {item.description && <p className="text-xs text-muted mt-0.5 line-clamp-1">{item.description}</p>}
                        </div>
                        <span className="text-[#a8481c] text-sm font-semibold ml-4 flex-shrink-0">
                          {Number(item.price).toFixed(2)} MAD
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action footer */}
        <div className="sticky bottom-0 bg-white border-t border-black/[0.05] px-6 py-4 space-y-3">
          <ValidationStatus r={r} />
          <p className="text-xs text-muted leading-relaxed">{access.isSuperAdmin ? t('w.validation.super_rule') : t('w.validation.rule')}</p>

          {myTeam && (
            <div className="space-y-2">
              <textarea
                value={note}
                onChange={e => { setNote(e.target.value); setNoteError(false) }}
                rows={2}
                placeholder={t('w.validation.note_ph')}
                className={`w-full bg-cream border rounded-xl px-3 py-2 text-sm text-dark outline-none resize-none ${noteError ? 'border-red-400' : 'border-black/[0.08] focus:border-[#a8481c]'}`}
              />
              {noteError && <p className="text-xs text-red-600">{t('w.validation.note_required')}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => review('approve')}
                  disabled={updating}
                  className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white font-semibold py-2.5 rounded-xl transition-colors disabled:opacity-60 text-sm"
                >
                  <CheckCircle size={16} /> {t('w.validation.approve')}
                </button>
                <button
                  onClick={() => review('refuse')}
                  disabled={updating}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border border-red-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-60"
                >
                  <XCircle size={16} /> {t('w.validation.refuse')}
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => toggle('is_active')}
              disabled={updating || (!r.is_active && !r.is_verified)}
              title={!r.is_active && !r.is_verified ? t('w.validation.activate_locked') : undefined}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 border ${r.is_active ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-green-200 text-green-700 hover:bg-green-50'}`}
            >
              {r.is_active ? t('w.adminDashboard.k68') : t('w.adminDashboard.k69')}
            </button>
            {access.isSuperAdmin && (r.quality_approved_at || r.sales_approved_at) && (
              <button
                onClick={() => review('withdraw')}
                disabled={updating}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border border-amber-200 text-amber-700 hover:bg-amber-50 transition-colors disabled:opacity-60"
              >
                <XCircle size={14} /> {t('w.validation.withdraw')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Where each team stands on a restaurant: approved, refused (with reason) or pending. */
function teamState(r: any, team: 'quality' | 'sales'): 'approved' | 'refused' | 'waiting' {
  if (r[`${team}_approved_at`]) return 'approved'
  return r[`${team}_note`] ? 'refused' : 'waiting'
}
const STATE_STYLE = {
  approved: 'bg-green-100 text-green-700',
  refused: 'bg-red-100 text-red-700',
  waiting: 'bg-amber-100 text-amber-700',
} as const

function ValidationChips({ r }: { r: any }) {
  const { t } = useTranslation()
  return (
    <div className="flex gap-1">
      {(['quality', 'sales'] as const).map(team => {
        const st = teamState(r, team)
        return (
          <span key={team} title={t(`w.validation.${st}`)} className={`text-[0.65rem] font-semibold px-2 py-0.5 rounded-full ${STATE_STYLE[st]}`}>
            {st === 'approved' ? '✓' : st === 'refused' ? '✕' : '…'} {t(`w.validation.${team}`)}
          </span>
        )
      })}
    </div>
  )
}

function ValidationStatus({ r }: { r: any }) {
  const { t } = useTranslation()
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-widest text-[#a8481c] mb-2">{t('w.validation.title')}</p>
      <div className="grid grid-cols-2 gap-2">
        {(['quality', 'sales'] as const).map(team => {
          const st = teamState(r, team)
          const at = r[`${team}_approved_at`]
          const note = r[`${team}_note`]
          return (
            <div key={team} className="bg-cream rounded-xl px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-dark">{t(`w.validation.${team}`)}</span>
                <span className={`text-[0.65rem] font-semibold px-2 py-0.5 rounded-full ${STATE_STYLE[st]}`}>{t(`w.validation.${st}`)}</span>
              </div>
              {at && <p className="text-[0.7rem] text-muted mt-1">{formatDate(at)}</p>}
              {note && <p className="text-xs text-dark mt-1 leading-snug">{note}</p>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Section 3: Restaurants ────────────────────────────────────────────────────

const RESTAURANTS_PAGE_SIZE = 20

function SectionRestaurants({ access }: { access: AdminAccess }) {
  const { t } = useTranslation()
  const [restaurants, setRestaurants] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('tous')
  const [page, setPage] = useState(0)
  const [selectedRestaurant, setSelectedRestaurant] = useState<any | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(id)
  }, [search])

  useEffect(() => { setPage(0) }, [statusFilter, debouncedSearch])

  const fetchRestaurants = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, statusFilter, debouncedSearch])
    const known = peekSnapshot<any>('admin-SectionRestaurants', snapKey)
    if (known) { setRestaurants(known.setRestaurants); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * RESTAURANTS_PAGE_SIZE
      const to = from + RESTAURANTS_PAGE_SIZE - 1
      let query = supabase.from('restaurants').select('*, profiles!owner_id(full_name, email)', { count: 'exact' })
      if (statusFilter === 'pending') query = query.eq('is_verified', false)
      else if (statusFilter === 'verified') query = query.eq('is_verified', true)
      else if (statusFilter === 'inactive') query = query.eq('is_active', false)
      if (debouncedSearch) {
        const term = ilikeTerm(debouncedSearch)
        if (term) query = query.or(`name.ilike.${term},location.ilike.${term}`)
      }
      const { data, error: err, count } = await query.order('created_at', { ascending: false }).range(from, to)
      if (err) throw err
      setRestaurants(data || [])
      setTotal(count ?? 0)
      keepSnapshot('admin-SectionRestaurants', snapKey, { setRestaurants: data || [], setTotal: count ?? 0 })
    } catch (err) {
      setError((err as Error).message || t('w.adminDashboard.k1'))
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, debouncedSearch])

  useEffect(() => { fetchRestaurants() }, [fetchRestaurants])
  const totalPages = Math.max(1, Math.ceil(total / RESTAURANTS_PAGE_SIZE))

  const statusFilters = [
    { key: 'tous', label: t('w.adminDashboard.k31') },
    { key: 'pending', label: t('w.adminDashboard.k13') },
    { key: 'verified', label: t('w.adminDashboard.k71') },
    { key: 'inactive', label: t('w.adminDashboard.k72') },
  ]

  return (
    <div>
      <h2 className="t-h2 text-dark mb-6">{t('w.adminDashboard.k3')}</h2>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('w.adminDashboard.k73')}
            className="w-full bg-white border border-black/[0.08] rounded-xl pl-9 pr-3 py-2.5 text-sm text-dark placeholder-muted outline-none focus:border-[#1f1a17] focus:border-[#a8481c]"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {statusFilters.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${statusFilter === key ? 'bg-[#a8481c] text-white shadow-sm' : 'bg-white text-muted border border-black/[0.08] hover:border-[#a8481c]/40'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button onClick={fetchRestaurants} className="p-2.5 rounded-xl bg-white border border-black/[0.08] text-muted hover:text-[#a8481c] hover:border-[#a8481c]/40 transition-colors" title={t('w.adminDashboard.k36')}>
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && <ErrorMsg msg={error} />}
      {loading ? <SkeletonRestaurantList /> : restaurants.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k74')} />
      ) : (
        <div className="space-y-2">
          {restaurants.map((r) => (
            <div
              key={r.id}
              onClick={() => setSelectedRestaurant(r)}
              className="bg-white hover:bg-cream/50 border border-black/[0.05] hover:border-[#a8481c]/30 rounded-2xl px-5 py-4 cursor-pointer transition-all flex items-center gap-4 shadow-sm"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-dark font-semibold text-sm truncate">{r.name}</span>
                </div>
                <p className="text-muted text-xs truncate">
                  {plainCuisineLabel(r.cuisine_label)} · {r.location || '—'} · {r.profiles?.full_name || r.profiles?.email || '—'}
                </p>
              </div>

              <div className="flex-shrink-0 text-center w-14">
                <CompletionRing restaurant={r} />
              </div>

              <div className="flex-shrink-0 flex flex-col items-end gap-1">
                {r.is_verified
                  ? <span className="text-[0.65rem] font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">{t('w.adminDashboard.k12')}</span>
                  : <ValidationChips r={r} />
                }
                {!r.is_active && <span className="text-[0.65rem] text-red-600 bg-red-100 px-2 py-0.5 rounded-full">{t('w.adminDashboard.k75')}</span>}
              </div>

              <ChevronRight size={16} className="text-muted flex-shrink-0" />
            </div>
          ))}
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}

      {selectedRestaurant && (
        <RestaurantDetailPanel
          r={selectedRestaurant}
          access={access}
          onClose={() => setSelectedRestaurant(null)}
          onUpdate={async () => { await fetchRestaurants(); setSelectedRestaurant(null) }}
        />
      )}
    </div>
  )
}

function CompletionRing({ restaurant: r }: { restaurant: any }) {
  const [menuCount, setMenuCount] = useState<number | null>(null)
  useEffect(() => {
    supabase.from('menu_items').select('*', { count: 'exact', head: true }).eq('restaurant_id', r.id)
      .then(({ count }) => setMenuCount(count || 0))
  }, [r.id])

  const score = menuCount !== null ? profileScore(r, menuCount) : null
  const color = score === null ? '#9b97b3' : score >= 80 ? '#16a34a' : score >= 50 ? '#d97706' : '#dc2626'

  return (
    <div className="relative w-10 h-10 mx-auto">
      <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
        <circle cx="18" cy="18" r="14" fill="none" stroke="#0000000a" strokeWidth="3" />
        {score !== null && (
          <circle cx="18" cy="18" r="14" fill="none" stroke={color} strokeWidth="3"
            strokeDasharray={`${(score / 100) * 87.96} 87.96`}
            strokeLinecap="round" />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold" style={{ color }}>
        {score !== null ? `${score}%` : '…'}
      </span>
    </div>
  )
}

// ─── Section 4: Commandes ──────────────────────────────────────────────────────

const ORDERS_PAGE_SIZE = 20

function SectionOrders({ canEdit = true }: { canEdit?: boolean }) {
  const { t } = useTranslation()
  const toast = useToast()
  const [orders, setOrders] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('tous')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(id)
  }, [search])

  useEffect(() => { setPage(0) }, [statusFilter, debouncedSearch])

  const fetchOrders = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, statusFilter, debouncedSearch])
    const known = peekSnapshot<any>('admin-SectionOrders', snapKey)
    if (known) { setOrders(known.setOrders); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * ORDERS_PAGE_SIZE
      const to = from + ORDERS_PAGE_SIZE - 1
      // Search spans embedded tables (restaurant name / customer name+email), so both
      // relations must be !inner for the dotted-path or() filter below to apply.
      let query = supabase
        .from('orders')
        .select('*, restaurant:restaurants!inner(name, flag), customer:profiles!orders_customer_id_fkey!inner(full_name, email)', { count: 'exact' })
      if (statusFilter !== 'tous') query = query.eq('status', statusFilter)
      if (debouncedSearch) {
        const term = ilikeTerm(debouncedSearch)
        if (term) query = query.or(`restaurant.name.ilike.${term},customer.full_name.ilike.${term},customer.email.ilike.${term}`)
      }
      const { data, error: err, count } = await query.order('created_at', { ascending: false }).range(from, to)
      if (err) throw err
      setOrders(data || [])
      setTotal(count ?? 0)
      keepSnapshot('admin-SectionOrders', snapKey, { setOrders: data || [], setTotal: count ?? 0 })
    } catch (err) {
      setError((err as Error).message || t('w.adminDashboard.k1'))
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, debouncedSearch])

  useEffect(() => { fetchOrders() }, [fetchOrders])
  const totalPages = Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE))

  const updateStatus = async (orderId: string, status: string) => {
    const { error } = await (supabase.from('orders') as any).update({ status }).eq('id', orderId)
    if (error) toast.error(t('common.action_failed'))
    fetchOrders()
  }

  const statusFilters = [
    { key: 'tous', label: t('w.adminDashboard.k76') },
    { key: 'pending', label: t('w.adminDashboard.k13') },
    { key: 'confirmed', label: t('w.adminDashboard.k77') },
    { key: 'preparing', label: t('w.adminDashboard.k78') },
    { key: 'delivered', label: t('w.adminDashboard.k79') },
    { key: 'cancelled', label: t('w.adminDashboard.k80') },
  ]

  const statusBadge = (status: string): string => {
    const map: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      confirmed: 'bg-blue-100 text-blue-700',
      preparing: 'bg-orange-100 text-orange-700',
      ready: 'bg-purple-100 text-purple-700',
      delivered: 'bg-green-100 text-green-700',
      cancelled: 'bg-red-100 text-red-700',
    }
    return map[status] || 'bg-gray-100 text-gray-600'
  }

  return (
    <div>
      <h2 className="t-h2 text-dark mb-6">{t('w.adminDashboard.k4')}</h2>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('w.adminDashboard.k81')}
            className="w-full bg-white border border-black/[0.08] rounded-xl pl-9 pr-3 py-2.5 text-sm text-dark placeholder-muted outline-none focus:border-[#1f1a17] focus:border-[#a8481c]"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {statusFilters.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${statusFilter === key ? 'bg-[#a8481c] text-white shadow-sm' : 'bg-white text-muted border border-black/[0.08] hover:border-[#a8481c]/40'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button onClick={fetchOrders} className="p-2.5 rounded-xl bg-white border border-black/[0.08] text-muted hover:text-[#a8481c] hover:border-[#a8481c]/40 transition-colors" title={t('w.adminDashboard.k36')}>
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && <ErrorMsg msg={error} />}
      {loading ? <SkeletonTable rows={7} cols={6} /> : orders.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k82')} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-black/[0.05] shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-cream text-muted text-left">
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k83')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k44')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k84')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k85')}</th>
                <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k86')}</th>
                {canEdit && <th className="px-4 py-3 font-medium">{t('w.adminDashboard.k40')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05]">
              {orders.map((o) => (
                <tr key={o.id} className="bg-white hover:bg-cream/50 transition-colors">
                  <td className="px-4 py-3 text-dark font-medium">{o.restaurant?.name || '—'}</td>
                  <td className="px-4 py-3 text-muted">{o.customer?.full_name || o.customer?.email || '—'}</td>
                  <td className="px-4 py-3 text-dark font-semibold whitespace-nowrap">{Number(o.total ?? 0).toFixed(2)} MAD</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${statusBadge(o.status)}`}>{o.status}</span>
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDate(o.created_at)}</td>
                  {canEdit && <td className="px-4 py-3">
                    <select
                      value={o.status}
                      onChange={(e) => updateStatus(o.id, e.target.value)}
                      className="text-xs bg-cream border border-black/[0.08] rounded-lg px-2 py-1.5 text-dark outline-none focus:border-[#1f1a17]"
                    >
                      <option value="pending">{t('w.adminDashboard.k13')}</option>
                      <option value="confirmed">{t('w.adminDashboard.k87')}</option>
                      <option value="preparing">{t('w.adminDashboard.k78')}</option>
                      <option value="ready">{t('w.adminDashboard.k88')}</option>
                      <option value="delivered">{t('w.adminDashboard.k89')}</option>
                      <option value="cancelled">{t('w.adminDashboard.k90')}</option>
                    </select>
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}
    </div>
  )
}

// ─── Section 5: Avis ──────────────────────────────────────────────────────────

const REVIEWS_PAGE_SIZE = 20

function SectionReviews() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const [lowOnly, setLowOnly] = useState(false)
  const [reviews, setReviews] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)

  const fetchReviews = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, lowOnly])
    const known = peekSnapshot<any>('admin-SectionReviews', snapKey)
    if (known) { setReviews(known.setReviews); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * REVIEWS_PAGE_SIZE
      const to = from + REVIEWS_PAGE_SIZE - 1
      const { data, error: err, count } = await supabase
        .from('reviews')
        .select('*, restaurant:restaurants(name, flag), user:profiles!reviews_user_id_fkey(full_name, email)', { count: 'exact' })
        .lte('rating', lowOnly ? 2 : 5)
        .order('created_at', { ascending: false })
        .range(from, to)
      if (err) throw err
      setReviews(data || [])
      setTotal(count ?? 0)
      keepSnapshot('admin-SectionReviews', snapKey, { setReviews: data || [], setTotal: count ?? 0 })
    } catch (err) {
      setError((err as Error).message || t('w.adminDashboard.k1'))
    } finally {
      setLoading(false)
    }
  }, [page, lowOnly])

  useEffect(() => { fetchReviews() }, [fetchReviews])
  useEffect(() => { setPage(0) }, [lowOnly])
  const totalPages = Math.max(1, Math.ceil(total / REVIEWS_PAGE_SIZE))

  const deleteReview = async (id: string) => {
    if (!(await confirm(t('w.adminDashboard.k91')))) return
    const { error } = await supabase.from('reviews').delete().eq('id', id)
    if (error) toast.error(t('common.action_failed'))
    fetchReviews()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="t-h2 text-dark">{t('w.adminDashboard.k5')}</h2>
        <button onClick={() => setLowOnly(v => !v)} aria-pressed={lowOnly}
          className="ml-auto mr-2 rounded-full px-4 py-2 text-sm font-semibold border-[1.5px] transition-colors"
          style={lowOnly ? { backgroundColor: '#1f1a17', borderColor: '#1f1a17', color: '#fff' } : { borderColor: '#d9cfc2', color: '#1f1a17' }}>
          {t('w.ins.low_only')}
        </button>
        <button onClick={fetchReviews} className="p-2.5 rounded-xl bg-white border border-black/[0.08] text-muted hover:text-[#a8481c] hover:border-[#a8481c]/40 transition-colors" title={t('w.adminDashboard.k36')}>
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && <ErrorMsg msg={error} />}
      {loading ? <SkeletonReviews /> : reviews.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k25')} />
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#b9562a] to-[#8f3d17] flex items-center justify-center text-white font-bold text-xs shrink-0">
                      {(r.user?.full_name || r.user?.email || '?')[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dark">{r.user?.full_name || r.user?.email || '—'}</p>
                      <p className="text-xs text-muted">{r.restaurant?.name || '—'} · {formatDate(r.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 mb-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={14} className={i < r.rating ? 'text-amber-500 fill-amber-500' : 'text-gray-300'} />
                    ))}
                  </div>
                  {r.text && <p className="text-sm text-dark/80 leading-relaxed">{r.text}</p>}
                </div>
                <button
                  onClick={() => deleteReview(r.id)}
                  className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors shrink-0"
                  title={t('w.adminDashboard.k92')}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}
    </div>
  )
}

// ─── Section: Messages de contact ──────────────────────────────────────────────

const MESSAGES_PAGE_SIZE = 20
const MESSAGE_STATUS_FILTERS = ['all', 'new', 'read', 'archived']
const MESSAGE_STATUS_LABEL: Record<string, string> = { get all() { return i18n.t('w.adminDashboard.k31') }, get new() { return i18n.t('w.adminDashboard.k93') }, get read() { return i18n.t('w.adminDashboard.k94') }, get archived() { return i18n.t('w.adminDashboard.k95') } }
const MESSAGE_STATUS_BADGE: Record<string, string> = {
  new: 'bg-[#a8481c]/10 text-[#a8481c]',
  read: 'bg-gray-100 text-gray-500',
  archived: 'bg-gray-100 text-gray-400',
}

function SectionMessages() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const [messages, setMessages] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [statusFilter, setStatusFilter] = useState('all')
  const [prospectsOnly, setProspectsOnly] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const fetchMessages = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, statusFilter, prospectsOnly])
    const known = peekSnapshot<any>('admin-SectionMessages', snapKey)
    if (known) { setMessages(known.setMessages); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * MESSAGES_PAGE_SIZE
      const to = from + MESSAGES_PAGE_SIZE - 1
      let query = supabase.from('contact_messages').select('*', { count: 'exact' })
      if (statusFilter !== 'all') query = query.eq('status', statusFilter)
      if (prospectsOnly) query = query.in('reason', [i18n.t('contact_page.reason_vendor', { lng: 'fr' }), i18n.t('contact_page.reason_vendor', { lng: 'en' })])
      const { data, error: err, count } = await query.order('created_at', { ascending: false }).range(from, to)
      if (err) throw err
      setMessages(data || [])
      setTotal(count ?? 0)
      keepSnapshot('admin-SectionMessages', snapKey, { setMessages: data || [], setTotal: count ?? 0 })
    } catch (err) {
      setError((err as Error).message || t('w.adminDashboard.k1'))
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, prospectsOnly])

  useEffect(() => { fetchMessages() }, [fetchMessages])
  useEffect(() => { setPage(0) }, [statusFilter, prospectsOnly])
  const totalPages = Math.max(1, Math.ceil(total / MESSAGES_PAGE_SIZE))

  async function toggleExpand(m: any) {
    const next = expanded === m.id ? null : m.id
    setExpanded(next)
    if (next && m.status === 'new') {
      const { error } = await (supabase.from('contact_messages') as any).update({ status: 'read' }).eq('id', m.id)
      if (error) return
      setMessages(prev => prev.map(x => x.id === m.id ? { ...x, status: 'read' } : x))
    }
  }

  async function archiveMessage(id: string) {
    const { error } = await (supabase.from('contact_messages') as any).update({ status: 'archived' }).eq('id', id)
    if (error) { toast.error(t('common.action_failed')); return }
    setMessages(prev => prev.map(x => x.id === id ? { ...x, status: 'archived' } : x))
    toast.success(t('w.adminDashboard.k96'))
  }

  async function deleteMessage(id: string) {
    if (!(await confirm(t('w.adminDashboard.k97')))) return
    const { error } = await supabase.from('contact_messages').delete().eq('id', id)
    if (error) { toast.error(t('common.action_failed')); return }
    setMessages(prev => prev.filter(x => x.id !== id))
    setTotal(t => Math.max(0, t - 1))
    toast.success(t('w.adminDashboard.k98'))
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h2 className="t-h2 text-dark">{t('w.adminDashboard.k99')}</h2>
        <button onClick={fetchMessages} className="p-2.5 rounded-xl bg-white border border-black/[0.08] text-muted hover:text-[#a8481c] hover:border-[#a8481c]/40 transition-colors" title={t('w.adminDashboard.k36')}>
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <button onClick={() => setProspectsOnly(v => !v)} aria-pressed={prospectsOnly}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${prospectsOnly ? 'bg-[#a8481c] text-white border-[#a8481c]' : 'bg-white text-[#a8481c] border-[#a8481c]/40'}`}>
          {t('w.ins.prospects')}
        </button>
        {MESSAGE_STATUS_FILTERS.map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              statusFilter === s ? 'bg-dark text-white border-dark' : 'bg-white text-gray-500 border-black/[0.08] hover:text-dark'
            }`}>
            {MESSAGE_STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      {error && <ErrorMsg msg={error} />}
      {loading ? <SkeletonReviews /> : messages.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k100')} />
      ) : (
        <div className="space-y-3">
          {messages.map(m => {
            const isExpanded = expanded === m.id
            return (
              <div key={m.id} className="bg-white rounded-2xl border border-black/[0.05] shadow-sm overflow-hidden">
                <button onClick={() => toggleExpand(m)} className="w-full flex items-start justify-between gap-3 p-5 text-left hover:bg-cream/50 transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="text-sm font-semibold text-dark">{m.name}</p>
                      <span className={`text-[0.65rem] font-bold px-2 py-0.5 rounded-full ${MESSAGE_STATUS_BADGE[m.status]}`}>
                        {MESSAGE_STATUS_LABEL[m.status]}
                      </span>
                    </div>
                    <p className="text-xs text-muted">{m.email}{m.reason ? ` · ${m.reason}` : ''} · {formatDate(m.created_at)}</p>
                    {!isExpanded && <p className="text-sm text-dark/70 mt-2 truncate">{m.message}</p>}
                  </div>
                  <ChevronRight size={16} className={`text-muted flex-shrink-0 mt-1 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                </button>
                {isExpanded && (
                  <div className="px-5 pb-5 border-t border-black/[0.05] pt-4">
                    <p className="text-sm text-dark/80 leading-relaxed whitespace-pre-wrap mb-4">{m.message}</p>
                    <div className="flex gap-2 flex-wrap">
                      <a href={`mailto:${m.email}`} className="text-xs font-semibold px-3 py-2 rounded-lg border border-black/10 text-dark hover:border-[#a8481c]/40 hover:text-[#a8481c] transition-colors flex items-center gap-1.5">
                        <Mail size={13} /> {t('w.adminDashboard.k101')}
                      </a>
                      {m.status !== 'archived' && (
                        <button onClick={() => archiveMessage(m.id)} className="text-xs font-semibold px-3 py-2 rounded-lg border border-black/10 text-muted hover:text-dark transition-colors">
                          {t('w.adminDashboard.k102')}
                        </button>
                      )}
                      <button onClick={() => deleteMessage(m.id)} className="text-xs font-semibold px-3 py-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors flex items-center gap-1.5">
                        <Trash2 size={13} /> {t('w.adminDashboard.k48')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}
    </div>
  )
}

// ─── Section 7: Équipe ─────────────────────────────────────────────────────────

const TEAM_FORM_INIT = {
  initials: '', name: '', role: '', origin: '',
  bio: '', avatar_bg: '', sort_order: 0, is_active: true,
}

const TEAM_PAGE_SIZE = 18

function SectionTeam() {
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const [members, setMembers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [showForm, setShowForm] = useState(false)
  const [editingMember, setEditingMember] = useState<any | null>(null)
  const [form, setForm] = useState(TEAM_FORM_INIT)
  const [saving, setSaving] = useState(false)

  const fetchMembers = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page])
    const known = peekSnapshot<any>('admin-SectionTeam', snapKey)
    if (known) { setMembers(known.setMembers); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * TEAM_PAGE_SIZE
      const to = from + TEAM_PAGE_SIZE - 1
      const { data, error: err, count } = await supabase.from('team').select('*', { count: 'exact' }).order('sort_order').range(from, to)
      if (err) throw err
      setMembers(data || [])
      setTotal(count ?? 0)
      keepSnapshot('admin-SectionTeam', snapKey, { setMembers: data || [], setTotal: count ?? 0 })
    } catch (err) {
      setError((err as Error).message || t('w.adminDashboard.k1'))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { fetchMembers() }, [fetchMembers])
  const totalPages = Math.max(1, Math.ceil(total / TEAM_PAGE_SIZE))

  const openAdd = () => { setEditingMember(null); setForm(TEAM_FORM_INIT); setShowForm(true) }
  const openEdit = (m: any) => {
    setEditingMember(m)
    setForm({
      initials: m.initials || '', name: m.name || '', role: m.role || '',
      origin: m.origin || '', bio: m.bio || '', avatar_bg: m.avatar_bg || '',
      sort_order: m.sort_order ?? 0, is_active: m.is_active ?? true,
    })
    setShowForm(true)
  }
  const cancelForm = () => { setShowForm(false); setEditingMember(null); setForm(TEAM_FORM_INIT) }
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    const checked = (e.target as HTMLInputElement).checked
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        initials: form.initials.slice(0, 2), name: form.name, role: form.role,
        origin: form.origin, bio: form.bio, avatar_bg: form.avatar_bg,
        sort_order: Number(form.sort_order), is_active: form.is_active,
      }
      let err
      if (editingMember) {
        ({ error: err } = await (supabase.from('team') as any).update(payload).eq('id', editingMember.id))
      } else {
        ({ error: err } = await (supabase.from('team') as any).insert(payload))
      }
      if (err) throw err
      cancelForm()
      await fetchMembers()
    } catch (err) {
      toast.error((err as Error).message || 'Erreur')
    } finally {
      setSaving(false)
    }
  }

  const deleteMember = async (m: any) => {
    if (!(await confirm(t('w.tpl.member_delete', { name: m.name })))) return
    const { error } = await supabase.from('team').delete().eq('id', m.id)
    if (error) toast.error(t('common.action_failed'))
    fetchMembers()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="t-h2 text-dark">{t('w.adminDashboard.k126')}</h2>
        <button onClick={openAdd} className="flex items-center gap-2 px-4 py-2.5 bg-[#a8481c] text-white rounded-xl font-semibold text-sm hover:bg-[#8f3d17] transition-colors shadow-sm">
          <Plus className="w-4 h-4" />
          {t('w.adminDashboard.k127')}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#a8481c]/20 p-6 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 shadow-sm">
          <h3 className="col-span-full t-h4 text-dark mb-1">
            {editingMember ? t('w.adminDashboard.k128') : t('w.adminDashboard.k129')}
          </h3>
          {[
            { name: 'initials', label: t('w.adminDashboard.k130'), required: true, maxLength: 2 },
            { name: 'name', label: t('w.adminDashboard.k107'), required: true },
            { name: 'role', label: t('w.adminDashboard.k131'), required: true },
            { name: 'origin', label: t('w.adminDashboard.k132') },
            { name: 'avatar_bg', label: t('w.adminDashboard.k133') },
          ].map(({ name, label, required, maxLength }) => (
            <div key={name} className="flex flex-col gap-1">
              <label className="text-xs text-muted font-medium">{label}</label>
              <input
                type="text" name={name} value={String((form as Record<string, unknown>)[name] ?? '')} onChange={handleChange}
                required={required} maxLength={maxLength}
                className="bg-cream border border-black/[0.08] rounded-xl px-3 py-2.5 text-sm text-dark placeholder-muted outline-none focus:border-[#1f1a17] focus:border-[#a8481c]"
              />
            </div>
          ))}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted font-medium">{t('w.adminDashboard.k117')}</label>
            <input type="number" name="sort_order" value={form.sort_order} onChange={handleChange}
              className="bg-cream border border-black/[0.08] rounded-xl px-3 py-2.5 text-sm text-dark outline-none focus:border-[#1f1a17]" />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
            <label className="text-xs text-muted font-medium">{t('w.adminDashboard.k134')}</label>
            <textarea name="bio" value={form.bio} onChange={handleChange} rows={3}
              className="bg-cream border border-black/[0.08] rounded-xl px-3 py-2.5 text-sm text-dark placeholder-muted outline-none focus:border-[#1f1a17] resize-none" />
          </div>
          <div className="flex items-center gap-2 self-center">
            <input type="checkbox" id="team_active" name="is_active" checked={form.is_active} onChange={handleChange} className="w-4 h-4 accent-[#a8481c]" />
            <label htmlFor="team_active" className="text-sm text-muted">{t('w.adminDashboard.k118')}</label>
          </div>
          <div className="col-span-full flex gap-3">
            <button type="submit" disabled={saving}
              className="px-5 py-2.5 bg-[#a8481c] text-white rounded-xl font-semibold text-sm hover:bg-[#8f3d17] disabled:opacity-60 transition-colors">
              {saving ? t('w.adminDashboard.k119') : t('w.adminDashboard.k120')}
            </button>
            <button type="button" onClick={cancelForm}
              className="px-5 py-2.5 bg-cream text-muted rounded-xl text-sm hover:bg-cream2 transition-colors border border-black/[0.08]">
              {t('w.adminDashboard.k121')}
            </button>
          </div>
        </form>
      )}

      {error && <ErrorMsg msg={error} />}
      {loading ? <SkeletonTeam /> : members.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k135')} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl border border-black/[0.05] shadow-sm p-5 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
                  style={{ background: m.avatar_bg || 'linear-gradient(135deg, #f4a828, #a8481c)' }}>
                  {m.initials || '?'}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-dark truncate">{m.name}</p>
                  <p className="text-xs text-[#a8481c]">{m.role}</p>
                </div>
              </div>
              {m.origin && <p className="text-xs text-muted">{m.origin}</p>}
              {m.bio && <p className="text-sm text-muted line-clamp-2">{m.bio}</p>}
              <div className="flex gap-2 mt-auto pt-2 border-t border-black/[0.05]">
                <button onClick={() => openEdit(m)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#a8481c] bg-orange-50 hover:bg-orange-100 transition-colors font-medium">
                  <Pencil className="w-3 h-3" /> {t('w.adminDashboard.k125')}
                </button>
                <button onClick={() => deleteMember(m)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-red-600 bg-red-50 hover:bg-red-100 transition-colors font-medium">
                  <Trash2 className="w-3 h-3" /> {t('w.adminDashboard.k48')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}
    </div>
  )
}

// ─── Section 8 : Abonnements ──────────────────────────────────────────────────

// Payments are now confirmed automatically by youcanpay-webhook — this
// section is read-only history for support/audit purposes, no more manual
// approve/reject.
const SUBSCRIPTIONS_PAGE_SIZE = 20

function SectionSubscriptions() {
  const { t } = useTranslation()
  // "En attente" stays a single unbounded query (bounded in practice — only
  // currently in-flight payments); "Historique" grows without bound over
  // time, so only that list is paginated.
  const [pending, setPending] = useState<any[]>([])
  const [reviewed, setReviewed] = useState<any[]>([])
  const [reviewedTotal, setReviewedTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page])
    const known = peekSnapshot<any>('admin-SectionSubscriptions', snapKey)
    if (known) { setPending(known.setPending); setReviewed(known.setReviewed); setReviewedTotal(known.setReviewedTotal); setLoading(false) } else setLoading(true)

    setError(null)
    try {
      const from = page * SUBSCRIPTIONS_PAGE_SIZE
      const to = from + SUBSCRIPTIONS_PAGE_SIZE - 1
      const select = '*, profiles:vendor_id(full_name, email, restaurants!owner_id(name))'
      const [pendingRes, reviewedRes] = await Promise.all([
        supabase.from('subscription_payments').select(select).eq('status', 'pending').order('created_at', { ascending: false }),
        supabase.from('subscription_payments').select(select, { count: 'exact' }).neq('status', 'pending').order('created_at', { ascending: false }).range(from, to),
      ])
      if (pendingRes.error) throw pendingRes.error
      if (reviewedRes.error) throw reviewedRes.error
      setPending(pendingRes.data || [])
      setReviewed(reviewedRes.data || [])
      setReviewedTotal(reviewedRes.count ?? 0)
      keepSnapshot('admin-SectionSubscriptions', snapKey, { setPending: pendingRes.data || [], setReviewed: reviewedRes.data || [], setReviewedTotal: reviewedRes.count ?? 0 })
    } catch (e) {
      setError((e as Error).message || t('w.adminDashboard.k137'))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { load() }, [load])
  const totalPages = Math.max(1, Math.ceil(reviewedTotal / SUBSCRIPTIONS_PAGE_SIZE))

  function planBadge(plan: string) {
    const conf: Record<string, { bg: string; color: string; label: string; Icon: React.ElementType }> = {
      pro:     { bg: 'rgba(139,92,246,0.10)', color: '#7c3aed', label: 'Pro',     Icon: Sparkles },
      premium: { bg: 'rgba(168,72,28,0.10)',  color: '#a8481c', label: 'Premium', Icon: Crown },
      free:    { bg: 'rgba(80,70,64,0.08)',   color: '#80716a', label: t('w.adminDashboard.k140'), Icon: Zap },
    }
    const c = conf[plan] || conf.free
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full"
        style={{ backgroundColor: c.bg, color: c.color }}>
        <c.Icon size={10} /> {c.label}
      </span>
    )
  }

  function statusBadge(status: string) {
    if (status === 'pending')  return <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">{t('w.adminDashboard.k141')}</span>
    if (status === 'paid' || status === 'approved') return <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-green-50 text-green-600 border border-green-200">{t('w.adminDashboard.k142')}</span>
    if (status === 'rejected') return <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">{t('w.adminDashboard.k143')}</span>
    return null
  }

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-dark flex items-center gap-2">
            <Crown size={22} className="text-[#a8481c]" /> {t('w.adminDashboard.k144')}
          </h1>
          <p className="text-sm text-muted mt-1">{t('w.adminDashboard.k145')}</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg border text-sm hover:bg-gray-50 transition-colors"
          style={{ color: '#80716a', borderColor: 'rgba(80,70,64,0.20)' }}>
          <RefreshCw size={14} /> {t('w.adminDashboard.k36')}
        </button>
      </div>

      {error && <ErrorMsg msg={error} />}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="rounded-xl p-5 animate-pulse bg-white border border-black/[0.06] flex gap-4">
              <div className="w-10 h-10 rounded-full bg-black/[0.06] flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="w-1/3 h-4 rounded bg-black/[0.06]" />
                <div className="w-1/2 h-3 rounded bg-black/[0.06]" />
              </div>
            </div>
          ))}
        </div>
      ) : pending.length === 0 && reviewed.length === 0 ? (
        <div className="rounded-xl p-10 text-center bg-white border border-black/[0.06]">
          <Crown size={36} className="mx-auto mb-2 text-gray-200" />
          <p className="text-sm text-muted">{t('w.adminDashboard.k146')}</p>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-dark">{t('w.adminDashboard.k141')}</h2>
                <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">
                  {pending.length}
                </span>
              </div>
              <div className="space-y-2">
                {pending.map(p => {
                  const vendorName = p.profiles?.full_name || p.profiles?.email || '—'
                  const restName   = p.profiles?.restaurants?.[0]?.name || '—'
                  return (
                    <div key={p.id} className="rounded-xl p-4 bg-white flex items-start gap-4 flex-wrap"
                      style={{ border: '1px solid rgba(0,0,0,0.07)' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ backgroundColor: 'rgba(168,72,28,0.10)', color: '#a8481c' }}>
                        {vendorName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <p className="text-sm font-medium text-dark">{vendorName}</p>
                          <span className="text-muted text-xs">→</span>
                          {planBadge(p.plan)}
                          {statusBadge(p.status)}
                        </div>
                        <p className="text-xs text-muted">{restName} · {p.amount ? `${p.amount} MAD` : ''} · {formatDate(p.created_at)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* ── Historique ──────────────────────────────── */}
          {reviewed.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-dark">{t('w.adminDashboard.k147')}</h2>
              <div className="space-y-2">
                {reviewed.map(p => {
                  const vendorName = p.profiles?.full_name || p.profiles?.email || '—'
                  const restName   = p.profiles?.restaurants?.[0]?.name || '—'
                  return (
                    <div key={p.id} className="rounded-xl p-4 bg-white flex items-start gap-4 flex-wrap opacity-80"
                      style={{ border: '1px solid rgba(0,0,0,0.07)' }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ backgroundColor: 'rgba(80,70,64,0.08)', color: '#80716a' }}>
                        {vendorName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <p className="text-sm font-medium text-dark">{vendorName}</p>
                          <span className="text-muted text-xs">→</span>
                          {planBadge(p.plan)}
                          {statusBadge(p.status)}
                        </div>
                        <p className="text-xs text-muted">{restName} · {p.amount ? `${p.amount} MAD` : ''} · {formatDate(p.created_at)}</p>
                      </div>
                      {p.reviewed_at && (
                        <span className="text-xs text-muted flex-shrink-0">{formatDate(p.reviewed_at)}</span>
                      )}
                    </div>
                  )
                })}
              </div>
              <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />
            </section>
          )}
        </>
      )}
    </div>
  )
}

// ─── Sidebar ───────────────────────────────────────────────────────────────────

// ─── Section Portefeuilles / Retraits ─────────────────────────────────────────

function downloadWorkbook(wb: ExcelJS.Workbook, filename: string) {
  wb.xlsx.writeBuffer().then(buf => {
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
}

function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1)
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  row.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC5611A' } }
    cell.alignment = { vertical: 'middle' }
  })
  row.height = 20
}

const WITHDRAWAL_STATUS: Record<string, { label: string; cls: string }> = {
  pending:  { get label() { return i18n.t('w.adminDashboard.k13') }, cls: 'bg-amber-50 text-amber-600 border-amber-200' },
  approved: { get label() { return i18n.t('w.adminDashboard.k148') },   cls: 'bg-blue-50 text-blue-600 border-blue-200' },
  paid:     { get label() { return i18n.t('w.adminDashboard.k142') },       cls: 'bg-green-50 text-green-600 border-green-200' },
  rejected: { get label() { return i18n.t('w.adminDashboard.k143') },     cls: 'bg-red-50 text-red-600 border-red-200' },
}

function SectionWallets() {
  const { t } = useTranslation()
  const [wallets, setWallets] = useState<any[]>([])
  const [profiles, setProfiles] = useState<Record<string, any>>({})
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [txns, setTxns] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [acting, setActing] = useState<string | null>(null)
  // Restaurant paying back its cash-order commissions (admin_record_settlement, migration 20261238).
  const [settling, setSettling] = useState<{ id: string; amount: string } | null>(null)

  const load = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([])
    const known = peekSnapshot<any>('admin-SectionWallets', snapKey)
    if (known) { setWallets(known.setWallets); setWithdrawals(known.setWithdrawals); setTxns(known.setTxns); setProfiles(known.setProfiles); setLoading(false) } else setLoading(true)

    setError('')
    try {
      const [wRes, wdRes, txRes] = await Promise.all([
        (supabase.from('restaurant_wallets') as any).select('*'),
        (supabase.from('withdrawals') as any).select('*').order('created_at', { ascending: false }),
        (supabase.from('wallet_transactions') as any).select('*').order('created_at', { ascending: false }),
      ])
      if (wRes.error) throw wRes.error
      if (wdRes.error) throw wdRes.error
      if (txRes.error) throw txRes.error
      const walletRows = (wRes.data as any[]) || []
      const wdRows = (wdRes.data as any[]) || []
      setWallets(walletRows)
      setWithdrawals(wdRows)
      setTxns((txRes.data as any[]) || [])

      const ids = Array.from(new Set([
        ...walletRows.map(w => w.owner_id).filter(Boolean),
        ...wdRows.map(w => w.vendor_id).filter(Boolean),
      ]))
      if (ids.length > 0) {
        const { data: profData } = await (supabase.from('profiles') as any)
          .select('id, full_name, email, rib, bank_name, account_name')
          .in('id', ids)
        const map: Record<string, any> = {}
        ;(profData as any[] || []).forEach(p => { map[p.id] = p })
        setProfiles(map)
        keepSnapshot('admin-SectionWallets', snapKey, { setWallets: walletRows, setWithdrawals: wdRows, setTxns: (txRes.data as any[]) || [], setProfiles: map })
      }
    } catch (e) {
      setError((e as Error).message || t('w.adminDashboard.k137'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function updateWithdrawal(id: string, status: string, note?: string) {
    setActing(id)
    const patch: any = { status }
    if (note !== undefined) patch.admin_note = note
    const { error: err } = await (supabase.from('withdrawals') as any).update(patch).eq('id', id)
    if (err) setError(err.message)
    else await load()
    setActing(null)
  }

  async function recordSettlement() {
    if (!settling) return
    const amount = parseFloat(settling.amount.replace(',', '.'))
    if (!(amount > 0)) { setError(t('admin_plans.settle_invalid')); return }
    setActing(settling.id)
    const { error: err } = await (supabase as any).rpc('admin_record_settlement', { p_restaurant: settling.id, p_amount: amount, p_note: null })
    setActing(null)
    if (err) { setError(err.message); return }
    setSettling(null)
    await load()
  }

  const walletById = (id: string) => wallets.find(w => w.restaurant_id === id)
  const restaurantName = (id: string) => walletById(id)?.restaurant_name || '—'
  const money = (n: any) => Number(n || 0).toFixed(2)

  const pending = withdrawals.filter(w => w.status === 'pending' || w.status === 'approved')
  const activeWallets = wallets
    .filter(w => Number(w.total_credited) > 0 || Number(w.total_withdrawn) > 0 || Number(w.pending_withdrawals) > 0 || Number(w.cash_commissions) > 0)
    .sort((a, b) => Number(b.available_balance) - Number(a.available_balance))

  const totals = wallets.reduce((acc, w) => ({
    credited: acc.credited + Number(w.total_credited || 0),
    withdrawn: acc.withdrawn + Number(w.total_withdrawn || 0),
    pending: acc.pending + Number(w.pending_withdrawals || 0),
    available: acc.available + Number(w.available_balance || 0),
  }), { credited: 0, withdrawn: 0, pending: 0, available: 0 })

  const today = new Date().toISOString().slice(0, 10)

  // Export 1 : résumé par restaurant + retraits à virer.
  async function exportResume() {
    const { default: Excel } = await import('exceljs')
    const wb = new Excel.Workbook()
    const ws = wb.addWorksheet(t('w.adminDashboard.k149'))
    ws.columns = [
      { header: t('w.adminDashboard.k83'), key: 'name', width: 28 },
      { header: t('w.adminDashboard.k150'), key: 'holder', width: 24 },
      { header: t('w.adminDashboard.k151'), key: 'bank', width: 20 },
      { header: t('w.adminDashboard.k152'), key: 'rib', width: 32 },
      { header: t('w.adminDashboard.k153'), key: 'credited', width: 18 },
      { header: t('w.adminDashboard.k154'), key: 'withdrawn', width: 18 },
      { header: t('w.adminDashboard.k155'), key: 'pending', width: 16 },
      { header: t('w.adminDashboard.k156'), key: 'available', width: 20 },
    ]
    activeWallets.forEach(w => {
      const p = profiles[w.owner_id] || {}
      ws.addRow({
        name: w.restaurant_name || '—',
        holder: p.account_name || p.full_name || '—',
        bank: p.bank_name || '—',
        rib: p.rib || '—',
        credited: Number(w.total_credited || 0),
        withdrawn: Number(w.total_withdrawn || 0),
        pending: Number(w.pending_withdrawals || 0),
        available: Number(w.available_balance || 0),
      })
    })
    styleHeader(ws)

    const ws2 = wb.addWorksheet(t('w.adminDashboard.k157'))
    ws2.columns = [
      { header: t('w.adminDashboard.k83'), key: 'name', width: 28 },
      { header: t('w.adminDashboard.k150'), key: 'holder', width: 24 },
      { header: t('w.adminDashboard.k151'), key: 'bank', width: 20 },
      { header: t('w.adminDashboard.k152'), key: 'rib', width: 32 },
      { header: t('w.adminDashboard.k158'), key: 'amount', width: 16 },
      { header: t('w.adminDashboard.k85'), key: 'status', width: 14 },
      { header: t('w.adminDashboard.k159'), key: 'requested', width: 16 },
    ]
    pending.forEach(w => {
      ws2.addRow({
        name: restaurantName(w.restaurant_id),
        holder: w.account_name || '—',
        bank: w.bank_name || '—',
        rib: w.rib || '—',
        amount: Number(w.amount || 0),
        status: WITHDRAWAL_STATUS[w.status]?.label || w.status,
        requested: formatDate(w.created_at),
      })
    })
    styleHeader(ws2)
    downloadWorkbook(wb, `diatable_resume_soldes_${today}.xlsx`)
  }

  // Export 2 : détail complet (toutes les transactions + tous les retraits).
  async function exportDetail() {
    const { default: Excel } = await import('exceljs')
    const wb = new Excel.Workbook()
    const ws = wb.addWorksheet(t('w.adminDashboard.k160'))
    ws.columns = [
      { header: t('w.adminDashboard.k86'), key: 'date', width: 16 },
      { header: t('w.adminDashboard.k83'), key: 'name', width: 28 },
      { header: t('w.adminDashboard.k50'), key: 'desc', width: 36 },
      { header: t('w.adminDashboard.k161'), key: 'gross', width: 16 },
      { header: t('w.adminDashboard.k162'), key: 'commission', width: 16 },
      { header: t('w.adminDashboard.k163'), key: 'pct', width: 14 },
      { header: t('w.adminDashboard.k164'), key: 'amount', width: 16 },
    ]
    txns.forEach(tx => {
      ws.addRow({
        date: formatDate(tx.created_at),
        name: restaurantName(tx.restaurant_id),
        desc: tx.description || '—',
        gross: tx.gross_amount != null ? Number(tx.gross_amount) : null,
        commission: tx.commission_amount != null ? Number(tx.commission_amount) : null,
        pct: tx.commission_pct != null ? Number(tx.commission_pct) : null,
        amount: Number(tx.amount || 0),
      })
    })
    styleHeader(ws)

    const ws2 = wb.addWorksheet(t('w.adminDashboard.k165'))
    ws2.columns = [
      { header: t('w.adminDashboard.k166'), key: 'date', width: 16 },
      { header: t('w.adminDashboard.k83'), key: 'name', width: 28 },
      { header: t('w.adminDashboard.k150'), key: 'holder', width: 22 },
      { header: t('w.adminDashboard.k151'), key: 'bank', width: 18 },
      { header: t('w.adminDashboard.k152'), key: 'rib', width: 32 },
      { header: t('w.adminDashboard.k158'), key: 'amount', width: 16 },
      { header: t('w.adminDashboard.k85'), key: 'status', width: 14 },
      { header: t('w.adminDashboard.k167'), key: 'reviewed', width: 16 },
      { header: t('w.adminDashboard.k168'), key: 'paid', width: 16 },
      { header: t('w.adminDashboard.k169'), key: 'note', width: 30 },
    ]
    withdrawals.forEach(w => {
      ws2.addRow({
        date: formatDate(w.created_at),
        name: restaurantName(w.restaurant_id),
        holder: w.account_name || '—',
        bank: w.bank_name || '—',
        rib: w.rib || '—',
        amount: Number(w.amount || 0),
        status: WITHDRAWAL_STATUS[w.status]?.label || w.status,
        reviewed: formatDate(w.reviewed_at),
        paid: formatDate(w.paid_at),
        note: w.admin_note || '',
      })
    })
    styleHeader(ws2)
    downloadWorkbook(wb, `diatable_transactions_${today}.xlsx`)
  }

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-dark flex items-center gap-2">
            <Wallet size={22} className="text-[#a8481c]" /> {t('w.adminDashboard.k170')}
          </h1>
          <p className="text-sm text-muted mt-1">{t('w.adminDashboard.k171')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={exportResume} disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#a8481c] hover:bg-[#d9722a] transition-colors disabled:opacity-50">
            <Download size={14} /> {t('w.adminDashboard.k172')}
          </button>
          <button onClick={exportDetail} disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50"
            style={{ color: '#a8481c', borderColor: 'rgba(168,72,28,0.35)' }}>
            <FileText size={14} /> {t('w.adminDashboard.k173')}
          </button>
          <button onClick={load}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border text-sm hover:bg-gray-50 transition-colors"
            style={{ color: '#80716a', borderColor: 'rgba(80,70,64,0.20)' }}>
            <RefreshCw size={14} /> {t('w.adminDashboard.k36')}
          </button>
        </div>
      </div>

      {error && <ErrorMsg msg={error} />}

      {/* Totaux plateforme */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t('w.adminDashboard.k174'), value: totals.credited, color: 'text-green-600', bg: 'bg-green-50' },
          { label: t('w.adminDashboard.k175'), value: totals.withdrawn, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: t('w.adminDashboard.k13'), value: totals.pending, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: t('w.adminDashboard.k176'), value: totals.available, color: 'text-[#a8481c]', bg: 'bg-orange-50' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl p-4 border border-black/[0.06]">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-2 ${s.bg}`}>
              <Banknote size={18} className={s.color} />
            </div>
            <p className={`text-xl font-bold ${s.color}`}>{loading ? '—' : money(s.value)} <span className="text-xs font-medium">MAD</span></p>
            <p className="text-xs text-muted mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {loading ? <Spinner /> : (
        <>
          {/* Retraits à traiter */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-dark">{t('w.adminDashboard.k177')}</h2>
              {pending.length > 0 && (
                <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">{pending.length}</span>
              )}
            </div>
            {pending.length === 0 ? (
              <div className="rounded-xl p-8 text-center bg-white border border-black/[0.06]">
                <Banknote size={30} className="mx-auto mb-2 text-gray-200" />
                <p className="text-sm text-muted">{t('w.adminDashboard.k178')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pending.map(w => {
                  const conf = WITHDRAWAL_STATUS[w.status] || WITHDRAWAL_STATUS.pending
                  const vendor = profiles[w.vendor_id]
                  return (
                    <div key={w.id} className="rounded-xl p-4 bg-white flex flex-col gap-3 border border-black/[0.07]">
                      <div className="flex items-start gap-4 flex-wrap">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: 'rgba(168,72,28,0.10)' }}>
                          <ArrowUpRight size={16} className="text-[#a8481c]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            <p className="text-sm font-bold text-dark">{money(w.amount)} MAD</p>
                            <span className="text-muted text-xs">·</span>
                            <p className="text-sm font-medium text-dark">{restaurantName(w.restaurant_id)}</p>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${conf.cls}`}>{conf.label}</span>
                          </div>
                          <p className="text-xs text-muted">
                            {vendor?.full_name || vendor?.email || '—'} {t('w.adminDashboard.k179')} {formatDate(w.created_at)}
                          </p>
                          <p className="text-xs text-muted mt-1 font-mono">
                            {w.bank_name || '—'} · {w.account_name || '—'} · {w.rib || t('w.adminDashboard.k180')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {w.status === 'pending' && (
                          <button onClick={() => updateWithdrawal(w.id, 'approved')} disabled={acting === w.id}
                            className="text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors disabled:opacity-50"
                            style={{ color: '#2563eb', borderColor: 'rgba(37,99,235,0.30)' }}>
                            {t('w.adminDashboard.k181')}
                          </button>
                        )}
                        <button onClick={() => updateWithdrawal(w.id, 'paid')} disabled={acting === w.id}
                          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-white bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50">
                          <CheckCircle size={13} /> {t('w.adminDashboard.k182')}
                        </button>
                        <button onClick={() => updateWithdrawal(w.id, 'rejected')} disabled={acting === w.id}
                          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors disabled:opacity-50"
                          style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.30)' }}>
                          <XCircle size={13} /> {t('w.adminDashboard.k70')}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Soldes par restaurant */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-dark">{t('w.adminDashboard.k183')}</h2>
            {activeWallets.length === 0 ? (
              <div className="rounded-xl p-8 text-center bg-white border border-black/[0.06]">
                <Wallet size={30} className="mx-auto mb-2 text-gray-200" />
                <p className="text-sm text-muted">{t('w.adminDashboard.k184')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-black/[0.07] bg-white">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted border-b border-black/[0.06]">
                      <th className="px-4 py-3 font-semibold">{t('w.adminDashboard.k83')}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t('w.adminDashboard.k185')}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t('w.adminDashboard.k186')}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t('w.adminDashboard.k13')}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t('w.adminDashboard.k187')}</th>
                      <th className="px-4 py-3 font-semibold text-right">{t('admin_plans.owed')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeWallets.map(w => (
                      <tr key={w.restaurant_id} className="border-b border-black/[0.04] last:border-0">
                        <td className="px-4 py-3 font-medium text-dark">{w.restaurant_name || '—'}</td>
                        <td className="px-4 py-3 text-right text-green-600">{money(w.total_credited)}</td>
                        <td className="px-4 py-3 text-right text-blue-600">{money(w.total_withdrawn)}</td>
                        <td className="px-4 py-3 text-right text-amber-600">{money(w.pending_withdrawals)}</td>
                        <td className="px-4 py-3 text-right font-bold text-[#a8481c]">{money(w.available_balance)}</td>
                        <td className="px-4 py-3 text-right">
                          {settling?.id === w.restaurant_id ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <input type="number" min="0" step="0.01" autoFocus value={settling?.amount ?? ''}
                                onChange={e => setSettling({ id: w.restaurant_id, amount: e.target.value })}
                                className="w-24 border border-gray-200 rounded-lg px-2 py-1 text-sm text-right outline-none focus:ring-2 focus:ring-[#a8481c]/40" />
                              <button onClick={recordSettlement} disabled={acting === w.restaurant_id}
                                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#a8481c] text-white disabled:opacity-50">
                                {t('admin_plans.settle_ok')}
                              </button>
                              <button onClick={() => setSettling(null)} className="text-xs text-muted px-1">{t('admin_plans.cancel')}</button>
                            </div>
                          ) : Number(w.amount_owed) > 0 ? (
                            <div className="flex items-center justify-end gap-2">
                              <span className="font-bold text-red-600">{money(w.amount_owed)}</span>
                              <button onClick={() => setSettling({ id: w.restaurant_id, amount: Number(w.amount_owed).toFixed(2) })}
                                className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-black/[0.12] text-dark hover:bg-black/[0.03]">
                                {t('admin_plans.settle')}
                              </button>
                            </div>
                          ) : <span className="text-muted">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

const VITRINE_PAGE_SIZE = 20

/** Vendor plan settings edited in the platform settings (platform_settings columns). */
const PLAN_FIELDS: { key: string; int?: boolean }[] = [
  { key: 'plan_commission_free_pct' },
  { key: 'plan_commission_pro_pct' },
  { key: 'plan_commission_premium_pct' },
  { key: 'plan_trial_days', int: true },
  { key: 'plan_price_pro' },
  { key: 'plan_price_pro_year' },
  { key: 'plan_price_premium' },
  { key: 'plan_price_premium_year' },
  { key: 'plan_free_max_dishes', int: true },
  { key: 'plan_pro_max_own_drivers', int: true },
]

function SectionVitrineAccueil() {
  const { t } = useTranslation()
  const toast = useToast()
  // "En vitrine" stays unbounded — a curated highlight list is small by
  // design. "Autres" is the full active catalog to pick new entries from,
  // so it's the one that needs search + pagination as the catalog grows.
  const [featured, setFeatured] = useState<any[]>([])
  const [others, setOthers] = useState<any[]>([])
  const [othersTotal, setOthersTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(id)
  }, [search])
  useEffect(() => { setPage(0) }, [debouncedSearch])

  const load = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, debouncedSearch])
    const known = peekSnapshot<any>('admin-SectionVitrineAccueil', snapKey)
    if (known) { setFeatured(known.setFeatured); setOthers(known.setOthers); setOthersTotal(known.setOthersTotal); setLoading(false) } else setLoading(true)

    const from = page * VITRINE_PAGE_SIZE
    const to = from + VITRINE_PAGE_SIZE - 1
    const select = 'id, name, image_url, flag, cuisine_label, location, is_home_featured'
    let othersQuery = supabase.from('restaurants').select(select, { count: 'exact' }).eq('is_active', true).eq('is_home_featured', false)
    if (debouncedSearch) {
      const term = `%${debouncedSearch.replace(/[%_]/g, '')}%`
      othersQuery = othersQuery.ilike('name', term)
    }
    const [{ data: featuredData }, { data: othersData, count }] = await Promise.all([
      supabase.from('restaurants').select(select).eq('is_active', true).eq('is_home_featured', true).order('name'),
      othersQuery.order('name').range(from, to),
    ])
    setFeatured(featuredData || [])
    setOthers(othersData || [])
    setOthersTotal(count ?? 0)
    keepSnapshot('admin-SectionVitrineAccueil', snapKey, { setFeatured: featuredData || [], setOthers: othersData || [], setOthersTotal: count ?? 0 })
    setLoading(false)
  }, [page, debouncedSearch])

  useEffect(() => { load() }, [load])
  const totalPages = Math.max(1, Math.ceil(othersTotal / VITRINE_PAGE_SIZE))

  async function toggleFeatured(id: string, current: boolean) {
    setToggling(id)
    const { error } = await (supabase.from('restaurants') as any).update({ is_home_featured: !current }).eq('id', id)
    if (error) toast.error(t('common.action_failed'))
    await load()
    setToggling(null)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="t-h3 text-dark">{t('w.adminDashboard.k189')}</h2>
          <p className="text-sm text-muted mt-0.5">
            {t('w.adminDashboard.k190')}
          </p>
        </div>
        <span className="text-sm font-semibold text-[#a8481c] bg-[#a8481c]/10 px-3 py-1.5 rounded-full">
          {featured.length} {t('w.adminDashboard.k191')}
        </span>
      </div>

      {loading ? <SkeletonRestaurantList /> : (
        <div className="space-y-3">
          {featured.map(r => (
            <div
              key={r.id}
              className={`bg-white rounded-2xl p-4 flex items-center gap-4 border transition-all ${
                r.is_home_featured
                  ? 'border-[#a8481c]/30 shadow-[0_0_0_2px_rgba(168,72,28,0.10)]'
                  : 'border-black/[0.05]'
              }`}
            >
              {/* Thumbnail */}
              <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-cream flex items-center justify-center">
                {r.image_url
                  ? <img loading="lazy" decoding="async" src={r.image_url} alt={r.name} className="w-full h-full object-cover" />
                  : <Store size={22} className="text-muted" />
                }
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-dark text-sm truncate">{r.name}</p>
                <p className="text-xs text-muted truncate">{plainCuisineLabel(r.cuisine_label)} · {r.location}</p>
              </div>

              {r.is_home_featured && (
                <span className="text-[0.62rem] font-bold px-2.5 py-1 rounded-full bg-[#a8481c]/10 text-[#a8481c] shrink-0">
                  {t('w.adminDashboard.k192')}
                </span>
              )}

              {/* Toggle switch */}
              <button
                onClick={() => toggleFeatured(r.id, r.is_home_featured)}
                disabled={toggling === r.id}
                aria-label={r.is_home_featured ? 'Retirer de la vitrine' : 'Mettre en vitrine'}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-50 ${
                  r.is_home_featured ? 'bg-[#a8481c]' : 'bg-black/15'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    r.is_home_featured ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between mt-8 mb-4">
        <h3 className="t-h4 text-dark">{t('w.adminDashboard.k193')}</h3>
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('w.adminDashboard.k73')}
            className="w-full bg-white border border-black/[0.08] rounded-xl pl-9 pr-3 py-2.5 text-sm text-dark placeholder-muted outline-none focus:border-[#1f1a17] focus:border-[#a8481c]"
          />
        </div>
      </div>

      {loading ? <SkeletonRestaurantList /> : others.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k74')} />
      ) : (
        <div className="space-y-3">
          {others.map(r => (
            <div key={r.id} className="bg-white rounded-2xl p-4 flex items-center gap-4 border border-black/[0.05]">
              <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-cream flex items-center justify-center">
                {r.image_url
                  ? <img loading="lazy" decoding="async" src={r.image_url} alt={r.name} className="w-full h-full object-cover" />
                  : <Store size={22} className="text-muted" />
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-dark text-sm truncate">{r.name}</p>
                <p className="text-xs text-muted truncate">{plainCuisineLabel(r.cuisine_label)} · {r.location}</p>
              </div>
              <button
                onClick={() => toggleFeatured(r.id, r.is_home_featured)}
                disabled={toggling === r.id}
                aria-label={t('w.adminDashboard.k194')}
                className="relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-50 bg-black/15"
              >
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform translate-x-0.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-5" />}
    </div>
  )
}

// ─── Section Livreurs ─────────────────────────────────────────────────────────

const VEHICLE_LABEL: Record<string, string> = {
  get moto() { return i18n.t('w.adminDashboard.k195') }, get voiture() { return i18n.t('w.adminDashboard.k196') }, get velo() { return i18n.t('w.adminDashboard.k197') }, get pieton() { return i18n.t('w.adminDashboard.k198') },
}

const DRIVERS_PAGE_SIZE = 20

/** Licence and vehicle photos of a driver (private bucket → signed URLs, fetched when the row is expanded). */
function DriverDocThumbs({ driver: d }: { driver: { license_photo_url: string | null; photo_front: string | null; photo_back: string | null; photo_left: string | null; photo_right: string | null } }) {
  const { t } = useTranslation()
  const urls = useDriverDocumentUrls([d.license_photo_url, d.photo_front, d.photo_back, d.photo_left, d.photo_right])
  const labels = [t('w.adminDashboard.k199'), t('w.adminDashboard.k200'), t('w.adminDashboard.k201'), t('w.adminDashboard.k202'), t('w.adminDashboard.k203')]
  return (
    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-3">
      {labels.map((label, i) => {
        const url = urls[i]
        return url ? (
          <a key={label} href={url} target="_blank" rel="noreferrer"
            className="block rounded-lg overflow-hidden border border-black/[0.08] hover:border-[#a8481c]/50 transition-all">
            <img loading="lazy" decoding="async" src={url} alt={label} className="w-full h-16 object-cover" />
            <p className="text-[0.6rem] text-center py-1 bg-black/[0.02] text-muted flex items-center justify-center gap-1">
              <FileText size={9} /> {label}
            </p>
          </a>
        ) : null
      })}
    </div>
  )
}

function SectionDrivers({ canManageFleet }: { canManageFleet: boolean }) {
  const toast = useToast()
  const { t } = useTranslation()
  const [drivers, setDrivers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch]   = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)
  const [toggling, setToggling] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(id)
  }, [search])
  useEffect(() => { setPage(0) }, [debouncedSearch])

  const load = useCallback(async () => {
    // Seen before in this tab: shown at once, refreshed silently.
    const snapKey = JSON.stringify([page, debouncedSearch])
    const known = peekSnapshot<any>('admin-SectionDrivers', snapKey)
    if (known) { setDrivers(known.setDrivers); setTotal(known.setTotal); setLoading(false) } else setLoading(true)

    const from = page * DRIVERS_PAGE_SIZE
    const to = from + DRIVERS_PAGE_SIZE - 1
    let query = supabase
      .from('delivery_drivers')
      .select('*, restaurant:restaurants(name, flag)', { count: 'exact' })
    if (debouncedSearch) {
      const term = ilikeTerm(debouncedSearch)
      if (term) query = query.or(`full_name.ilike.${term},phone.ilike.${term}`)
    }
    const { data, count } = await query.order('is_active', { ascending: false }).order('created_at', { ascending: false }).range(from, to)
    setDrivers(data || [])
    setTotal(count ?? 0)
    keepSnapshot('admin-SectionDrivers', snapKey, { setDrivers: data || [], setTotal: count ?? 0 })
    setLoading(false)
  }, [page, debouncedSearch])

  useEffect(() => { load() }, [load])
  const totalPages = Math.max(1, Math.ceil(total / DRIVERS_PAGE_SIZE))

  async function toggleActive(id: string, current: boolean) {
    setToggling(id)
    const { error } = await (supabase.from('delivery_drivers') as any).update({ is_active: !current }).eq('id', id)
    setToggling(null)
    if (error) { toast.error(t('common.action_failed')); return }
    setDrivers(prev => prev.map(d => d.id === id ? { ...d, is_active: !current } : d))
  }

  async function toggleAvailable(id: string, current: boolean) {
    // Optimistic: switched at once, put back if the server refuses.
    const set = (value: boolean) => setDrivers(prev => prev.map(d => d.id === id ? { ...d, is_available: value } : d))
    set(!current)
    const { error } = await (supabase.from('delivery_drivers') as any).update({ is_available: !current }).eq('id', id)
    if (error) { set(current); toast.error(t('common.action_failed')) }
  }

  const filtered = drivers
  const active = filtered.filter(d => d.is_active)
  const inactive = filtered.filter(d => !d.is_active)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="t-h2 text-dark flex items-center gap-2">
          <Bike size={24} className="text-[#a8481c]" /> {t('w.adminDashboard.k204')}
        </h1>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[#a8481c] bg-[#a8481c]/10 px-3 py-1.5 rounded-full">
            {active.length} {t('w.adminDashboard.k205')}
          </span>
          {canManageFleet && <a
            href="/devenir-livreur"
            target="_blank"
            className="flex items-center gap-1.5 bg-[#a8481c] text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-[#d9722a] transition-colors"
          >
            <Plus size={14} /> {t('w.adminDashboard.k206')}
          </a>}
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="text"
          placeholder={t('w.adminDashboard.k207')}
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 border border-black/[0.08] rounded-xl text-sm bg-white outline-none focus:border-[#a8481c]/50"
        />
      </div>

      {loading ? <Spinner /> : filtered.length === 0 ? (
        <EmptyState text={t('w.adminDashboard.k208')} />
      ) : (
        <div className="space-y-6">
          {[
            { label: t('w.adminDashboard.k209'), items: active },
            { label: t('w.adminDashboard.k72'), items: inactive },
          ].map(({ label, items }) => items.length === 0 ? null : (
            <div key={label}>
              <p className="text-xs font-bold uppercase tracking-widest text-muted mb-3">{label} ({items.length})</p>
              <div className="space-y-2">
                {items.map(d => {
                  const hasDocs = !!d.license_photo_url
                  const isExpanded = expanded === d.id
                  return (
                  <div key={d.id} className={`bg-white rounded-xl border ${
                    d.is_active ? 'border-black/[0.06]' : 'border-black/[0.04] opacity-90'
                  }`}>
                    <div className="p-4 flex items-center gap-4">
                    {/* Avatar */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                      d.is_available && d.is_active ? 'bg-green-100 text-green-700' : 'bg-black/[0.06] text-muted'
                    }`}>
                      {d.full_name.charAt(0).toUpperCase()}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-dark truncate">{d.full_name}</p>
                      <div className="flex items-center gap-2 flex-wrap mt-0.5">
                        {d.phone && (
                          <span className="text-xs text-muted flex items-center gap-0.5">
                            <Phone size={10} /> {d.phone}
                          </span>
                        )}
                        {d.vehicle_type && (
                          <span className="text-xs text-muted">{VEHICLE_LABEL[d.vehicle_type] ?? d.vehicle_type}</span>
                        )}
                        <span className={`text-[0.65rem] font-bold px-2 py-0.5 rounded-full ${
                          d.type === 'external'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-violet-50 text-violet-700'
                        }`}>
                          {d.type === 'external' ? t('w.adminDashboard.k210') : `Restaurant${d.restaurant ? ` · ${d.restaurant.name}` : ''}`}
                        </span>
                        {!d.is_active && (
                          <span className="text-[0.65rem] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                            {hasDocs ? t('w.adminDashboard.k211') : t('w.adminDashboard.k212')}
                          </span>
                        )}
                        {d.is_suspended && (
                          <span className="text-[0.65rem] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                            {t('w.adminDashboard.k213')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Toggles */}
                    <div className="flex items-center gap-4 shrink-0">
                      {hasDocs && (
                        <button
                          onClick={() => setExpanded(isExpanded ? null : d.id)}
                          className="flex items-center gap-1 text-xs font-semibold text-[#a8481c] hover:underline"
                        >
                          <Eye size={13} /> {isExpanded ? t('w.adminDashboard.k214') : t('w.adminDashboard.k215')}
                        </button>
                      )}

                      {/* Disponible */}
                      <div className="text-center">
                        <p className="text-[0.6rem] font-semibold text-muted mb-1">{t('w.adminDashboard.k216')}</p>
                        <button
                          onClick={() => toggleAvailable(d.id, d.is_available)}
                          disabled={!canManageFleet || toggling === d.id + '_avail' || !d.is_active}
                          title={canManageFleet ? undefined : t('w.staff.read_only')}
                          aria-label={d.is_available ? 'Marquer occupé' : 'Marquer disponible'}
                          className={`relative w-9 h-5 rounded-full transition-colors disabled:opacity-40 ${
                            d.is_available ? 'bg-green-500' : 'bg-black/15'
                          }`}
                        >
                          <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                            d.is_available ? 'left-[calc(100%-1.125rem)]' : 'left-0.5'
                          }`} />
                        </button>
                      </div>

                      {/* Actif */}
                      <div className="text-center">
                        <p className="text-[0.6rem] font-semibold text-muted mb-1">{t('w.adminDashboard.k118')}</p>
                        <button
                          onClick={() => toggleActive(d.id, d.is_active)}
                          disabled={toggling === d.id}
                          aria-label={d.is_active ? 'Désactiver' : 'Activer'}
                          className={`relative w-9 h-5 rounded-full transition-colors disabled:opacity-40 ${
                            d.is_active ? 'bg-[#a8481c]' : 'bg-black/15'
                          }`}
                        >
                          <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                            d.is_active ? 'left-[calc(100%-1.125rem)]' : 'left-0.5'
                          }`} />
                        </button>
                      </div>
                    </div>
                    </div>

                    {/* Documents de validation */}
                    {isExpanded && hasDocs && (
                      <div className="px-4 pb-4 pt-1 border-t border-black/[0.05]">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3 text-xs text-muted">
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k217')} </span>{d.full_name || '—'}</div>
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k218')} </span>{d.phone || '—'}</div>
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k219')} </span>{d.email || '—'}</div>
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k220')} </span>{d.vehicle_type ? (VEHICLE_LABEL[d.vehicle_type] ?? d.vehicle_type) : '—'}</div>
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k221')} </span>{d.vehicle_brand || '—'}</div>
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k222')} </span>{d.vehicle_plate || '—'}</div>
                          <div><span className="font-semibold text-dark">{t('w.adminDashboard.k223')} </span>{d.license_number || '—'}</div>
                        </div>
                        <DriverDocThumbs driver={d} />
                      </div>
                    )}
                  </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} className="mt-2" />}
    </div>
  )
}

// ─── Section Livraison (tarification dynamique) ───────────────────────────────

function SectionDeliverySettings() {
  const { t } = useTranslation()
  const toast = useToast()
  const [baseFee, setBaseFee]       = useState('')
  const [pricePerKm, setPricePerKm] = useState('')
  const [maxFee, setMaxFee]         = useState('')
  const [commissionPct, setCommissionPct] = useState('')
  // Customer side (migration 20261220): null when the columns are not there yet.
  const [customerFee, setCustomerFee] = useState<string | null>(null)
  const [markupPct, setMarkupPct]     = useState('0')
  const [serviceMin, setServiceMin]   = useState('0')
  // Vendor plans (migration 20261238); null until that migration is applied.
  const [planForm, setPlanForm] = useState<Record<string, string> | null>(null)
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [saved, setSaved]           = useState(false)

  useEffect(() => {
    (supabase.from('platform_settings') as any)
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }: any) => {
        if (data && 'customer_delivery_fee' in data) {
          setCustomerFee(String(data.customer_delivery_fee ?? 15))
          setMarkupPct(String(data.dish_markup_pct ?? 0))
          setServiceMin(String(data.service_fee_min ?? 0))
        }
        setBaseFee(String(data?.delivery_base_fee ?? 8))
        setPricePerKm(String(data?.delivery_price_per_km ?? 2.5))
        setMaxFee(String(data?.delivery_max_fee ?? 30))
        setCommissionPct(String(data?.commission_pct ?? 10))
        if (data && 'plan_price_pro' in data) {
          setPlanForm(Object.fromEntries(PLAN_FIELDS.map(f => [f.key, String(data[f.key] ?? '')])))
        }
        setLoading(false)
      })
  }, [])

  async function handleSave() {
    setSaving(true)
    setSaved(false)
    const { error } = await (supabase.from('platform_settings') as any)
      .update({
        delivery_base_fee:     parseFloat(baseFee) || 0,
        delivery_price_per_km: parseFloat(pricePerKm) || 0,
        delivery_max_fee:      parseFloat(maxFee) || 0,
        commission_pct:        parseFloat(commissionPct) || 0,
        ...(planForm ? Object.fromEntries(PLAN_FIELDS.map(f => {
          const n = parseFloat(planForm[f.key]) || 0
          return [f.key, f.int ? Math.round(n) : n]
        })) : {}),
        ...(customerFee != null ? {
          customer_delivery_fee: parseFloat(customerFee) || 0,
          dish_markup_pct:       parseFloat(markupPct) || 0,
          service_fee_min:       parseFloat(serviceMin) || 0,
        } : {}),
      })
      .eq('id', 1)
    setSaving(false)
    if (error) { toast.error(t('common.action_failed')); return }
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const rawFee = (distance: number) => (parseFloat(baseFee) || 0) + (parseFloat(pricePerKm) || 0) * distance
  const cappedFee = (distance: number) => {
    const cap = parseFloat(maxFee) || 0
    const raw = rawFee(distance)
    return cap > 0 ? Math.min(raw, cap) : raw
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="t-h3 text-dark">{t('w.adminDashboard.k224')}</h2>
        <p className="text-sm text-muted mt-0.5">
          {t('w.adminDashboard.k225')} <strong>{t('w.adminDashboard.k226')}</strong>{t('w.adminDashboard.k227')}
        </p>
      </div>

      {loading ? <Spinner /> : (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-black/[0.05] max-w-lg space-y-5">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k228')}</label>
            <input
              type="number" min="0" step="0.5"
              value={baseFee}
              onChange={e => setBaseFee(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k229')}</label>
            <input
              type="number" min="0" step="0.1"
              value={pricePerKm}
              onChange={e => setPricePerKm(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k230')}</label>
            <input
              type="number" min="0" step="1"
              value={maxFee}
              onChange={e => setMaxFee(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40"
            />
          </div>

          <div className="bg-cream rounded-xl px-4 py-3 text-xs text-muted space-y-1">
            <p>{t('w.adminDashboard.k231')} <strong className="text-dark">{cappedFee(3).toFixed(2)} MAD</strong></p>
            <p>{t('w.adminDashboard.k232')} <strong className="text-dark">{cappedFee(15).toFixed(2)} MAD</strong>{cappedFee(15) === rawFee(15) ? '' : t('w.adminDashboard.k233')}</p>
          </div>

          {customerFee != null && (() => {
            const cap = parseFloat(customerFee) || 0
            const pct = parseFloat(markupPct) || 0
            const min = parseFloat(serviceMin) || 0
            const split = (real: number, subtotal: number) => {
              const delivery = Math.min(real, cap)
              const share = pct > 0 ? subtotal * pct / (100 + pct) : 0
              return { delivery, service: Math.max(min, Math.ceil(Math.max(0, real - delivery - share))) }
            }
            const ex = split(cappedFee(8), 100 * (1 + pct / 100))
            return (
              <div className="pt-2 border-t border-black/[0.06] space-y-4">
                <p className="text-sm font-semibold text-dark">{t('w.adminDashboard.k234')}</p>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k235')}</label>
                  <input type="number" min="0" step="1" value={customerFee} onChange={e => setCustomerFee(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40" />
                  <p className="text-xs text-muted mt-1.5">{t('w.adminDashboard.k236')}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k237')}</label>
                  <input type="number" min="0" max="100" step="0.5" value={markupPct} onChange={e => setMarkupPct(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40" />
                  <p className="text-xs text-muted mt-1.5">{t('w.adminDashboard.k238')}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k239')}</label>
                  <input type="number" min="0" step="0.5" value={serviceMin} onChange={e => setServiceMin(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40" />
                  <p className="text-xs text-muted mt-1.5">{t('w.adminDashboard.k240')}</p>
                </div>
                <div className="bg-cream rounded-xl px-4 py-3 text-xs text-muted space-y-1">
                  <p>{t('w.adminDashboard.k241')}</p>
                  <p>{t('w.adminDashboard.k242')} <strong className="text-dark">{cappedFee(8).toFixed(2)} MAD</strong> {t('w.adminDashboard.k243')} <strong className="text-dark">{(100 * (1 + pct / 100)).toFixed(0)} MAD</strong>{t('w.adminDashboard.k244')} <strong className="text-dark">{ex.delivery.toFixed(2)} MAD</strong>{t('w.adminDashboard.k245')} <strong className="text-dark">{ex.service.toFixed(2)} MAD</strong></p>
                </div>
              </div>
            )
          })()}

          {planForm && (
            <div className="pt-2 border-t border-black/[0.06]">
              <p className="text-sm font-semibold text-dark">{t('admin_plans.title')}</p>
              <p className="text-xs text-muted mt-0.5 mb-3">{t('admin_plans.hint')}</p>
              <div className="grid grid-cols-2 gap-3">
                {PLAN_FIELDS.map(f => (
                  <div key={f.key}>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5">{t(`admin_plans.${f.key}`)}</label>
                    <input
                      type="number" min="0" step={f.int ? '1' : '0.5'}
                      value={planForm[f.key]}
                      onChange={e => setPlanForm(prev => prev ? { ...prev, [f.key]: e.target.value } : prev)}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {!planForm && (
          <div className="pt-2 border-t border-black/[0.06]">
            <label className="block text-xs font-medium text-gray-500 mb-1.5">{t('w.adminDashboard.k246')}</label>
            <input
              type="number" min="0" max="100" step="0.5"
              value={commissionPct}
              onChange={e => setCommissionPct(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-dark outline-none focus:ring-2 focus:ring-[#a8481c]/40"
            />
            <p className="text-xs text-muted mt-1.5">
              {t('w.adminDashboard.k247')} {parseFloat(commissionPct) || 0}% → <strong className="text-dark">{(100 - (100 * (parseFloat(commissionPct) || 0) / 100)).toFixed(2)} MAD</strong> {t('w.adminDashboard.k248')}
            </p>
          </div>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-[#a8481c] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-[#d9722a] transition-colors disabled:opacity-50"
          >
            <Save size={14} /> {saving ? t('w.adminDashboard.k119') : saved ? t('w.adminDashboard.k249') : t('w.adminDashboard.k120')}
          </button>
        </div>
      )}
    </div>
  )
}

const NAV_ITEMS = [
  { key: 'overview',       get label() { return i18n.t('w.adminDashboard.k7') },   icon: LayoutDashboard },
  { key: 'users',          get label() { return i18n.t('w.adminDashboard.k2') },  icon: Users },
  { key: 'restaurants',    get label() { return i18n.t('w.adminDashboard.k3') },   icon: Store },
  { key: 'vitrine',        get label() { return i18n.t('w.adminDashboard.k250') },       icon: Monitor },
  { key: 'orders',         get label() { return i18n.t('w.adminDashboard.k4') },     icon: Package },
  { key: 'reviews',        get label() { return i18n.t('w.adminDashboard.k5') },          icon: Star },
  { key: 'messages',       get label() { return i18n.t('w.adminDashboard.k251') },      icon: Mail },
  { key: 'subscriptions',  get label() { return i18n.t('w.adminDashboard.k144') },   icon: Crown },
  { key: 'wallets',        get label() { return i18n.t('w.adminDashboard.k252') }, icon: Wallet },
  { key: 'team',           get label() { return i18n.t('w.adminDashboard.k126') },        icon: Users2 },
  { key: 'drivers',        get label() { return i18n.t('w.adminDashboard.k204') },      icon: Bike },
  { key: 'trust',          get label() { return i18n.t('w.adminDashboard.k254') },      icon: ShieldCheck },
  { key: 'delivery',       get label() { return i18n.t('w.adminDashboard.k224') },     icon: Truck },
  { key: 'promos',         get label() { return i18n.t('w.adminDashboard.k255') },   icon: PromoIcon },
  { key: 'incidents',      get label() { return i18n.t('w.ins.incidents') },          icon: IncidentIcon },
  { key: 'timing',         get label() { return i18n.t('w.ins.timing') },             icon: Timer },
  { key: 'finance',        get label() { return i18n.t('w.ins.finance') },            icon: Landmark },
  { key: 'pipeline',       get label() { return i18n.t('w.ins.pipeline') },           icon: Briefcase },
  { key: 'growth',         get label() { return i18n.t('w.ins.growth') },             icon: LineChart },
  { key: 'audience',       get label() { return i18n.t('w.aud.title') },              icon: Activity },
  { key: 'audit',          get label() { return i18n.t('w.ins.audit') },              icon: History },
]

function Sidebar({ active, setActive, onSignOut, user, mobileOpen, setMobileOpen, collapsed, setCollapsed }: {
  active: string
  setActive: (s: string) => void
  onSignOut: () => void
  user: any
  mobileOpen: boolean
  setMobileOpen: (v: boolean) => void
  collapsed: boolean
  setCollapsed: (fn: (v: boolean) => boolean) => void
}) {
  const { t } = useTranslation()
  const { profile: sideProfile } = useAuth()
  const sideAccess: AdminAccess = { isSuperAdmin: sideProfile?.role === 'admin', team: (sideProfile?.staff_team ?? null) as StaffTeam | null }
  const initials = (user?.full_name || user?.email || 'A')
    .split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()

  const content = (
    <div className="flex flex-col h-full min-h-0">
      {/* Logo */}
      <div className={`${collapsed ? 'px-2 py-5 justify-center' : 'px-6 py-5'} flex items-center justify-between border-b border-black/[0.06]`}>
        <div className="flex items-center gap-2">
          <img src={Logo} alt="DiaTable" className="w-7 h-7 object-contain shrink-0" />
          {!collapsed && (
            <>
              <span className="t-h4 text-dark">
                Dia<span className="text-[#a8481c]">Table</span>
              </span>
              <span className="text-[10px] px-1.5 py-0.5 bg-red-600 text-white rounded font-semibold tracking-wide">{t('w.adminDashboard.k42')}</span>
            </>
          )}
        </div>
        <button onClick={() => setMobileOpen(false)} className="lg:hidden text-muted hover:text-dark">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Avatar */}
      <div className={`${collapsed ? 'px-2 py-5 justify-center' : 'px-6 py-5'} flex items-center gap-3 border-b border-black/[0.06]`}>
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#b9562a] to-[#8f3d17] flex items-center justify-center text-white font-bold text-sm shrink-0">
          {initials}
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-semibold text-dark truncate">{user?.full_name || user?.email || ''}</p>
            <p className="text-xs font-semibold truncate" style={{ color: '#a8481c' }}>{sideAccess.isSuperAdmin ? t('w.staff.super_admin') : sideAccess.team ? t(`w.staff.team_${sideAccess.team}`) : ''}</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.filter(({ key }) => canOpenSection(key, sideAccess)).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => { setActive(key); setMobileOpen(false) }}
            title={collapsed ? label : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all text-left
              ${collapsed ? 'justify-center px-0' : ''}
              ${active === key
                ? 'bg-[#a8481c]/10 text-[#a8481c] font-semibold'
                : 'text-muted hover:bg-cream hover:text-dark'
              }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && label}
          </button>
        ))}
      </nav>

      {/* Sign out: always visible under the scrolling menu */}
      <div className="px-3 py-3 border-t border-black/[0.06] shrink-0">
        <button
          onClick={onSignOut}
          title={collapsed ? t('w.adminDashboard.k260') : undefined}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-muted hover:bg-red-50 hover:text-red-600 transition-colors ${collapsed ? 'justify-center px-0' : ''}`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && t('w.adminDashboard.k260')}
        </button>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(v => !v)}
        className="hidden lg:flex w-full shrink-0 items-center justify-center py-3 text-muted hover:text-dark transition-colors border-t border-black/[0.06]"
        title={collapsed ? "Agrandir" : "Réduire"}
      >
        <ChevronLeft className={`w-4 h-4 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
      </button>
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside className={`hidden lg:flex flex-col h-screen bg-white border-r border-black/[0.06] fixed left-0 top-0 bottom-0 z-30 transition-all duration-300 ${collapsed ? 'w-16' : 'w-64'}`}>
        {content}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 h-full bg-white flex flex-col z-50 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  )
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const { t } = useTranslation()
  const [activeSection, setActiveSection] = useState('overview')
  const { profile: me } = useAuth()
  const access: AdminAccess = { isSuperAdmin: me?.role === 'admin', team: (me?.staff_team ?? null) as StaffTeam | null }
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  // Leave even if the network call fails: the local session is cleared first.
  const handleSignOut = async () => {
    try { await signOut() } catch { /* already signed out locally */ }
    navigate('/', { replace: true })
  }

  const renderSection = () => {
    if (!canOpenSection(activeSection, access)) return <SectionOverview access={access} />
    switch (activeSection) {
      case 'overview': return <SectionOverview access={access} />
      case 'users': return <SectionUsers />
      case 'restaurants': return <SectionRestaurants access={access} />
      case 'vitrine': return <SectionVitrineAccueil />
      case 'orders': return <SectionOrders canEdit={canEditOrders(access)} />
      case 'reviews': return <SectionReviews />
      case 'messages': return <SectionMessages />
      case 'subscriptions': return <SectionSubscriptions />
      case 'wallets': return <SectionWallets />
      case 'team': return <SectionTeam />
      case 'drivers': return <SectionDrivers canManageFleet={canManageDriverFleet(access)} />
      case 'trust': return <PartnerTrustSection identity={canTrustIdentity(access)} money={canTrustMoney(access)} settings={access.isSuperAdmin} />
      case 'delivery': return <SectionDeliverySettings />
      case 'promos': return <PromoCodesSection />
      case 'incidents': return <SectionIncidents />
      case 'timing': return <SectionTiming />
      case 'finance': return <SectionFinance />
      case 'pipeline': return <SectionPipeline />
      case 'growth': return <SectionGrowth />
      case 'audience': return <SectionAudience />
      case 'audit': return <SectionAudit />
      default: return <SectionOverview access={access} />
    }
  }

  return (
    <div className="min-h-screen bg-cream font-sans">
      <Sidebar
        active={activeSection}
        setActive={setActiveSection}
        onSignOut={handleSignOut}
        user={user}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
      />

      {/* Main content */}
      <div className={`min-h-screen flex flex-col transition-all duration-300 ${collapsed ? 'lg:pl-16' : 'lg:pl-64'}`}>
        {/* Mobile top bar */}
        <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-black/[0.06] sticky top-0 z-20">
          <button onClick={() => setMobileOpen(true)} className="text-muted hover:text-dark">
            <Menu className="w-6 h-6" />
          </button>
          <span className="t-h4 text-dark">
            Dia<span className="text-[#a8481c]">Table</span>
            <span className="ml-2 text-[10px] px-1.5 py-0.5 bg-red-600 text-white rounded font-semibold tracking-wide align-middle">{t('w.adminDashboard.k42')}</span>
          </span>
          <div className="w-6" />
        </div>

        {/* Page content */}
        <main className="flex-1 p-6 lg:p-8">
          {renderSection()}
        </main>
      </div>
    </div>
  )
}
