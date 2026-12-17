import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import { Alert, Animated, Pressable, RefreshControl, ScrollView, Share, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { cartLineId, DEFAULT_DELIVERY_PRICING, dishPrice, fetchDeliveryPricing, fetchPortionsLeft, getEffectivelyOpen, logRestaurantView, minimumDeliveryFee, prepWindow, queryKeys, sortOptionGroups, type CartOption, type MenuItem } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { SITE_URL } from '@/lib/env'
import { supabase } from '@/lib/supabase'
import { CartBar } from '@/cart/CartBar'
import { useFavoriteIds } from '@/features/favorites/useFavorites'
import { useStartConversation } from '@/features/messaging/useMessaging'
import { useCart } from '@/cart/CartProvider'
import { formatRating, minutesRange, originLabel } from '@/features/home/format'
import { CategoryTabs } from '@/features/restaurants/CategoryTabs'
import { DishSheet } from '@/features/restaurants/DishSheet'
import { MenuItemRow } from '@/features/restaurants/MenuItemRow'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { useRestaurant } from '@/features/restaurants/useRestaurant'
import { makeStyles, layout, radii, shadowSoft, space, useTheme } from '@/theme'
import { Button } from '@/ui/Button'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Flag, flagCodeForCuisine, hasFlag } from '@/ui/Flag'
import { Icon } from '@/ui/Icon'
import { ArrowLeft, ChevronRight, Heart, Info, MessageCircle, Share2, Star } from '@/ui/icons'
import { Segmented } from '@/ui/Segmented'
import { SkeletonBlock, useSkeletonPulse } from '@/ui/Skeleton'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'
import { tapFeedback } from '@/lib/haptics'
import { showToast } from '@/ui/Toast'
import { DishStorySheet } from '@/features/restaurants/DishStorySheet'
import { useQuery } from '@tanstack/react-query'
import { goBack } from '@/lib/navigation'
import { usePullRefresh } from '@/lib/usePullRefresh'

const HERO_HEIGHT = 220
const LOGO = 76

/** Up to two initials, for the round badge under the photo (no logo field yet). */
function initials(name: string): string {
  return name.trim().split(/\s+/).filter(w => /^\p{L}/u.test(w)).slice(0, 2).map(w => w[0]!.toUpperCase()).join('') || name.trim().slice(0, 1).toUpperCase()
}

/** Tables already counted as viewed since the app started. */
const viewedThisSession = new Set<string>()

/**
 * A table's page (Uber Eats-style, validated 2026-12-16): photo, round badge
 * with the initials, centred name with rating and origin, the delivery/pickup
 * switch and contact, a two-figure box (delivery fee, preparation), then the
 * menu by category.
 * Scrolling past the photo brings a compact bar (back, name, category tabs);
 * tabs jump to their section and follow the scroll. "+" adds to the cart.
 */
export default function RestaurantScreen() {
  const styles = useStyles()
  const { colors, scheme } = useTheme()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t, i18n } = useTranslation()
  const insets = useSafeAreaInsets()
  const cart = useCart()
  const { session } = useSession()
  const { restaurant: r, sections, isMenuPending, isError, refetch } = useRestaurant(id)
  const pull = usePullRefresh(refetch)

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const [scrollY] = useState(() => new Animated.Value(0))
  // Section offsets in the scroll content, from onLayout.
  const [sectionYs, setSectionYs] = useState<number[]>([])
  const [active, setActive] = useState(0)
  const [compact, setCompact] = useState(false)
  const barHeight = insets.top + 52 + 46 // safe area + title row + tabs

  const threshold = HERO_HEIGHT - insets.top - 40
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: true,
    listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y
      const isCompact = y > threshold
      if (isCompact !== compact) setCompact(isCompact)
      let current = 0
      sectionYs.forEach((sy, i) => { if (sy - barHeight - 8 <= y) current = i })
      if (current !== active) setActive(current)
    },
  })

  const jumpTo = (index: number) => {
    const y = sectionYs[index]
    if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - barHeight + 1), animated: true })
    setActive(index)
  }

  const favorites = useFavoriteIds()
  const liked = favorites.isFavorite(id)
  const onToggleFavorite = () => {
    if (!favorites.signedIn) {
      Alert.alert(t('mobile.restaurant.like'), t('mobile.restaurant.like_sign_in'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mobile.profile.sign_in_cta'), onPress: () => router.push('/connexion') },
      ])
      return
    }
    favorites.toggle(id)
  }

  // "Contact": open (or create) the conversation with this table, like the web page.
  const startConversation = useStartConversation()
  const onContact = () => {
    if (!r) return
    if (!favorites.signedIn) {
      Alert.alert(t('mobile.messages.contact'), t('mobile.messages.contact_sign_in'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mobile.profile.sign_in_cta'), onPress: () => router.push('/connexion') },
      ])
      return
    }
    startConversation.mutate(
      { id: r.id, owner_id: r.owner_id },
      {
        onSuccess: conversationId => router.push({ pathname: '/conversation/[id]', params: { id: conversationId } }),
        onError: () => Alert.alert(t('mobile.messages.contact'), t('mobile.messages.contact_error')),
      },
    )
  }

  // Page view for the vendor's stats, once per app session per table, never for the owner.
  const ownerId = r?.owner_id
  const viewerId = session?.user.id
  useEffect(() => {
    if (!ownerId || ownerId === viewerId || viewedThisSession.has(id)) return
    viewedThisSession.add(id)
    logRestaurantView(supabase, id).catch(() => { /* stats are best effort */ })
  }, [id, ownerId, viewerId])

  const closed = r ? getEffectivelyOpen(r) === false : false
  const restaurantId = id
  // Tapping a dish opens its page; "+" on a dish with options (size, side…)
  // opens it too, others go straight to the cart.
  const [dishFor, setDishFor] = useState<MenuItem | null>(null)
  const [storyOpen, setStoryOpen] = useState(false)
  const [storyFor, setStoryFor] = useState<MenuItem | null>(null)
  const today = new Date().getDay()
  const limitedIds = sections.flatMap(s => s.items).filter(i => i.daily_portions != null).map(i => i.id).sort()
  const pricing = useQuery({ queryKey: queryKeys.deliveryPricing(), queryFn: () => fetchDeliveryPricing(supabase), staleTime: 30 * 60 * 1000 })
  const p = pricing.data ?? DEFAULT_DELIVERY_PRICING
  // The customer's delivery cap when set, else the lowest fee.
  const deliveryFigure = Number.isFinite(p.customerDeliveryFee)
    ? { value: `${p.customerDeliveryFee} MAD`, label: t('mobile.restaurant.delivery_max') }
    : { value: `${minimumDeliveryFee(p)} MAD`, label: t('mobile.restaurant.delivery_from') }
  const portions = useQuery({
    queryKey: ['portions-left', limitedIds],
    queryFn: () => fetchPortionsLeft(supabase, limitedIds),
    enabled: limitedIds.length > 0,
    refetchInterval: 60_000,
  })
  const onAdd = useCallback(
    (item: MenuItem) => {
      if (!r) return
      if (sortOptionGroups(item.menu_option_groups).length > 0) { setDishFor(item); return }
      const line = cartLineId({ menuItemId: item.id })
      const before = cart.model.cart.items.find(i => cartLineId(i) === line)?.quantity ?? 0
      cart.add({ id: restaurantId, name: r.name.trim() }, { menuItemId: item.id, name: item.name, price: dishPrice(item) })
      tapFeedback()
      showToast({ text: t('mobile.toast.added', { name: item.name }), action: { label: t('mobile.toast.undo'), onPress: () => cart.setQuantity(line, before) } })
    },
    [cart, r, restaurantId, t],
  )
  const onAddWithOptions = useCallback(
    (item: MenuItem, options: CartOption[], quantity: number) => {
      if (!r) return
      const price = dishPrice(item) + options.reduce((s, o) => s + o.price, 0)
      const line = cartLineId({ menuItemId: item.id, options })
      const before = cart.model.cart.items.find(i => cartLineId(i) === line)?.quantity ?? 0
      cart.add({ id: restaurantId, name: r.name.trim() }, { menuItemId: item.id, name: item.name, price, ...(options.length ? { options } : {}) }, quantity)
      tapFeedback()
      showToast({ text: t('mobile.toast.added', { name: item.name }), action: { label: t('mobile.toast.undo'), onPress: () => cart.setQuantity(line, before) } })
    },
    [cart, r, restaurantId, t],
  )

  const barOpacity = scrollY.interpolate({ inputRange: [threshold - 30, threshold], outputRange: [0, 1], extrapolate: 'clamp' })
  const heroTranslate = scrollY.interpolate({ inputRange: [-200, 0, HERO_HEIGHT], outputRange: [-100, 0, HERO_HEIGHT * 0.4], extrapolate: 'clamp' })
  const heroScale = scrollY.interpolate({ inputRange: [-200, 0], outputRange: [1.6, 1], extrapolateRight: 'clamp' })

  if (isError) {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: insets.top }]}>
        <Text variant="title" align="center">{t('mobile.restaurant.error_title')}</Text>
        <Button block={false} label={t('mobile.home.retry')} onPress={() => void refetch()} />
        <Button variant="quiet" block={false} label={t('mobile.restaurant.back')} onPress={() => goBack()} />
      </View>
    )
  }

  const prep = prepWindow(r?.prep_time_min, r?.prep_time_max)
  const hasRating = !!r && r.reviews > 0 && r.rating != null
  // DiaTable signature: the cuisine's round flag and the chef's own words.
  const flagCode = r ? flagCodeForCuisine(r.cuisine) : null
  const story = r?.description?.trim() || ''
  // Owner's choice (2026-12-16): no diet filter row, categories only.
  const visible = sections
  const titles = visible.map(s => s.title)
  const shareUrl = SITE_URL && r ? `${SITE_URL}/restaurants/${r.id}` : null
  const onShare = () => {
    if (!shareUrl || !r) return
    void Share.share({ message: t('mobile.restaurant.share_message', { name: r.name.trim(), url: shareUrl }), url: shareUrl, title: r.name.trim() })
  }

  return (
    <View style={styles.screen}>
      {/* Photo under the status bar: light status text until the compact bar shows. */}
      <ScreenStatusBar style={compact && scheme === 'light' ? 'dark' : 'light'} />
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.onPhoto} progressViewOffset={insets.top} />}
      >
        {/* Photo, slight parallax and stretch on pull */}
        <Animated.View style={[styles.hero, { transform: [{ translateY: heroTranslate }, { scale: heroScale }] }]}>
          {r ? (
            <RestaurantPhoto uri={r.image_url} name={r.name} style={styles.heroPhoto} initialSize={72} />
          ) : (
            <View style={[styles.heroPhoto, { backgroundColor: colors.surface }]} />
          )}
          <LinearGradient colors={['rgba(0,0,0,0.45)', 'transparent']} style={[styles.topShade, { height: insets.top + 70 }]} />
        </Animated.View>

        {/* White sheet over the photo */}
        <View style={styles.sheet}>
          {r ? (
            <>
              <View style={styles.identity}>
                {hasFlag(flagCode) ? (
                  <View style={styles.flagRing} accessible={false}>
                    <Flag code={flagCode} size={LOGO - 10} />
                  </View>
                ) : (
                  <View style={styles.logo} accessible={false}>
                    <Text variant="title" color="onAction" allowFontScaling={false}>{initials(r.name)}</Text>
                  </View>
                )}
                {r.type === 'homecook' && <View style={styles.badge}><Text variant="label">{t('mobile.home.badge_homecook')}</Text></View>}
                <Text variant="title" align="center" style={styles.name} numberOfLines={2} accessibilityRole="header">{r.name.trim()}</Text>
                {originLabel(r) ? <Text variant="meta" color="inkSecondary" align="center" numberOfLines={1}>{originLabel(r)}</Text> : null}
                {/* Rating opens the reviews (read, write, edit). */}
                <Pressable
                  onPress={() => router.push({ pathname: '/avis/[id]', params: { id } })}
                  accessibilityRole="button"
                  accessibilityLabel={hasRating ? `${t('mobile.home.rating_a11y', { rating: formatRating(r.rating as number, i18n.language), count: r.reviews })}, ${t('mobile.reviews.title')}` : t('mobile.reviews.title')}
                  hitSlop={6}
                  style={({ pressed }) => [styles.metaRow, pressed && styles.pressed]}
                >
                  {hasRating ? (
                    <>
                      <Text variant="meta" color="ink" tabular>{formatRating(r.rating as number, i18n.language)}</Text>
                      <Icon icon={Star} size={12} color="ink" fill="ink" />
                      <Text variant="meta" color="inkMuted" tabular style={styles.underline}>({r.reviews})</Text>
                    </>
                  ) : (
                    <Text variant="meta" color="accent">{t('mobile.home.new')}</Text>
                  )}
                  <Icon icon={ChevronRight} size={12} color="inkMuted" />
                </Pressable>
              </View>
              <View style={styles.modeRow}>
                <View style={styles.flex}>
                  <Segmented
                    options={[{ value: 'delivery', label: t('mobile.restaurant.delivery') }, { value: 'pickup', label: t('mobile.restaurant.pickup') }]}
                    value={cart.model.deliveryMode}
                    onChange={cart.setDeliveryMode}
                  />
                </View>
                {r.owner_id ? (
                  <Pressable
                    onPress={onContact}
                    disabled={startConversation.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.messages.contact')}
                    accessibilityState={{ busy: startConversation.isPending }}
                    hitSlop={8}
                    style={({ pressed }) => [styles.contact, pressed && styles.contactPressed]}
                  >
                    <Icon icon={MessageCircle} size="sm" color="ink" />
                    <Text variant="label">{t('mobile.messages.contact')}</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.figures}>
                <View style={styles.figure}>
                  <Text variant="nameSmall" tabular>{deliveryFigure.value}</Text>
                  <Text variant="caption" color="inkMuted">{deliveryFigure.label}</Text>
                </View>
                <View style={[styles.figure, styles.figureRight]}>
                  <Text variant="nameSmall" tabular>{prep ? t('mobile.restaurant.minutes', minutesRange(prep)) : '—'}</Text>
                  <Text variant="caption" color="inkMuted">{t('mobile.restaurant.prep_label')}</Text>
                </View>
              </View>
              {story ? (
                <Pressable
                  onPress={() => setStoryOpen(o => !o)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: storyOpen }}
                  style={({ pressed }) => [styles.story, pressed && styles.pressed]}
                >
                  <Text variant="label" color="accent" style={styles.storyTitle}>{t('mobile.restaurant.story_title')}</Text>
                  <Text variant="body" color="ink" numberOfLines={storyOpen ? undefined : 3}>{`« ${story} »`}</Text>
                  {story.length > 120 && <Text variant="meta" color="ink" style={styles.underline}>{storyOpen ? t('mobile.restaurant.read_less') : t('mobile.restaurant.read_more')}</Text>}
                </Pressable>
              ) : null}
              {closed && (
                <View style={styles.closed}>
                  <Icon icon={Info} size="sm" color="inkSecondary" />
                  <Text variant="meta" color="inkSecondary" style={styles.flex}>{t('mobile.restaurant.closed_banner')}</Text>
                </View>
              )}
            </>
          ) : (
            <HeaderSkeleton />
          )}
        </View>

        {/* Menu */}
        {titles.length > 1 && <CategoryTabs titles={titles} active={active} onSelect={jumpTo} />}
        {isMenuPending ? (
          <MenuSkeleton />
        ) : sections.length === 0 ? (
          <Text variant="body" color="inkMuted" style={styles.noMenu}>{t('mobile.restaurant.no_menu')}</Text>
        ) : (
          visible.map((s, i) => (
            <View
              key={s.title}
              style={styles.section}
              onLayout={(e: LayoutChangeEvent) => { const y = e.nativeEvent.layout.y; setSectionYs(prev => (prev[i] === y ? prev : Object.assign([...prev], { [i]: y }))) }}
            >
              <Reveal index={i}>
              <Text variant="title" accessibilityRole="header" style={styles.sectionTitle}>{s.title}</Text>
              {s.items.map(item => (
                <MenuItemRow key={item.id} item={item} quantity={cart.quantityOf(item.id)} disabled={closed} onAdd={onAdd} portionsLeft={portions.data?.[item.id] ?? null} today={today} onStory={setStoryFor} onOpen={setDishFor} />
              ))}
              </Reveal>
            </View>
          ))
        )}
      </Animated.ScrollView>

      <DishStorySheet item={storyFor} onClose={() => setStoryFor(null)} />
      <DishSheet
        item={dishFor}
        closed={closed}
        portionsLeft={dishFor ? portions.data?.[dishFor.id] ?? null : null}
        today={today}
        onClose={() => setDishFor(null)}
        onAdd={onAddWithOptions}
        onStory={item => { setDishFor(null); setStoryFor(item) }}
      />

      {/* Back button over the photo */}
      <Pressable
        onPress={() => goBack()}
        accessibilityRole="button"
        accessibilityLabel={t('mobile.restaurant.back')}
        hitSlop={8}
        style={[styles.roundBack, { top: insets.top + 8 }]}
      >
        <Icon icon={ArrowLeft} size="md" color="ink" />
      </Pressable>
      <Pressable
        onPress={onToggleFavorite}
        accessibilityRole="button"
        accessibilityLabel={liked ? t('mobile.restaurant.unlike') : t('mobile.restaurant.like')}
        accessibilityState={{ selected: liked }}
        hitSlop={8}
        style={[styles.roundBack, styles.roundRight, { top: insets.top + 8 }]}
      >
        <Icon icon={Heart} size="md" color={liked ? 'accent' : 'ink'} fill={liked ? 'accent' : undefined} />
      </Pressable>
      {shareUrl && (
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          accessibilityLabel={t('mobile.restaurant.share')}
          hitSlop={8}
          style={[styles.roundBack, styles.roundRight2, { top: insets.top + 8 }]}
        >
          <Icon icon={Share2} size="md" color="ink" />
        </Pressable>
      )}

      {/* Compact bar once the photo is scrolled away */}
      <Animated.View pointerEvents={compact ? 'auto' : 'none'} style={[styles.compact, { paddingTop: insets.top, opacity: barOpacity }]}>
        <View style={styles.compactRow}>
          <Pressable onPress={() => goBack()} accessibilityRole="button" accessibilityLabel={t('mobile.restaurant.back')} hitSlop={10} style={styles.compactBack}>
            <Icon icon={ArrowLeft} size="md" color="ink" />
          </Pressable>
          <Text variant="name" numberOfLines={1} style={styles.flex}>{r?.name.trim()}</Text>
          <Pressable onPress={onToggleFavorite} accessibilityRole="button" accessibilityLabel={liked ? t('mobile.restaurant.unlike') : t('mobile.restaurant.like')} hitSlop={10} style={styles.compactBack}>
            <Icon icon={Heart} size="md" color={liked ? 'accent' : 'ink'} fill={liked ? 'accent' : undefined} />
          </Pressable>
        </View>
        {titles.length > 1 && <CategoryTabs titles={titles} active={active} onSelect={jumpTo} />}
      </Animated.View>

      <CartBar bottom={insets.bottom + space[3]} />
    </View>
  )
}

function HeaderSkeleton() {
  const opacity = useSkeletonPulse()
  return (
    <View style={{ gap: space[3] }}>
      <SkeletonBlock width="60%" height={28} opacity={opacity} />
      <SkeletonBlock width="45%" height={14} opacity={opacity} />
      <SkeletonBlock height={40} radius={radii.pill} opacity={opacity} />
    </View>
  )
}

function MenuSkeleton() {
  const opacity = useSkeletonPulse()
  return (
    <View style={{ paddingHorizontal: layout.gutter, paddingTop: space[5], gap: space[5] }}>
      {[0, 1, 2].map(i => (
        <View key={i} style={{ flexDirection: 'row', gap: space[3] }}>
          <View style={{ flex: 1, gap: space[2] }}>
            <SkeletonBlock width="60%" height={16} opacity={opacity} />
            <SkeletonBlock width="90%" height={12} opacity={opacity} />
            <SkeletonBlock width="30%" height={14} opacity={opacity} />
          </View>
          <SkeletonBlock width={92} height={92} radius={radii.md} opacity={opacity} />
        </View>
      ))}
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', gap: space[3], paddingHorizontal: space[8] },
  // Room at the bottom so the floating cart never hides the last dish.
  content: { paddingBottom: 120 },
  hero: { height: HERO_HEIGHT },
  identity: { alignItems: 'center', marginTop: -(LOGO / 2) - space[5], gap: 4 },
  logo: { width: LOGO, height: LOGO, borderRadius: LOGO / 2, backgroundColor: colors.action, borderWidth: 4, borderColor: colors.background, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  flagRing: { width: LOGO, height: LOGO, borderRadius: LOGO / 2, borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  story: { marginTop: space[3], padding: space[4], gap: space[1], borderRadius: radii.md, backgroundColor: colors.accentSoft, borderLeftWidth: 3, borderLeftColor: colors.accent },
  storyTitle: { textTransform: 'uppercase', letterSpacing: 0.8 },
  badge: { backgroundColor: colors.surface, borderRadius: radii.xs - 2, paddingHorizontal: 7, paddingVertical: 2 },
  name: { fontSize: 26, lineHeight: 31 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
  modeRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[4] },
  figures: { flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: radii.sm, marginTop: space[3] },
  figure: { flex: 1, paddingVertical: space[3], paddingHorizontal: 14, gap: 2 },
  figureRight: { borderLeftWidth: 1, borderColor: colors.line },
  heroPhoto: { width: '100%', height: '100%', borderRadius: 0 },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Flat white block under the photo; the round badge overlaps the photo edge.
  sheet: {
    backgroundColor: colors.background,
    paddingHorizontal: layout.gutter,
    paddingTop: space[5],
    paddingBottom: space[2],
    gap: space[1],
  },
  underline: { textDecorationLine: 'underline' },
  closed: { flexDirection: 'row', alignItems: 'center', gap: space[2], backgroundColor: colors.surface, borderRadius: radii.md, padding: space[3], marginTop: space[3] },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: space[3], borderRadius: radii.pill, backgroundColor: colors.surface },
  contactPressed: { backgroundColor: colors.surfacePressed },
  section: { paddingHorizontal: layout.gutter },
  sectionTitle: { marginTop: space[5], marginBottom: space[1] },
  noMenu: { paddingHorizontal: layout.gutter, paddingTop: space[6] },
  flex: { flex: 1 },
  roundBack: {
    position: 'absolute',
    left: layout.gutter,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.elevated,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadowSoft,
  },
  compact: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.background },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 52, paddingHorizontal: layout.gutter - 4 },
  compactBack: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  roundRight: { left: undefined, right: layout.gutter },
  roundRight2: { left: undefined, right: layout.gutter + 48 },
}))
