import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { getCuisineIcon } from '../lib/cuisineIcons'
import { getGradient } from '../lib/gradients'
import { dateLocale } from '../lib/locale'
import { editProfileSchema, changePasswordSchema, flattenErrors } from '@diatable/core'
import { FormInput } from '../components/ui/FormInput'
import PaginationControls from '../components/ui/PaginationControls'
import { Package, Heart, Settings, MapPin, MessageCircle, ChevronRight, Camera, X, LogOut, LayoutDashboard } from 'lucide-react'
import { plainCuisineLabel } from '../lib/cuisineLabel'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const CARD = '#fffdf9'
const LINE = '#e8dfd2'
const TERRA = '#a8481c'
const MUTED = '#6b5d54'

const FAVORITES_PAGE_SIZE = 6
const ORDERS_SHOWN = 8
const AVATAR_BUCKET = 'avatars'

/** One colour per order status (a dot + the text). */
const STATUS_COLOR: Record<string, string> = {
  pending: '#b45309', confirmed: '#1d4ed8', preparing: TERRA, ready: '#6d28d9', delivered: '#2f6b3a', cancelled: '#b42318',
}

type Tab = 'commandes' | 'favoris' | 'compte'

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Profile() {
  const { t } = useTranslation()
  const { user, profile, signOut, refreshProfile, canAccessAdmin } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isCustomer = !profile?.role || profile?.role === 'client'
  const [tab, setTab] = useState<Tab>(isCustomer ? 'commandes' : 'favoris')
  const [editInfoOpen, setEditInfoOpen] = useState(false)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || t('profile.default_user')
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
  const avatarUrl = (profile as any)?.avatar_url as string | null | undefined
  const memberSince = profile?.created_at ? new Date(profile.created_at).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric' }) : null
  const roleLabel = profile?.role === 'vendor' ? t('profile.role_vendor') : profile?.role === 'admin' ? t('profile.role_admin') : profile?.role === 'driver' ? t('w.staff.driver') : profile?.role === 'staff' ? t('profile.role_staff') : t('profile.role_client')

  const STATUS_LABELS: Record<string, string> = {
    pending: t('profile.status_pending'), confirmed: t('profile.status_confirmed'), preparing: t('profile.status_preparing'),
    ready: t('profile.status_ready'), delivered: t('profile.status_delivered'), cancelled: t('profile.status_cancelled'),
  }

  const { data: ordersResult, isLoading: loadingOrders } = useQuery({
    queryKey: ['profile', 'orders', user?.id],
    queryFn: async () => {
      const { data, count } = await supabase
        .from('orders')
        .select('*, restaurant:restaurants(name, cuisine, cuisine_label, flag)', { count: 'exact' })
        .eq('customer_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(ORDERS_SHOWN)
      return { data: (data || []) as any[], count: count ?? 0 }
    },
    enabled: !!user && isCustomer,
  })
  const orders = ordersResult?.data ?? []

  const [favoritesPage, setFavoritesPage] = useState(0)
  const { data: favoritesResult, isLoading: loadingFavorites } = useQuery({
    queryKey: ['profile', 'favorites', user?.id, favoritesPage],
    queryFn: async () => {
      const from = favoritesPage * FAVORITES_PAGE_SIZE
      const { data, count } = await supabase
        .from('restaurant_likes')
        .select('*, restaurant:restaurants(id, name, cuisine, cuisine_label, flag, gradient, location, image_url)', { count: 'exact' })
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .range(from, from + FAVORITES_PAGE_SIZE - 1)
      return { data: ((data || []) as any[]).map((l: any) => l.restaurant).filter(Boolean), count: count ?? 0 }
    },
    enabled: !!user,
    placeholderData: keepPreviousData,
  })
  const favorites = favoritesResult?.data ?? []
  const favoritesTotal = favoritesResult?.count ?? 0
  const favoritesTotalPages = Math.max(1, Math.ceil(favoritesTotal / FAVORITES_PAGE_SIZE))

  async function handleSignOut() {
    try { await signOut() } catch { /* signed out locally */ }
    navigate('/', { replace: true })
  }

  async function removeFavorite(restaurantId: string) {
    const { error } = await supabase.from('restaurant_likes').delete().eq('restaurant_id', restaurantId).eq('user_id', user!.id)
    if (error) { toast.error(error.message); return }
    void queryClient.invalidateQueries({ queryKey: ['profile', 'favorites'] })
    void queryClient.invalidateQueries({ queryKey: ['vendeur', restaurantId, 'likes'] })
  }

  // Profile photo: square image in the public "avatars" bucket, under the user's own folder.
  async function changePhoto(file: File) {
    if (!user) return
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) { toast.error(t('profile.photo_invalid')); return }
    setUploading(true)
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${user.id}/avatar_${Date.now()}.${ext}`
    const up = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, { contentType: file.type, upsert: true, cacheControl: '31536000' })
    if (up.error) { setUploading(false); toast.error(t('profile.photo_error')); return }
    const url = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl
    const { error } = await (supabase.from('profiles') as any).update({ avatar_url: url }).eq('id', user.id)
    setUploading(false)
    if (error) { toast.error(t('profile.photo_error')); return }
    await refreshProfile()
    toast.success(t('profile.photo_saved'))
  }

  const tabs: { id: Tab; label: string; Icon: typeof Package; count?: number }[] = [
    ...(isCustomer ? [{ id: 'commandes' as Tab, label: t('profile.tab_orders'), Icon: Package, count: ordersResult?.count }] : []),
    { id: 'favoris', label: t('profile.tab_favorites'), Icon: Heart, count: favoritesTotal },
    { id: 'compte', label: t('profile.tab_account'), Icon: Settings },
  ]
  const lastOrder = orders[0]

  return (
    <div className="min-h-screen" style={{ backgroundColor: PAPER, color: INK }}>
      {/* Header */}
      <header className="max-w-6xl mx-auto px-5 md:px-8 pt-28 md:pt-36 pb-10">
        <div className="flex flex-col md:flex-row md:items-end gap-6 md:gap-8">
          <div className="relative w-24 h-24 md:w-28 md:h-28 flex-none">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full rounded-full object-cover" style={{ border: `4px solid ${CARD}` }} />
            ) : (
              <div className="w-full h-full rounded-full flex items-center justify-center font-serif font-black text-3xl text-white" style={{ backgroundColor: TERRA }}>{initials}</div>
            )}
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
              aria-label={t('profile.change_photo')} title={t('profile.change_photo')}
              className="absolute -bottom-1 -right-1 w-10 h-10 rounded-full flex items-center justify-center text-white disabled:opacity-60" style={{ backgroundColor: INK, border: `3px solid ${PAPER}` }}>
              {uploading ? <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <Camera size={16} />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void changePhoto(f) }} />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: TERRA }}>{roleLabel}{memberSince ? ` · ${t('profile.member_since', { date: memberSince })}` : ''}</p>
            <h1 className="t-h2 mt-1 truncate">{displayName}</h1>
            <p className="mt-1 text-[15px] truncate" style={{ color: MUTED }}>{user?.email}</p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {profile?.role === 'vendor' && (
              <Link to="/tableau-de-bord" className="rounded-full px-5 py-3 text-sm font-bold text-white flex items-center gap-2" style={{ backgroundColor: TERRA }}>
                <LayoutDashboard size={16} /> {t('profile.dashboard')}
              </Link>
            )}
            {canAccessAdmin && (
              <Link to="/admin" className="rounded-full px-5 py-3 text-sm font-bold text-white flex items-center gap-2" style={{ backgroundColor: TERRA }}>
                <LayoutDashboard size={16} /> {t('profile.admin_dashboard')}
              </Link>
            )}
            <Link to="/messages" className="rounded-full px-5 py-3 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.03]" style={{ borderColor: INK }}>
              <MessageCircle size={16} /> {t('nav.messages')}
            </Link>
          </div>
        </div>

        {/* Figures */}
        <dl className={`mt-10 grid ${isCustomer ? 'grid-cols-3' : 'grid-cols-2'} rounded-[24px] overflow-hidden`} style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
          {[
            ...(isCustomer ? [{ label: t('profile.stat_orders'), value: String(ordersResult?.count ?? '—') }] : []),
            { label: t('profile.stat_favorites'), value: String(favoritesTotal) },
            isCustomer
              ? { label: t('profile.stat_last'), value: lastOrder ? new Date(lastOrder.created_at).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' }) : '—' }
              : { label: t('profile.field_member_since'), value: memberSince ?? '—' },
          ].map((f, i) => (
            <div key={f.label} className="px-5 py-5 md:px-7" style={{ borderLeft: i ? `1px solid ${LINE}` : undefined }}>
              <dd className="font-serif font-black text-[1.6rem] md:text-[2rem] leading-none">{f.value}</dd>
              <dt className="mt-2 text-[13px]" style={{ color: MUTED }}>{f.label}</dt>
            </div>
          ))}
        </dl>
      </header>

      <div className="max-w-6xl mx-auto px-5 md:px-8 pb-20 grid gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* Menu */}
        <nav className="lg:sticky lg:top-28 self-start flex lg:flex-col gap-1 overflow-x-auto scrollbar-hide" aria-label={t('profile.tab_account')}>
          {tabs.map(({ id, label, Icon, count }) => {
            const on = tab === id
            return (
              <button key={id} onClick={() => setTab(id)} aria-current={on ? 'page' : undefined}
                className="flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-semibold whitespace-nowrap transition-colors text-left"
                style={on ? { backgroundColor: CARD, border: `1px solid ${LINE}`, color: INK } : { border: '1px solid transparent', color: MUTED }}>
                <Icon size={18} style={{ color: on ? TERRA : MUTED }} />
                <span className="flex-1">{label}</span>
                {count != null && count > 0 && <span className="text-xs font-bold rounded-full px-2 py-0.5" style={{ backgroundColor: on ? '#f6e6da' : '#efe6d8', color: on ? TERRA : MUTED }}>{count}</span>}
              </button>
            )
          })}
          <button onClick={handleSignOut} className="flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-semibold whitespace-nowrap lg:mt-4" style={{ color: '#b42318' }}>
            <LogOut size={18} /> {t('profile.sign_out')}
          </button>
        </nav>

        <section className="min-w-0">
          {/* Orders */}
          {tab === 'commandes' && isCustomer && (
            <>
              <div className="flex items-end justify-between gap-4 mb-5">
                <h2 className="t-h3">{t('profile.last_orders')}</h2>
                <Link to="/mes-commandes" className="text-sm font-bold flex items-center gap-1 hover:underline underline-offset-4" style={{ color: TERRA }}>
                  {t('profile.see_all')} <ChevronRight size={16} />
                </Link>
              </div>
              {loadingOrders ? (
                <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="h-20 rounded-[22px] animate-pulse" style={{ backgroundColor: '#efe6d8' }} />)}</div>
              ) : orders.length === 0 ? (
                <Empty title={t('profile.no_orders')} sub={t('profile.no_orders_sub')} cta={t('profile.explore_restaurants')} />
              ) : (
                <ul className="rounded-[22px] overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
                  {orders.map((o, i) => {
                    const Icon = getCuisineIcon(o.restaurant?.cuisine)
                    const color = STATUS_COLOR[o.status] ?? MUTED
                    return (
                      <li key={o.id} style={{ borderTop: i ? `1px solid ${LINE}` : undefined }}>
                        <Link to="/mes-commandes" className="flex items-center gap-4 px-5 py-4 hover:bg-black/[0.015] transition-colors">
                          <span className="w-12 h-12 rounded-2xl flex items-center justify-center flex-none" style={{ backgroundColor: '#f6e6da', color: TERRA }}><Icon size={22} /></span>
                          <span className="flex-1 min-w-0">
                            <span className="block font-bold truncate">{o.restaurant?.name || t('w.orderTracking.k11')}</span>
                            <span className="block text-sm" style={{ color: MUTED }}>
                              {new Date(o.created_at).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' })} · #{o.id.slice(0, 8).toUpperCase()}
                            </span>
                          </span>
                          <span className="text-right flex-none">
                            <span className="block font-bold tabular-nums">{Number(o.total).toFixed(2)} MAD</span>
                            <span className="inline-flex items-center gap-1.5 text-[13px] font-bold" style={{ color }}>
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />{STATUS_LABELS[o.status] ?? o.status}
                            </span>
                          </span>
                          <ChevronRight size={18} className="flex-none" style={{ color: '#c9b9a8' }} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}

          {/* Favourites */}
          {tab === 'favoris' && (
            <>
              <h2 className="t-h3 mb-5">{t('profile.my_favorites')}</h2>
              {loadingFavorites ? (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map(i => <div key={i} className="aspect-[4/3] rounded-[22px] animate-pulse" style={{ backgroundColor: '#efe6d8' }} />)}</div>
              ) : favorites.length === 0 ? (
                <Empty title={t('profile.no_favorites')} sub={t('profile.no_favorites_sub')} cta={t('profile.explore_restaurants')} />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {favorites.map(r => {
                    const Icon = getCuisineIcon(r.cuisine)
                    return (
                      <div key={r.id} className="group relative">
                        <Link to={`/restaurants/${r.id}`} className="block">
                          <div className="aspect-[4/3] rounded-[22px] overflow-hidden relative" style={!r.image_url ? { background: getGradient(r.gradient) } : undefined}>
                            {r.image_url
                              ? <img src={r.image_url} alt={r.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" loading="lazy" />
                              : <div className="absolute inset-0 flex items-center justify-center"><Icon size={44} className="text-white/90" /></div>}
                          </div>
                          <p className="mt-3 t-h4 truncate">{r.name}</p>
                          <p className="text-sm flex items-center gap-1" style={{ color: MUTED }}><MapPin size={13} /> {[plainCuisineLabel(r.cuisine_label), r.location].filter(Boolean).join(' · ')}</p>
                        </Link>
                        <button type="button" onClick={() => void removeFavorite(r.id)} aria-label={t('profile.remove_favorite')} title={t('profile.remove_favorite')}
                          className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: CARD }}>
                          <Heart size={18} style={{ color: TERRA, fill: TERRA }} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
              {!loadingFavorites && <PaginationControls page={favoritesPage} totalPages={favoritesTotalPages} onPageChange={setFavoritesPage} className="mt-8" />}
            </>
          )}

          {/* Account */}
          {tab === 'compte' && (
            <>
              <h2 className="t-h3 mb-5">{t('profile.account_info')}</h2>
              <dl className="rounded-[22px] overflow-hidden" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
                {[
                  { label: t('profile.field_name'), value: displayName, action: () => setEditInfoOpen(true) },
                  { label: t('profile.field_email'), value: user?.email ?? '—' },
                  { label: t('profile.password'), value: '••••••••', action: () => setChangePasswordOpen(true) },
                  { label: t('profile.photo'), value: avatarUrl ? t('profile.photo_set') : t('profile.photo_none'), action: () => fileRef.current?.click() },
                  { label: t('profile.field_role'), value: roleLabel },
                  { label: t('profile.field_member_since'), value: memberSince ?? '—' },
                ].map((f, i) => (
                  <div key={f.label} className="flex items-center gap-4 px-5 md:px-6 py-4" style={{ borderTop: i ? `1px solid ${LINE}` : undefined }}>
                    <dt className="w-40 flex-none text-sm" style={{ color: MUTED }}>{f.label}</dt>
                    <dd className="flex-1 min-w-0 font-semibold truncate">{f.value}</dd>
                    {f.action && (
                      <button type="button" onClick={f.action} className="text-sm font-bold hover:underline underline-offset-4" style={{ color: TERRA }}>{t('profile.edit')}</button>
                    )}
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-sm" style={{ color: MUTED }}>
                {t('profile.delete_hint')} <Link to="/contact" className="font-bold underline underline-offset-4" style={{ color: INK }}>{t('nav.contact')}</Link>
              </p>
            </>
          )}
        </section>
      </div>

      {editInfoOpen && <EditInfoModal onClose={() => setEditInfoOpen(false)} />}
      {changePasswordOpen && <ChangePasswordModal onClose={() => setChangePasswordOpen(false)} />}
    </div>
  )
}

function Empty({ title, sub, cta }: { title: string; sub: string; cta: string }) {
  return (
    <div className="rounded-[22px] px-6 py-12 text-center" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
      <p className="t-h4">{title}</p>
      <p className="text-sm mt-1 mb-5" style={{ color: MUTED }}>{sub}</p>
      <Link to="/restaurants" className="inline-block rounded-full px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: TERRA }}>{cta}</Link>
    </div>
  )
}

/** Shared frame of the two small dialogs. */
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative max-w-sm w-full rounded-[24px] p-6 animate-[fadeIn_.15s_ease-out]" style={{ backgroundColor: CARD, color: INK }}>
        <button onClick={onClose} className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/[0.05]" aria-label={t('common.close')}>
          <X size={18} />
        </button>
        <h3 className="t-h3 mb-5 pr-8">{title}</h3>
        {children}
      </div>
    </div>
  )
}

function DialogButtons({ onClose, onSave, saving }: { onClose: () => void; onSave: () => void; saving: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="flex gap-3 mt-6">
      <button onClick={onClose} className="flex-1 rounded-full px-4 py-3 text-sm font-bold border-[1.5px]" style={{ borderColor: '#d9cfc2' }}>{t('common.cancel')}</button>
      <button onClick={onSave} disabled={saving} className="flex-1 rounded-full px-4 py-3 text-sm font-bold text-white disabled:opacity-60" style={{ backgroundColor: INK }}>{t('common.save')}</button>
    </div>
  )
}

function EditInfoModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { user, profile, refreshProfile } = useAuth()
  const toast = useToast()
  const [fullName, setFullName] = useState(profile?.full_name || user?.user_metadata?.full_name || '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    const result = editProfileSchema.safeParse({ fullName })
    if (!result.success) { setErrors(flattenErrors(result.error)); return }
    setErrors({})
    setSaving(true)
    const { error } = await (supabase.from('profiles') as any).update({ full_name: result.data.fullName }).eq('id', user!.id)
    setSaving(false)
    if (error) { toast.error(error.message); return }
    await refreshProfile()
    toast.success(t('profile.save_success'))
    onClose()
  }

  return (
    <Dialog title={t('profile.edit_info_title')} onClose={onClose}>
      <FormInput label={t('profile.full_name_label')} value={fullName} onChange={e => setFullName(e.target.value)} required />
      {errors.fullName && <p className="text-sm mt-1" style={{ color: '#b42318' }}>{errors.fullName}</p>}
      <DialogButtons onClose={onClose} onSave={handleSave} saving={saving} />
    </Dialog>
  )
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { updatePassword } = useAuth()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    const result = changePasswordSchema.safeParse({ password, confirm })
    if (!result.success) { setErrors(flattenErrors(result.error)); return }
    setErrors({})
    setSaving(true)
    const { error } = await updatePassword(result.data.password)
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success(t('profile.password_updated'))
    onClose()
  }

  return (
    <Dialog title={t('profile.change_password_title')} onClose={onClose}>
      <FormInput label={t('profile.new_password_label')} type="password" value={password} onChange={e => setPassword(e.target.value)} required />
      {errors.password && <p className="text-sm mt-1" style={{ color: '#b42318' }}>{errors.password}</p>}
      <div className="mt-4">
        <FormInput label={t('profile.confirm_password_label')} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
      </div>
      {errors.confirm && <p className="text-sm mt-1" style={{ color: '#b42318' }}>{errors.confirm}</p>}
      <DialogButtons onClose={onClose} onSave={handleSave} saving={saving} />
    </Dialog>
  )
}
