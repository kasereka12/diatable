import { useCallback, useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import Constants from 'expo-constants'
import { router, useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { fetchOrder, type MyOrder } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { useAddresses } from '@/features/addresses/useAddresses'
import { useFavoriteIds } from '@/features/favorites/useFavorites'
import { cleanCuisineLabel } from '@/features/home/format'
import { useNotifications } from '@/features/notifications/useNotifications'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { useReorder } from '@/features/orders/useReorder'
import { useOrigin } from '@/features/origin/useOrigin'
import { useAvatar } from '@/features/profile/useAvatar'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { SITE_URL } from '@/lib/env'
import { supabase } from '@/lib/supabase'
import { fonts, layout, makeStyles, radii, space, useTheme } from '@/theme'
import { BrandLogo } from '@/ui/BrandLogo'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bell, Bike, Camera, CircleUserRound, Heart, LogIn, MapPin, Plus, UserRoundPen, UtensilsCrossed, type LucideIcon } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

/** Brand orange, same in light and dark mode. */
const BRAND = '#c8481a'
/** The warm dark of the header (same in both modes). */
const HEADER = '#1d1410'

/** "Dina Mutaka" → "DM"; nothing usable → null. */
function initials(name: string | null | undefined): string | null {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return null
  return parts.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('')
}

interface Stamp { key: string; flag: string | null; label: string }
interface UsualTable { id: string; name: string; image: string | null; dish: string | null; times: number; lastOrderId: string }

/** What the profile shows from the past orders (cancelled ones left out). */
function summarize(orders: MyOrder[]) {
  const kept = orders.filter(o => o.status !== 'cancelled')
  const stamps = new Map<string, Stamp>()
  const tables = new Map<string, UsualTable & { dishes: Map<string, number>; last: string }>()
  for (const o of kept) {
    const r = o.restaurants
    if (r?.cuisine && !stamps.has(r.cuisine)) {
      stamps.set(r.cuisine, { key: r.cuisine, flag: r.flag?.trim() || null, label: cleanCuisineLabel(r.cuisine_label) || r.cuisine })
    }
    const id = r?.id ?? o.restaurant_id
    if (!id || !r) continue
    const e = tables.get(id) ?? { id, name: r.name.trim(), image: r.image_url, dish: null, times: 0, lastOrderId: o.id, dishes: new Map<string, number>(), last: o.created_at }
    e.times += 1
    if (o.created_at > e.last) { e.last = o.created_at; e.lastOrderId = o.id }
    for (const i of o.order_items ?? []) e.dishes.set(i.name, (e.dishes.get(i.name) ?? 0) + i.quantity)
    tables.set(id, e)
  }
  const usual: UsualTable[] = [...tables.values()]
    .sort((a, b) => b.times - a.times || b.last.localeCompare(a.last))
    .slice(0, 6)
    .map(e => ({
      id: e.id, name: e.name, image: e.image, times: e.times, lastOrderId: e.lastOrderId,
      dish: [...e.dishes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    }))
  return { orders: kept.length, tables: tables.size, stamps: [...stamps.values()], usual }
}

/**
 * Profile. Signed in: a warm dark header (initials, name, member since,
 * edit), the "taste passport" (one stamp per cuisine ordered), three
 * figures; then the usual tables with "order again", four shortcuts
 * (addresses, favourites, notifications, taste of home), the app links and
 * an invitation to cook or deliver. Signed out: the orange welcome band.
 */
export default function ProfileScreen() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { scheme } = useTheme()
  const { t, i18n } = useTranslation()
  const { session, profile } = useSession()
  const { origin } = useOrigin()
  const orders = useMyOrders()
  const favorites = useFavoriteIds()
  const addresses = useAddresses()
  const notifications = useNotifications()
  const reorder = useReorder()
  const avatar = useAvatar()
  const [reordering, setReordering] = useState<string | null>(null)

  // Light status bar text over the dark header (signed in) or the orange band (signed out).
  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light')
    return () => setStatusBarStyle(scheme === 'dark' ? 'light' : 'dark')
  }, [scheme]))

  const data = useMemo(() => summarize(orders.data ?? []), [orders.data])

  if (!session) return <SignedOut />

  const name = profile?.full_name?.trim() || null
  const letters = initials(name)
  const since = session.user.created_at
    ? new Date(session.user.created_at).toLocaleDateString(i18n.language === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' })
    : null
  const savedAddresses = addresses.addresses.data?.length ?? 0

  const again = async (table: UsualTable) => {
    setReordering(table.id)
    try {
      const detail = await fetchOrder(supabase, table.lastOrderId)
      if (detail) reorder.mutate(detail)
    } catch {
      Alert.alert(t('mobile.orders.reorder'), t('mobile.orders.reorder_error'))
    } finally {
      setReordering(null)
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={[styles.header, { paddingTop: insets.top + space[5] }]}>
        <View style={styles.overscroll} />
        <View style={styles.identity}>
          {/* Profile photo (tap to change); the initials until there is one. */}
          <Pressable onPress={avatar.change} disabled={avatar.busy} accessibilityRole="button" accessibilityLabel={t('mobile.avatar.change_a11y')} style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {avatar.url
                ? <Image source={{ uri: avatar.url }} style={styles.avatarImage} contentFit="cover" transition={200} />
                : letters ? <Text style={styles.avatarText}>{letters}</Text> : <CircleUserRound size={32} color="#ffffff" />}
              {avatar.busy && <View style={styles.avatarBusy}><ActivityIndicator color="#ffffff" /></View>}
            </View>
            <View style={styles.avatarBadge}><Icon icon={Camera} size={14} color="ink" /></View>
          </Pressable>
          <View style={styles.flex}>
            <Text variant="display" style={styles.white} numberOfLines={1} accessibilityRole="header">{name ?? t('mobile.profile.title')}</Text>
            {since ? <Text variant="meta" style={styles.soft}>{t('mobile.profile.member_since', { date: since })}</Text> : null}
          </View>
          <Pressable onPress={() => router.push('/compte')} accessibilityRole="button" accessibilityLabel={t('mobile.profile.edit_a11y')} hitSlop={6} style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}>
            <Icon icon={UserRoundPen} size="sm" color="onPhoto" />
          </Pressable>
        </View>

        {/* Taste passport: one stamp per cuisine ordered. */}
        <Reveal style={styles.passport}>
          <View style={styles.passportHead}>
            <Text variant="bodyStrong" style={styles.white}>{t('mobile.profile.passport')}</Text>
            <Text variant="caption" style={styles.peach}>{t('mobile.profile.passport_count', { count: data.stamps.length })}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stamps}>
            {data.stamps.map((s, i) => (
              <Reveal key={s.key} index={i} style={styles.stampWrap}>
                <View style={styles.stamp}>
                  {s.flag ? <Text style={styles.stampFlag}>{s.flag}</Text> : <Text variant="label" style={styles.peach}>{s.label.slice(0, 2).toUpperCase()}</Text>}
                </View>
                <Text variant="caption" style={styles.soft} numberOfLines={1}>{s.label}</Text>
              </Reveal>
            ))}
            <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" accessibilityLabel={t('mobile.profile.passport_more')} style={styles.stampWrap}>
              <View style={[styles.stamp, styles.stampEmpty]}><Icon icon={Plus} size="sm" color="onPhoto" /></View>
              <Text variant="caption" style={styles.muted} numberOfLines={1}>{t('mobile.profile.passport_more')}</Text>
            </Pressable>
          </ScrollView>
        </Reveal>

        <View style={styles.figures}>
          <Figure value={data.orders} label={t('mobile.profile.stat_orders', { count: data.orders })} />
          <Figure value={data.tables} label={t('mobile.profile.stat_tables', { count: data.tables })} />
          <Figure value={favorites.count} label={t('mobile.profile.stat_favorites', { count: favorites.count })} />
        </View>
      </View>

      {data.usual.length > 0 && (
        <View style={styles.block}>
          <View style={styles.blockHead}>
            <Text variant="title">{t('mobile.profile.usual_tables')}</Text>
            <Pressable onPress={() => router.push('/commandes')} accessibilityRole="link" hitSlop={8}>
              <Text variant="label" color="accent">{t('mobile.profile.orders')}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {data.usual.map((table, i) => (
              <Reveal key={table.id} index={i} style={styles.usual}>
                <Pressable onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: table.id } })} accessibilityRole="button" accessibilityLabel={table.name}>
                  <RestaurantPhoto uri={table.image} name={table.name} style={styles.usualPhoto} initialSize={28} />
                </Pressable>
                <Pressable
                  onPress={() => void again(table)}
                  disabled={reordering === table.id || reorder.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={t('mobile.orders.reorder_a11y', { name: table.name })}
                  style={({ pressed }) => [styles.againChip, pressed && styles.againPressed]}
                >
                  <Text variant="label" style={styles.againText}>{t('mobile.orders.reorder_short')}</Text>
                </Pressable>
                <Text variant="bodyStrong" numberOfLines={1}>{table.name}</Text>
                {table.dish ? (
                  <Text variant="caption" color="inkMuted" numberOfLines={1}>{t('mobile.profile.dish_times', { dish: table.dish, count: table.times })}</Text>
                ) : null}
              </Reveal>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.tiles}>
          <Tile icon={MapPin} title={t('mobile.addresses.title')} sub={savedAddresses ? t('mobile.profile.addresses_count', { count: savedAddresses }) : t('mobile.profile.addresses_none')} onPress={() => router.push('/adresses')} index={0} />
          <Tile icon={Heart} title={t('mobile.account.favorites')} sub={t('mobile.profile.favorites_count', { count: favorites.count })} onPress={() => router.push('/favoris')} index={1} />
          <Tile icon={Bell} title={t('mobile.notifications.title')} sub={notifications.unread ? t('mobile.profile.unread_count', { count: notifications.unread }) : t('mobile.profile.all_read')} highlight={notifications.unread > 0} onPress={() => router.push('/notifications')} index={2} />
          <Tile icon={UtensilsCrossed} title={t('mobile.origin.profile_row')} sub={origin ? t(`mobile.origin.country_${origin.code}`) : t('mobile.origin.none')} onPress={() => router.push('/origine')} index={3} />
        </View>

        <ListSection>
          <ListRow title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider />
          <ListRow title={t('mobile.profile.help')} onPress={() => router.push('/faq')} />
          <ListDivider />
          <ListRow title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>

        <View style={styles.join}>
          <Text variant="name">{t('mobile.profile.join_title')}</Text>
          <Text variant="meta" color="inkSecondary">{t('mobile.profile.join_body')}</Text>
          <View style={styles.joinActions}>
            {SITE_URL ? (
              <Pressable onPress={() => void Linking.openURL(`${SITE_URL}/devenir-vendeur`)} accessibilityRole="link" style={({ pressed }) => [styles.joinPrimary, pressed && styles.joinPressed]}>
                <Icon icon={UtensilsCrossed} size="sm" color="onPhoto" />
                <Text variant="label" style={styles.white}>{t('mobile.profile.join_cook')}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.push('/devenir-livreur')} accessibilityRole="button" style={({ pressed }) => [styles.joinSecondary, pressed && styles.joinPressed]}>
              <Icon icon={Bike} size="sm" color="ink" />
              <Text variant="label">{t('mobile.profile.join_driver')}</Text>
            </Pressable>
          </View>
        </View>

        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
        <Text variant="caption" color="inkMuted" align="center">{t('mobile.profile.version', { version: Constants.expoConfig?.version ?? '—' })}</Text>
      </View>
    </ScrollView>
  )
}

function Figure({ value, label }: { value: number; label: string }) {
  const styles = useStyles()
  return (
    <View style={styles.figure}>
      <Text variant="title" style={styles.white} tabular>{value}</Text>
      <Text variant="caption" style={styles.soft}>{label}</Text>
    </View>
  )
}

function Tile({ icon, title, sub, onPress, highlight, index }: { icon: LucideIcon; title: string; sub: string; onPress: () => void; highlight?: boolean; index: number }) {
  const styles = useStyles()
  return (
    <Reveal index={index} style={styles.tile}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${sub}`} style={({ pressed }) => [styles.tileInner, pressed && styles.tilePressed]}>
        <Icon icon={icon} size="md" color="accent" />
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
          <Text variant="caption" color={highlight ? 'accent' : 'inkMuted'} numberOfLines={1}>{sub}</Text>
        </View>
      </Pressable>
    </Reveal>
  )
}

/** Signed out: the orange welcome band and the app links. */
function SignedOut() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={[styles.band, { paddingTop: insets.top + space[6] }]}>
        <View style={[styles.overscroll, styles.overscrollBrand]} />
        <BrandLogo height={72} white />
        <Text variant="display" style={[styles.white, styles.welcome]} accessibilityRole="header">{t('mobile.profile.welcome_title')}</Text>
        <Text variant="body" style={styles.whiteSoft}>{t('mobile.profile.signed_out_body')}</Text>
        <Pressable onPress={() => router.push('/connexion')} accessibilityRole="button" style={({ pressed }) => [styles.signIn, pressed && styles.signInPressed]}>
          <Icon icon={LogIn} size="md" color="ink" />
          <Text variant="button" style={styles.signInText}>{t('mobile.profile.sign_in_cta')}</Text>
        </Pressable>
      </View>
      <View style={styles.body}>
        <ListSection>
          <ListRow title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider />
          <ListRow title={t('mobile.profile.help')} onPress={() => router.push('/faq')} />
          <ListDivider />
          <ListRow title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>
        <Text variant="caption" color="inkMuted" align="center">{t('mobile.profile.version', { version: Constants.expoConfig?.version ?? '—' })}</Text>
      </View>
    </ScrollView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: space[10] },
  flex: { flex: 1, gap: 2 },
  white: { color: '#ffffff' },
  whiteSoft: { color: 'rgba(255,255,255,0.85)' },
  soft: { color: '#d8c9bf' },
  muted: { color: '#9d8f86' },
  peach: { color: '#f0a37e' },

  header: { backgroundColor: HEADER, paddingHorizontal: layout.gutter, paddingBottom: space[5], gap: space[4], borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet },
  overscroll: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000, backgroundColor: HEADER },
  overscrollBrand: { backgroundColor: BRAND },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: BRAND, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, color: '#ffffff' },
  avatarWrap: { width: 64, height: 64 },
  avatarImage: { width: '100%', height: '100%' },
  avatarBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  avatarBadge: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff', borderWidth: 2, borderColor: HEADER, alignItems: 'center', justifyContent: 'center' },
  edit: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  editPressed: { backgroundColor: 'rgba(255,255,255,0.22)' },

  passport: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: radii.lg + 4, paddingVertical: space[3], gap: space[3] },
  passportHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: space[4] },
  stamps: { gap: space[3], paddingHorizontal: space[4] },
  stampWrap: { width: 58, alignItems: 'center', gap: 4 },
  stamp: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: '#f0a37e', alignItems: 'center', justifyContent: 'center' },
  stampEmpty: { borderColor: 'rgba(255,255,255,0.3)' },
  stampFlag: { fontSize: 24, lineHeight: 30 },

  figures: { flexDirection: 'row', gap: space[2] },
  figure: { flex: 1 },

  block: { paddingTop: space[6], gap: space[3] },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: layout.gutter },
  carousel: { gap: space[3], paddingHorizontal: layout.gutter },
  usual: { width: 156, gap: 2 },
  usualPhoto: { width: 156, height: 112, borderRadius: radii.lg, marginBottom: space[2] },
  againChip: { position: 'absolute', left: space[2], top: 112 - 40, height: 32, paddingHorizontal: space[3], borderRadius: 16, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  againPressed: { opacity: 0.85 },
  againText: { color: '#121212' },

  body: { paddingHorizontal: layout.gutter, paddingTop: space[6], gap: space[5] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  tile: { width: '48.6%' },
  tileInner: { minHeight: 96, borderRadius: radii.lg + 2, backgroundColor: colors.surface, padding: space[3], justifyContent: 'space-between' },
  tilePressed: { backgroundColor: colors.surfacePressed },

  join: { borderRadius: radii.lg + 4, backgroundColor: colors.accentSoft, padding: space[4], gap: space[1] },
  joinActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  joinPrimary: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 44, paddingHorizontal: space[4], borderRadius: radii.pill, backgroundColor: '#121212' },
  joinSecondary: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 44, paddingHorizontal: space[4], borderRadius: radii.pill, backgroundColor: colors.background },
  joinPressed: { opacity: 0.85 },

  band: { backgroundColor: BRAND, paddingHorizontal: layout.gutter, paddingBottom: space[6], gap: space[2], borderBottomLeftRadius: radii.sheet, borderBottomRightRadius: radii.sheet },
  welcome: { marginTop: space[3] },
  signIn: { marginTop: space[3], height: 50, borderRadius: radii.md, backgroundColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2] },
  signInPressed: { opacity: 0.9 },
  signInText: { color: '#121212' },
}))
