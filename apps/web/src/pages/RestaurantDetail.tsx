import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { plainCuisineLabel } from '../lib/cuisineLabel'
import { applySeo, restaurantJsonLd, SITE_ORIGIN, type SeoRestaurant } from '../lib/seo'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { useRestaurantDetail } from '../hooks/useRestaurantDetail'
import { useAvis } from '../hooks/useAvis'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { getGradient } from '../lib/gradients'
import StarRating from '../components/ui/StarRating'
import { getCuisineIcon } from '../lib/cuisineIcons'
import type { MenuItem as MenuItemType } from '@diatable/core'
import type { ReviewWithDate } from '../hooks/useAvis'
import {
  ArrowLeft, Clock, MessageCircle, ShieldCheck, Star, Utensils,
  Heart, Pencil, Trash2, Plus, X, ChefHat, ChevronLeft, ChevronRight, Link2, Check, Share2,
} from 'lucide-react'
import { dishPrice, getEffectivelyOpen, getClosedReason, prepWindow, promoPercent, queryKeys, sortOptionGroups, type CartOption } from '@diatable/core'
import DishOptionsModal from '../components/DishOptionsModal'
import AdBanner from '../components/AdBanner'
import CartPanel from '../components/cart/CartPanel'
import CartBar from '../components/cart/CartBar'
import QuantityStepper from '../components/cart/QuantityStepper'
import Flag, { flagForCuisine } from '../components/ui/Flag'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const CARD = '#fffdf9'
const LINE = '#e8dfd2'
const TERRA = '#a8481c'
const MUTED = '#6b5d54'
const BODY = '#4a3f38'

/** Reviews shown per page on the web. */
const REVIEWS_PER_PAGE = 4

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface LightboxData { src: string; alt: string }

function Lightbox({ src, alt, onClose }: LightboxData & { onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/85 backdrop-blur-sm" onClick={onClose}>
      <button className="absolute top-4 right-4 text-white/70 hover:text-white" onClick={onClose} aria-label={t('rd.close')}>
        <X size={24} />
      </button>
      <img src={src} alt={alt} className="max-w-[90vw] max-h-[90vh] rounded-2xl object-contain" />
    </div>
  )
}

interface MenuItemProps {
  item: MenuItemType
  /** Quantity of this dish already in the cart (0 if none, or cart from another restaurant). */
  quantity: number
  onAddToCart: (item: MenuItemType) => void
  onSetQuantity: (item: MenuItemType, quantity: number) => void
  restaurantClosed: boolean
  onImageClick: (src: string, alt: string) => void
}

/** One dish: text on the left (name, description, tags, price + add), photo on the right. */
function MenuItem({ item, quantity, onAddToCart, onSetQuantity, restaurantClosed, onImageClick }: MenuItemProps) {
  const { t } = useTranslation()
  const hasOptions = sortOptionGroups(item.menu_option_groups).length > 0
  const promo = promoPercent(item)
  const w = prepWindow(item.prep_time_min, item.prep_time_max)

  return (
    <div className="flex gap-4 py-5 first:pt-1 last:pb-1" style={{ borderBottom: `1px solid ${LINE}` }}>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-baseline gap-2 flex-wrap">
          <h3 className="t-h4" style={{ color: INK }}>{item.name}</h3>
          {item.is_popular && <span className="text-xs font-bold" style={{ color: TERRA }}>{t('rd.popular')}</span>}
        </div>
        {item.description && (
          <p className="mt-1 text-[15px] leading-relaxed line-clamp-2" style={{ color: MUTED }}>{item.description}</p>
        )}
        {((item.dietary_tags?.length ?? 0) > 0 || w) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]" style={{ color: MUTED }}>
            {item.dietary_tags?.map(tag => (
              <span key={tag} className="font-semibold" style={{ color: tag === 'epice' ? '#b42318' : '#2f6b3a' }}>
                {t(`mobile.dish_info.tag_${tag}`)}
              </span>
            ))}
            {w && <span className="flex items-center gap-1"><Clock size={12} /> {t('rd.prep_value', { min: w.min, max: w.max })}</span>}
          </div>
        )}
        {(item.allergens?.length ?? 0) > 0 && (
          <p className="text-[13px] mt-1" style={{ color: MUTED }}>
            {t('mobile.dish_info.contains', { list: item.allergens.map(a => t(`mobile.dish_info.allergen_${a}`)).join(', ') })}
          </p>
        )}
        <div className="mt-3 flex items-center gap-4">
          <span className="font-bold tabular-nums" style={{ color: promo ? TERRA : INK }}>
            {dishPrice(item)} MAD
            {promo ? <s className="ml-2 text-[13px] font-normal" style={{ color: MUTED }}>{item.price} MAD</s> : null}
          </span>
          {quantity > 0 && !restaurantClosed && !hasOptions ? (
            <QuantityStepper
              tone="solid"
              quantity={quantity}
              name={item.name}
              onDecrease={() => onSetQuantity(item, quantity - 1)}
              onIncrease={() => onSetQuantity(item, quantity + 1)}
            />
          ) : (
            <button
              onClick={() => { if (!restaurantClosed) onAddToCart(item) }}
              disabled={restaurantClosed}
              className="flex items-center gap-1.5 h-9 px-4 rounded-full text-sm font-bold transition-transform enabled:hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={restaurantClosed
                ? { backgroundColor: '#ece3d6', color: MUTED, cursor: 'not-allowed' }
                : { backgroundColor: INK, color: '#fff', outlineColor: TERRA }}
              aria-label={restaurantClosed ? t('rd.restaurant_closed') : t('rd.add_to_cart', { name: item.name })}
            >
              {restaurantClosed ? t('rd.closed') : <><Plus size={15} aria-hidden="true" /> {t('rd.add')}</>}
            </button>
          )}
        </div>
      </div>
      {item.image_url && (
        <button
          onClick={() => onImageClick(item.image_url!, item.name)}
          className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden flex-none self-start"
          aria-label={item.name}
        >
          <img src={item.image_url} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-300 hover:scale-105" />
        </button>
      )}
    </div>
  )
}

function ReviewRow({ review }: { review: ReviewWithDate }) {
  return (
    <article className="py-5 first:pt-1 last:pb-1" style={{ borderBottom: `1px solid ${LINE}` }}>
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-none" style={{ backgroundColor: '#ece3d6', color: INK }}>
          {review.initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold truncate" style={{ color: INK }}>{review.name}</p>
          <div className="flex items-center gap-2 text-[13px]" style={{ color: MUTED }}>
            <StarRating rating={review.rating} />
            <span>{review.date}</span>
          </div>
        </div>
      </div>
      {review.text && <p className="mt-3 text-[15px] leading-relaxed" style={{ color: BODY }}>{review.text}</p>}
    </article>
  )
}

/** "‹ 1 2 3 … 9 ›": numbered pages, the current one filled. */
function Pager({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  const { t } = useTranslation()
  if (totalPages <= 1) return null
  const pages: (number | '…')[] = []
  for (let i = 0; i < totalPages; i++) {
    if (i === 0 || i === totalPages - 1 || Math.abs(i - page) <= 1) pages.push(i)
    else if (pages[pages.length - 1] !== '…') pages.push('…')
  }
  const arrow = 'w-10 h-10 rounded-full flex items-center justify-center border transition-colors disabled:opacity-30 disabled:pointer-events-none hover:bg-black/[0.04]'
  return (
    <nav className="mt-6 flex items-center justify-center gap-1.5" aria-label={t('rd.reviews_pages')}>
      <button type="button" className={arrow} style={{ borderColor: LINE }} disabled={page === 0} onClick={() => onChange(page - 1)} aria-label={t('rd.prev_page')}>
        <ChevronLeft size={18} />
      </button>
      {pages.map((p, i) => p === '…' ? (
        <span key={`gap-${i}`} className="w-8 text-center" style={{ color: MUTED }}>…</span>
      ) : (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className="w-10 h-10 rounded-full text-sm font-bold transition-colors"
          style={p === page ? { backgroundColor: INK, color: '#fff' } : { color: INK }}
        >
          {p + 1}
        </button>
      ))}
      <button type="button" className={arrow} style={{ borderColor: LINE }} disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)} aria-label={t('rd.next_page')}>
        <ChevronRight size={18} />
      </button>
    </nav>
  )
}

function StarSelector({ value, hover, onRate, onHover, onLeave }: { value: number; hover: number; onRate: (n: number) => void; onHover: (n: number) => void; onLeave: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex gap-1" onMouseLeave={onLeave}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" onClick={() => onRate(n)} onMouseEnter={() => onHover(n)} className="transition-transform hover:scale-110" aria-label={t('rd.star', { count: n })}>
          <Star size={28} style={n <= (hover || value) ? { color: TERRA, fill: TERRA } : { color: '#d9cfc2' }} />
        </button>
      ))}
    </div>
  )
}

export default function RestaurantDetail() {
  const { t, i18n } = useTranslation()
  const { id: rawId } = useParams()
  // Malformed/non-UUID route params (stale links, bad bookmarks, typos) would
  // otherwise hit every query below and come back as Postgres 400s: treat
  // them the same as "no id" so the page falls through to the not-found UI.
  const id = rawId && UUID_RE.test(rawId) ? rawId : undefined
  const { user } = useAuth()
  const { addItem, cart, updateQuantity } = useCart()
  const navigate = useNavigate()
  const { restaurant, menuByCategory, loading } = useRestaurantDetail(id)
  const queryClient = useQueryClient()
  const toast = useToast()
  const ref = useScrollReveal()
  const [activeCategory, setActiveCategory] = useState(0)
  const [lightbox, setLightbox] = useState<LightboxData | null>(null)
  const [optionsFor, setOptionsFor] = useState<MenuItemType | null>(null)
  const [reviewsPage, setReviewsPage] = useState(0)
  const { data: avisResult } = useAvis(id, reviewsPage, REVIEWS_PER_PAGE)
  const reviews = avisResult?.data ?? []
  const reviewsTotal = avisResult?.count ?? 0
  const reviewsTotalPages = Math.max(1, Math.ceil(reviewsTotal / REVIEWS_PER_PAGE))

  const [reviewForm, setReviewForm] = useState({ rating: 0, text: '' })
  const [reviewHover, setReviewHover] = useState(0)
  const [submitMsg, setSubmitMsg] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [editingReview, setEditingReview] = useState(false)
  const [copied, setCopied] = useState(false)
  const [storyOpen, setStoryOpen] = useState(false)

  const categories = Object.keys(menuByCategory)
  const currentItems = menuByCategory[categories[activeCategory]] || []

  // Title, description, share preview and schema.org data of this restaurant.
  useEffect(() => {
    if (loading) return
    if (!restaurant) {
      applySeo({ title: t('seo.default_title'), description: t('seo.default_desc'), path: `/restaurants/${rawId ?? ''}`, noindex: true })
      return
    }
    const city = restaurant.location || 'Casablanca'
    const english = i18n.language?.startsWith('en')
    const label = plainCuisineLabel(restaurant.cuisine_label)
    const cuisine = english ? label : label.toLocaleLowerCase('fr')
    const vars = { name: restaurant.name, cuisine, city }
    const title = label ? t('seo.restaurant_title', vars) : t('seo.restaurant_title_nocuisine', vars)
    const path = `/restaurants/${restaurant.id}`
    const seoRestaurant = { ...(restaurant as unknown as SeoRestaurant), reviews: reviewsTotal }
    applySeo({
      title: `${title} | ${t('seo.site')}`,
      description: restaurant.description || t('seo.restaurant_desc_fallback', vars),
      path,
      image: restaurant.image_url,
      type: 'restaurant.restaurant',
      noindex: !restaurant.is_verified,
      jsonLd: restaurantJsonLd(seoRestaurant, label, `${SITE_ORIGIN}${path}`),
    })
  }, [loading, restaurant, reviewsTotal, rawId, t, i18n.language])

  // ── Likes ────────────────────────────────────────────────────────────────
  const { data: likesData = { count: 0, userLiked: false } } = useQuery({
    queryKey: ['vendeur', id, 'likes', user?.id ?? null],
    queryFn: async () => {
      const [{ count }, userLikeResult] = await Promise.all([
        supabase.from('restaurant_likes')
          .select('*', { count: 'exact', head: true })
          .eq('restaurant_id', id ?? ''),
        user
          ? supabase.from('restaurant_likes').select('id')
              .eq('restaurant_id', id ?? '').eq('user_id', user.id).maybeSingle()
          : { data: null },
      ])
      return { count: count || 0, userLiked: !!userLikeResult.data }
    },
    enabled: !!id,
  })
  const likesCount = likesData.count
  const userLiked  = likesData.userLiked

  // ── Current user's review ────────────────────────────────────────────────
  const { data: userReview = null } = useQuery({
    queryKey: ['vendeur', id, 'userReview', user?.id ?? null],
    queryFn: async () => {
      const { data } = await supabase.from('reviews').select('*')
        .eq('restaurant_id', id ?? '').eq('user_id', user!.id).maybeSingle()
      return (data as any) || null // eslint-disable-line @typescript-eslint/no-explicit-any
    },
    enabled: !!id && !!user,
  })

  function handleAddToCart(item: MenuItemType) {
    if (sortOptionGroups(item.menu_option_groups).length > 0) { setOptionsFor(item); return }
    addItem(restaurant!.id, restaurant!.name, {
      menuItemId: item.id,
      name: item.name,
      price: dishPrice(item),
    })
  }

  // Quantities shown on the menu rows only when the cart belongs to this restaurant.
  const cartIsHere = !!restaurant && cart.restaurantId === restaurant.id
  function quantityInCart(menuItemId: string) {
    if (!cartIsHere) return 0
    // A dish with options can be on several lines (one per choice).
    return cart.items.filter(i => i.menuItemId === menuItemId).reduce((n, i) => n + i.quantity, 0)
  }
  function handleSetQuantity(item: MenuItemType, quantity: number) {
    updateQuantity(item.id, quantity)
  }

  function handleAddWithOptions(item: MenuItemType, options: CartOption[], quantity: number) {
    addItem(restaurant!.id, restaurant!.name, {
      menuItemId: item.id,
      name: item.name,
      price: dishPrice(item) + options.reduce((s, o) => s + o.price, 0),
      options,
    }, quantity)
  }

  async function startConversation() {
    if (!user || !restaurant) return
    const { data: existingRaw, error: findError } = await supabase
      .from('conversations').select('id')
      .eq('customer_id', user.id).eq('restaurant_id', restaurant.id).maybeSingle()
    if (findError) { toast.error(t('common.action_failed')); return }
    const existing = existingRaw as { id: string } | null
    if (existing) { navigate('/messages?conv=' + existing.id); return }
    const { data: createdRaw, error: createError } = await (supabase.from('conversations') as any).insert({ // eslint-disable-line @typescript-eslint/no-explicit-any
      customer_id: user.id,
      vendor_id: restaurant.owner_id,
      restaurant_id: restaurant.id,
    }).select('id').single()
    const created = createdRaw as { id: string } | null
    if (createError || !created) { toast.error(t('common.action_failed')); return }
    navigate('/messages?conv=' + created.id)
  }

  // ── Mutations ─────────────────────────────────────────────────────────────
  const invalidateLikes = () =>
    queryClient.invalidateQueries({ queryKey: ['vendeur', id, 'likes'] })
  const invalidateAvis = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.vendeurAvisAll(id) })
    queryClient.invalidateQueries({ queryKey: ['vendeur', id, 'userReview'] })
    queryClient.invalidateQueries({ queryKey: queryKeys.vendeur(id) })
  }

  // Optimistic: the heart and the count change at once; a refusal puts them back.
  const likesKey = ['vendeur', id, 'likes', user?.id ?? null]
  const toggleLikeMutation = useMutation({
    mutationFn: async (liked: boolean) => {
      if (liked) {
        const { error } = await supabase.from('restaurant_likes').delete()
          .eq('restaurant_id', id ?? '').eq('user_id', user!.id)
        if (error) throw error
      } else {
        const { error } = await (supabase.from('restaurant_likes') as any) // eslint-disable-line @typescript-eslint/no-explicit-any
          .insert({ restaurant_id: id, user_id: user!.id })
        if (error) throw error
      }
    },
    onMutate: async (liked: boolean) => {
      await queryClient.cancelQueries({ queryKey: likesKey })
      const previous = queryClient.getQueryData<{ count: number; userLiked: boolean }>(likesKey)
      queryClient.setQueryData(likesKey, {
        count: Math.max(0, (previous?.count ?? 0) + (liked ? -1 : 1)),
        userLiked: !liked,
      })
      return { previous }
    },
    onError: (_error, _liked, context) => {
      if (context?.previous) queryClient.setQueryData(likesKey, context.previous)
      toast.error(t('common.action_failed'))
    },
    onSettled: () => {
      invalidateLikes()
      queryClient.invalidateQueries({ queryKey: ['profile', 'favorites'] })
    },
  })

  const submitReviewMutation = useMutation({
    mutationFn: async ({ isEditing }: { isEditing: boolean }) => {
      if (isEditing && userReview) {
        const { error } = await (supabase.from('reviews') as any) // eslint-disable-line @typescript-eslint/no-explicit-any
          .update({ rating: reviewForm.rating, text: reviewForm.text })
          .eq('id', (userReview as any).id) // eslint-disable-line @typescript-eslint/no-explicit-any
        if (error) throw error
      } else {
        const { error } = await (supabase.from('reviews') as any).insert({ // eslint-disable-line @typescript-eslint/no-explicit-any
          restaurant_id: id,
          user_id: user!.id,
          rating: reviewForm.rating,
          text: reviewForm.text,
        })
        if (error) throw error
      }
    },
    onSuccess: (_, { isEditing }: { isEditing: boolean }) => {
      setEditingReview(false)
      setSubmitError('')
      setSubmitMsg(isEditing ? t('rd.review_updated') : t('rd.review_published'))
      setReviewsPage(0)
      invalidateAvis()
    },
    onError: (err: { code?: string; message?: string }) => {
      setSubmitMsg('')
      // RLS refusal: only customers with a delivered order may review.
      const rls = err?.code === '42501' || /row-level security/i.test(err?.message ?? '')
      setSubmitError(rls ? t('rd.review_need_order') : t('rd.error_prefix') + (err?.message ?? ''))
    },
  })

  const deleteReviewMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('reviews').delete().eq('id', (userReview as any).id) // eslint-disable-line @typescript-eslint/no-explicit-any
      if (error) throw error
    },
    onSuccess: () => {
      setReviewForm({ rating: 0, text: '' })
      setEditingReview(false)
      setSubmitMsg('')
      setReviewsPage(0)
      invalidateAvis()
    },
    onError: () => toast.error(t('common.action_failed')),
  })

  const submitting  = submitReviewMutation.isPending

  function toggleLike()    { if (user) toggleLikeMutation.mutate(userLiked); else navigate('/connexion') }
  function submitReview()  { if (reviewForm.rating === 0) return; submitReviewMutation.mutate({ isEditing: editingReview }) }
  function deleteReview()  { if (userReview) deleteReviewMutation.mutate() }
  function changeReviewsPage(p: number) {
    setReviewsPage(p)
    document.getElementById('avis')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard refused */ }
  }

  const isOwner = user && restaurant && restaurant.owner_id === user.id
  const canReview = user && !isOwner
  const isHomecook = restaurant?.type === 'homecook'
  const effectivelyOpen = getEffectivelyOpen(restaurant)
  const closedReason = getClosedReason(restaurant)

  // Log a page view for the vendor's stats: skipped for the owner previewing
  // their own listing, and logged at most once per browser session.
  useEffect(() => {
    if (!restaurant?.id || isOwner) return
    const sessionKey = `dt_viewed_${restaurant.id}`
    if (sessionStorage.getItem(sessionKey)) return
    sessionStorage.setItem(sessionKey, '1')
    ;(supabase.from('restaurant_views') as any).insert({ restaurant_id: restaurant.id }) // eslint-disable-line @typescript-eslint/no-explicit-any
  }, [restaurant?.id, isOwner])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: PAPER }}>
        <div className="w-11 h-11 rounded-full animate-spin" style={{ border: '3px solid #e8dfd2', borderTopColor: TERRA }} />
      </div>
    )
  }

  if (!restaurant) return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ backgroundColor: PAPER, color: INK }}>
      <div className="text-center">
        <Utensils size={44} className="mx-auto mb-4" style={{ color: TERRA }} />
        <p className="t-h3">{t('rd.not_found')}</p>
        <Link to="/restaurants" className="mt-4 inline-flex items-center gap-1 font-bold" style={{ color: TERRA }}>
          <ArrowLeft size={16} /> {t('rd.back_to_list')}
        </Link>
      </div>
    </div>
  )

  const CuisineIcon = getCuisineIcon(restaurant.cuisine)
  const flag = flagForCuisine(restaurant.cuisine)
  const address = restaurant.address || 'Casablanca'
  const restaurantPrep = prepWindow(restaurant.prep_time_min, restaurant.prep_time_max)
  const rating = restaurant.rating != null ? Number(restaurant.rating) : null
  const ratingText = rating != null ? rating.toLocaleString(i18n.language?.startsWith('en') ? 'en-GB' : 'fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : null
  const facts = [
    isHomecook ? { label: t('rd.zone'), value: restaurant.location } : { label: t('rd.address'), value: address },
    { label: t('rd.hours'), value: restaurant.hours || t('rd.not_specified') },
    ...(restaurantPrep ? [{ label: t('rd.prep'), value: t('rd.prep_value', { min: restaurantPrep.min, max: restaurantPrep.max }) }] : []),
    { label: t('rd.payment'), value: t('rd.payment_value') },
  ]
  const shareText = encodeURIComponent(`${restaurant.name} sur DiaTable : ${typeof window !== 'undefined' ? window.location.href : ''}`)

  return (
    <div className="min-h-screen" style={{ backgroundColor: PAPER, color: INK }} ref={ref}>
      {/* Cover: the table's photo across the page, under the navbar. */}
      <div className="relative h-[300px] md:h-[380px] overflow-hidden" style={!restaurant.image_url ? { background: getGradient(restaurant.gradient) } : undefined}>
        {restaurant.image_url ? (
          <img src={restaurant.image_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <CuisineIcon size={88} className="text-white/90" />
          </div>
        )}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.1) 45%, rgba(107,42,18,0.55) 100%)' }} />
        <div className="relative max-w-6xl mx-auto px-5 md:px-8 pt-28 md:pt-32">
          <Link to="/restaurants" className="inline-flex items-center gap-2 rounded-full bg-black/35 px-3.5 py-2 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-black/50">
            <ArrowLeft size={15} /> {t('rd.all_restaurants')}
          </Link>
        </div>
      </div>

      {/* Header: a white sheet over the bottom of the cover, the country's flag on its edge. */}
      <header className="max-w-6xl mx-auto px-5 md:px-8 pb-10">
        <div className="relative -mt-24 rounded-[22px] px-5 py-6 md:px-8 md:py-7" style={{ backgroundColor: CARD, boxShadow: '0 20px 50px -20px rgba(0,0,0,0.35)' }}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          {flag && <Flag code={flag} size={104} ring={5} className="-mt-16 md:-mt-20" />}
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-extrabold uppercase tracking-[0.12em]" style={{ color: TERRA }}>
              {plainCuisineLabel(restaurant.cuisine_label)}{restaurant.location ? ` · ${restaurant.location}` : ''}
            </p>
            <h1 className="t-display mt-2">{restaurant.name}</h1>
            {isHomecook && (
              <p className="mt-2 font-serif text-lg font-bold" style={{ color: TERRA }}>{t('home_chef_page.slogan', { name: restaurant.name })}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
              <span className="flex items-center gap-2 font-bold" style={{ color: effectivelyOpen ? '#2f6b3a' : '#b42318' }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: effectivelyOpen ? '#2f6b3a' : '#b42318' }} />
                {effectivelyOpen ? t('rd.open') : t('rd.closed')}
              </span>
              {reviewsTotal > 0 && ratingText ? (
                <a href="#avis" className="flex items-center gap-1.5 hover:underline underline-offset-4">
                  <Star size={16} style={{ color: TERRA, fill: TERRA }} />
                  <span className="font-bold">{ratingText}</span>
                  <span style={{ color: MUTED }}>({t('rd.reviews_count', { count: reviewsTotal })})</span>
                </a>
              ) : (
                <span style={{ color: MUTED }}>{t('rd.no_reviews_yet')}</span>
              )}
              {restaurantPrep && (
                <span className="flex items-center gap-1.5 font-semibold">
                  <Clock size={16} style={{ color: MUTED }} /> {t('rd.prep_value', { min: restaurantPrep.min, max: restaurantPrep.max })}
                </span>
              )}
              {restaurant.is_verified && (
                <span className="flex items-center gap-1.5 font-semibold" style={{ color: TERRA }}>
                  <ShieldCheck size={16} /> {t('rd.verified')}
                </span>
              )}
            </div>
          </div>

            <div className="flex flex-wrap gap-2.5">
              {!isHomecook && (
                <button
                  onClick={user ? startConversation : () => navigate('/connexion')}
                  className="rounded-full px-5 py-3 text-sm font-bold flex items-center gap-2 border-[1.5px] transition-colors hover:bg-black/[0.04]"
                  style={{ borderColor: INK }}
                  aria-label={t('rd.contact_vendor')}
                >
                  <MessageCircle size={16} /> {t('rd.message')}
                </button>
              )}
              <button
                onClick={toggleLike}
                className="rounded-full px-5 py-3 text-sm font-bold flex items-center gap-2 border-[1.5px] transition-colors hover:bg-black/[0.04]"
                style={{ borderColor: userLiked ? TERRA : '#d9cfc2', color: userLiked ? TERRA : INK }}
                aria-label={user ? (userLiked ? t('rd.unlike') : t('rd.like')) : t('rd.login_to_like')}
                aria-pressed={userLiked}
              >
                <Heart size={16} style={userLiked ? { fill: TERRA } : undefined} />
                {userLiked ? t('rd.liked') : t('rd.like')}
                {likesCount > 0 && <span className="font-semibold" style={{ color: MUTED }}>{likesCount}</span>}
              </button>
              <button
                onClick={copyLink}
                className="rounded-full px-5 py-3 text-sm font-bold flex items-center gap-2 border-[1.5px] transition-colors hover:bg-black/[0.04]"
                style={{ borderColor: '#d9cfc2' }}
              >
                {copied ? <Check size={16} style={{ color: TERRA }} /> : <Share2 size={16} />}
                {copied ? t('rd.link_copied') : t('rd.share')}
              </button>
            </div>
        </div>

        {/* Practical facts, on one line inside the sheet */}
        <dl className={`mt-6 grid grid-cols-2 gap-y-4 pt-5 ${facts.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`} style={{ borderTop: `1px solid ${LINE}` }}>
          {facts.map((f, i) => (
            <div key={f.label} className={`border-[#e8dfd2] ${i % 2 ? 'border-l pl-5' : i ? 'lg:border-l lg:pl-5' : ''}`}>
              <dt className="text-[12px] font-extrabold uppercase tracking-[0.08em]" style={{ color: MUTED }}>{f.label}</dt>
              <dd className="mt-1 font-bold leading-snug">{f.value}</dd>
            </div>
          ))}
        </dl>
        </div>
        {isHomecook && (
          <p className="mt-4 flex items-start gap-2.5 text-sm leading-relaxed max-w-3xl" style={{ color: MUTED }}>
            <ChefHat size={16} className="flex-none mt-0.5" style={{ color: TERRA }} aria-hidden="true" />
            {t('rd.homecook_note')}
          </p>
        )}
      </header>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-5 md:px-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-10">
          <div className="min-w-0">
            {/* The table's story, in the vendor's own words (nothing when they wrote none). */}
            {restaurant.description && (
              <section aria-labelledby="story-title" className="mb-10 rounded-[18px] px-6 py-6 md:px-7" style={{ backgroundColor: '#fbefe6', borderLeft: `4px solid ${TERRA}` }}>
                <h2 id="story-title" className="text-[12px] font-extrabold uppercase tracking-[0.12em]" style={{ color: TERRA }}>{t('rd.story_title')}</h2>
                <p className={`mt-2 font-serif text-xl font-extrabold italic leading-snug ${storyOpen ? '' : 'line-clamp-3'}`} style={{ color: '#3f3a36' }}>
                  « {restaurant.description} »
                </p>
                {restaurant.description.length > 160 && (
                  <button type="button" onClick={() => setStoryOpen(o => !o)} aria-expanded={storyOpen} className="mt-3 text-sm font-extrabold hover:underline" style={{ color: TERRA }}>
                    {storyOpen ? t('rd.read_less') : t('rd.read_more')}
                  </button>
                )}
              </section>
            )}

            {/* Menu */}
            <section aria-labelledby="menu-title">
              <h2 id="menu-title" className="t-h2 mb-5">{t('rd.our_menu')}</h2>

              {!effectivelyOpen && (
                <div className="mb-6 rounded-2xl px-5 py-4" style={{ backgroundColor: '#fbeae6', color: '#7a1d12' }}>
                  <p className="font-bold">{t('rd.currently_closed')}</p>
                  <p className="text-sm mt-0.5">
                    {closedReason === 'manuel'
                      ? t('rd.closed_manual')
                      : t('rd.closed_hours', { hours: restaurant.hours || t('rd.not_specified') })}
                  </p>
                </div>
              )}

              {categories.length > 1 && (
                <div className="sticky top-[68px] z-10 -mx-5 px-5 md:mx-0 md:px-0 mb-2" style={{ backgroundColor: PAPER }}>
                  <div className="flex gap-6 overflow-x-auto scrollbar-hide" style={{ borderBottom: `1px solid ${LINE}` }} role="tablist">
                    {categories.map((cat, i) => {
                      const on = activeCategory === i
                      return (
                        <button
                          key={cat}
                          role="tab"
                          aria-selected={on}
                          onClick={() => setActiveCategory(i)}
                          className="py-3.5 text-[15px] font-bold whitespace-nowrap border-b-2 -mb-px transition-colors"
                          style={{ borderColor: on ? TERRA : 'transparent', color: on ? INK : MUTED }}
                        >
                          {cat}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-[24px] px-5 md:px-7 py-4 mt-4" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
                {currentItems.length > 0 ? (
                  currentItems.map(item => (
                    <MenuItem
                      key={item.id}
                      item={item}
                      quantity={quantityInCart(item.id)}
                      onAddToCart={handleAddToCart}
                      onSetQuantity={handleSetQuantity}
                      restaurantClosed={!effectivelyOpen}
                      onImageClick={(src, alt) => setLightbox({ src, alt })}
                    />
                  ))
                ) : (
                  <p className="text-center py-8" style={{ color: MUTED }}>{t('rd.no_dishes')}</p>
                )}
              </div>
            </section>

            {/* Reviews */}
            <section id="avis" aria-labelledby="reviews-title" className="mt-14 scroll-mt-28">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
                <h2 id="reviews-title" className="t-h2">{t('rd.customer_reviews')}</h2>
                {reviewsTotal > 0 && ratingText && (
                  <div className="flex items-center gap-3">
                    <span className="font-serif font-black text-4xl leading-none">{ratingText}</span>
                    <span className="flex flex-col">
                      <StarRating rating={rating ?? 0} />
                      <span className="text-[13px]" style={{ color: MUTED }}>{t('rd.reviews_count', { count: reviewsTotal })}</span>
                    </span>
                  </div>
                )}
              </div>

              {reviews.length > 0 ? (
                <div className="rounded-[24px] px-5 md:px-7 py-4" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
                  {reviews.map((r, i) => <ReviewRow key={r.id || i} review={r} />)}
                </div>
              ) : (
                <p className="rounded-[24px] px-6 py-8 text-center" style={{ backgroundColor: CARD, border: `1px solid ${LINE}`, color: MUTED }}>
                  {t('rd.no_reviews_be_first')}
                </p>
              )}
              <Pager page={reviewsPage} totalPages={reviewsTotalPages} onChange={changeReviewsPage} />

              {/* Review form */}
              <div className="mt-8">
                {!user ? (
                  <div className="rounded-[24px] px-6 py-6 flex flex-wrap items-center justify-between gap-4" style={{ backgroundColor: '#efe6d8' }}>
                    <div>
                      <p className="t-h4">{t('rd.share_experience')}</p>
                      <p className="text-sm mt-0.5" style={{ color: MUTED }}>{t('rd.login_to_review')}</p>
                    </div>
                    <Link to="/connexion" className="rounded-full px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: INK }}>{t('rd.sign_in')}</Link>
                  </div>
                ) : isOwner ? null : (userReview && !editingReview) ? (
                  <div className="rounded-[24px] px-6 py-5" style={{ backgroundColor: '#efe6d8' }}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold mb-1.5" style={{ color: TERRA }}>{t('rd.your_review')}</p>
                        <StarRating rating={userReview.rating} />
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => { setEditingReview(true); setReviewForm({ rating: userReview.rating, text: userReview.text || '' }) }}
                          className="p-2 rounded-full hover:bg-black/[0.06]" title={t('rd.edit')} aria-label={t('rd.edit_review')}>
                          <Pencil size={16} />
                        </button>
                        <button onClick={deleteReview} className="p-2 rounded-full hover:bg-black/[0.06]" style={{ color: '#b42318' }} title={t('rd.delete')} aria-label={t('rd.delete_review')}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    {userReview.text && <p className="text-[15px] mt-3 leading-relaxed" style={{ color: BODY }}>{userReview.text}</p>}
                    {submitMsg && <p className="text-sm mt-2" style={{ color: '#2f6b3a' }}>{submitMsg}</p>}
                  </div>
                ) : canReview ? (
                  <div className="rounded-[24px] px-6 py-6" style={{ backgroundColor: CARD, border: `1px solid ${LINE}` }}>
                    <h3 className="t-h3 mb-4">{editingReview ? t('rd.edit_review') : t('rd.leave_review')}</h3>
                    <p className="text-sm mb-2" style={{ color: MUTED }}>{t('rd.your_rating')}</p>
                    <StarSelector
                      value={reviewForm.rating}
                      hover={reviewHover}
                      onRate={n => setReviewForm(f => ({ ...f, rating: n }))}
                      onHover={setReviewHover}
                      onLeave={() => setReviewHover(0)}
                    />
                    <textarea
                      value={reviewForm.text}
                      onChange={e => setReviewForm(f => ({ ...f, text: e.target.value }))}
                      placeholder={t('rd.review_placeholder')}
                      rows={3}
                      className="mt-4 w-full rounded-2xl px-4 py-3 text-[15px] resize-none outline-none border-[1.5px] focus:border-[#1f1a17] bg-white"
                      style={{ borderColor: '#d9cfc2' }}
                    />
                    <div className="mt-3 flex items-center gap-4 flex-wrap">
                      <button onClick={submitReview} disabled={submitting || reviewForm.rating === 0}
                        className="rounded-full px-6 py-3 text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed" style={{ backgroundColor: TERRA }}>
                        {submitting ? t('rd.submitting') : editingReview ? t('rd.update') : t('rd.publish')}
                      </button>
                      {editingReview && (
                        <button onClick={() => { setEditingReview(false); setSubmitError(''); setReviewForm({ rating: userReview?.rating ?? 0, text: userReview?.text || '' }) }}
                          className="text-sm font-semibold" style={{ color: MUTED }}>
                          {t('rd.cancel')}
                        </button>
                      )}
                      {submitMsg && <p className="text-sm" style={{ color: '#2f6b3a' }}>{submitMsg}</p>}
                    </div>
                    {submitError && <p className="text-sm mt-3" style={{ color: '#b42318' }}>{submitError}</p>}
                  </div>
                ) : null}
              </div>
            </section>

            {/* Share */}
            <section className="mt-12 flex flex-wrap items-center gap-3">
              <span className="font-bold mr-1">{t('rd.share')}</span>
              <a href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noreferrer"
                className="rounded-full px-4 py-2.5 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.04]" style={{ borderColor: '#d9cfc2' }}>
                <MessageCircle size={15} /> WhatsApp
              </a>
              <button type="button" onClick={copyLink}
                className="rounded-full px-4 py-2.5 text-sm font-bold flex items-center gap-2 border-[1.5px] hover:bg-black/[0.04]" style={{ borderColor: '#d9cfc2' }}>
                {copied ? <Check size={15} style={{ color: '#2f6b3a' }} /> : <Link2 size={15} />}
                {copied ? t('rd.link_copied') : t('rd.copy_link')}
              </button>
            </section>
          </div>

          {/* Cart (desktop), always next to the menu */}
          <div className="hidden lg:block">
            <div className="sticky top-24">
              <CartPanel />
            </div>
          </div>
        </div>
      </div>

      <AdBanner />

      <CartBar />

      {lightbox && <Lightbox src={lightbox.src} alt={lightbox.alt} onClose={() => setLightbox(null)} />}
      {optionsFor && <DishOptionsModal key={optionsFor.id} item={optionsFor} disabled={!effectivelyOpen} onClose={() => setOptionsFor(null)} onAdd={handleAddWithOptions} />}
    </div>
  )
}
