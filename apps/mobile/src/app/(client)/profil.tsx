import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import Constants from 'expo-constants'
import { router } from 'expo-router'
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
import { fonts, layout, makeStyles, radii, space } from '@/theme'
import { BrandLogo } from '@/ui/BrandLogo'
import { Button } from '@/ui/Button'
import { ScreenStatusBar } from '@/ui/ScreenStatusBar'
import { Icon } from '@/ui/Icon'
import { Bell, Bike, Camera, CircleHelp, CircleUserRound, Heart, LogIn, MapPin, MessageCircle, Plus, ReceiptText, Settings, UserRoundPen, UtensilsCrossed, type LucideIcon } from '@/ui/icons'
import { Flag, flagCodeForCuisine, hasFlag } from '@/ui/Flag'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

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
 * Profile (Uber Eats-style, validated 2026-12-16). Signed in: name and
 * photo on white, three shortcuts with their counts (orders, favourites,
 * addresses), the "taste passport" (one round flag per cuisine ordered),
 * the usual tables with "order again", the list (notifications, taste of
 * home, account, settings, help, contact) and an invitation to cook or
 * deliver. Signed out: logo, welcome and a black sign-in button.
 */
export default function ProfileScreen() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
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
    <ScrollView style={styles.screen} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space[5] }]}>
      <ScreenStatusBar style="auto" />
      <View style={styles.pad}>
        <View style={styles.identity}>
          <View style={styles.flex}>
            <Text variant="display" numberOfLines={1} accessibilityRole="header">{name ?? t('mobile.profile.title')}</Text>
            {since ? <Text variant="meta" color="inkMuted">{t('mobile.profile.member_since', { date: since })}</Text> : null}
          </View>
          {/* Profile photo (tap to change); the initials until there is one. */}
          <Pressable onPress={avatar.change} disabled={avatar.busy} accessibilityRole="button" accessibilityLabel={t('mobile.avatar.change_a11y')} style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {avatar.url
                ? <Image source={{ uri: avatar.url }} style={styles.avatarImage} contentFit="cover" transition={200} />
                : letters ? <Text style={styles.avatarText}>{letters}</Text> : <Icon icon={CircleUserRound} size={32} color="inkSecondary" />}
              {avatar.busy && <View style={styles.avatarBusy}><ActivityIndicator color="#ffffff" /></View>}
            </View>
            <View style={styles.avatarBadge}><Icon icon={Camera} size={14} color="ink" /></View>
          </Pressable>
        </View>

        <View style={styles.shortcuts}>
          <Shortcut icon={ReceiptText} value={data.orders} label={t('mobile.profile.stat_orders', { count: data.orders })} onPress={() => router.push('/commandes')} />
          <Shortcut icon={Heart} value={favorites.count} label={t('mobile.profile.stat_favorites', { count: favorites.count })} onPress={() => router.push('/favoris')} />
          <Shortcut icon={MapPin} value={savedAddresses} label={t('mobile.addresses.title')} onPress={() => router.push('/adresses')} />
        </View>

        {/* Taste passport: one round flag per cuisine ordered. */}
        <Reveal style={styles.passport}>
          <View style={styles.passportHead}>
            <Text variant="bodyStrong">{t('mobile.profile.passport')}</Text>
            <Text variant="caption" color="inkSecondary">{t('mobile.profile.passport_count', { count: data.stamps.length })}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stamps}>
            {data.stamps.map((s, i) => {
              const code = flagCodeForCuisine(s.key)
              return (
                <Reveal key={s.key} index={i} style={styles.stampWrap}>
                  {hasFlag(code) ? (
                    <Flag code={code} size={48} />
                  ) : (
                    <View style={styles.stamp}>
                      {s.flag ? <Text style={styles.stampFlag}>{s.flag}</Text> : <Text variant="label">{s.label.slice(0, 2).toUpperCase()}</Text>}
                    </View>
                  )}
                  <Text variant="caption" numberOfLines={1}>{s.label}</Text>
                </Reveal>
              )
            })}
            <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" accessibilityLabel={t('mobile.profile.passport_more')} style={styles.stampWrap}>
              <View style={[styles.stamp, styles.stampEmpty]}><Icon icon={Plus} size="sm" color="ink" /></View>
              <Text variant="caption" color="inkSecondary" numberOfLines={1}>{t('mobile.profile.passport_more')}</Text>
            </Pressable>
          </ScrollView>
        </Reveal>
      </View>

      {data.usual.length > 0 && (
        <View style={styles.block}>
          <View style={styles.blockHead}>
            <Text variant="title">{t('mobile.profile.usual_tables')}</Text>
            <Pressable onPress={() => router.push('/commandes')} accessibilityRole="link" hitSlop={8}>
              <Text variant="label" color="inkSecondary">{t('mobile.profile.orders')}</Text>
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
        <ListSection>
          <ListRow icon={Bell} title={t('mobile.notifications.title')} subtitle={notifications.unread ? t('mobile.profile.unread_count', { count: notifications.unread }) : t('mobile.profile.all_read')} onPress={() => router.push('/notifications')} />
          <ListDivider />
          <ListRow icon={UtensilsCrossed} title={t('mobile.origin.profile_row')} subtitle={origin ? t(`mobile.origin.country_${origin.code}`) : t('mobile.origin.none')} onPress={() => router.push('/origine')} />
          <ListDivider />
          <ListRow icon={UserRoundPen} title={t('mobile.account.title')} onPress={() => router.push('/compte')} />
          <ListDivider />
          <ListRow icon={Settings} title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider />
          <ListRow icon={CircleHelp} title={t('mobile.profile.help')} onPress={() => router.push('/faq')} />
          <ListDivider />
          <ListRow icon={MessageCircle} title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>

        <View style={styles.join}>
          <Text variant="name">{t('mobile.profile.join_title')}</Text>
          <Text variant="meta" color="inkSecondary">{t('mobile.profile.join_body')}</Text>
          <View style={styles.joinActions}>
            {SITE_URL ? (
              <Pressable onPress={() => void Linking.openURL(`${SITE_URL}/devenir-vendeur`)} accessibilityRole="link" style={({ pressed }) => [styles.joinChip, pressed && styles.joinPressed]}>
                <Icon icon={UtensilsCrossed} size="sm" color="ink" />
                <Text variant="label">{t('mobile.profile.join_cook')}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.push('/devenir-livreur')} accessibilityRole="button" style={({ pressed }) => [styles.joinChip, pressed && styles.joinPressed]}>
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

function Shortcut({ icon, value, label, onPress }: { icon: LucideIcon; value: number; label: string; onPress: () => void }) {
  const styles = useStyles()
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${value} ${label}`} style={({ pressed }) => [styles.shortcut, pressed && styles.shortcutPressed]}>
      <Icon icon={icon} size="md" color="ink" />
      <Text variant="name" tabular>{value}</Text>
      <Text variant="caption" color="inkSecondary" numberOfLines={1}>{label}</Text>
    </Pressable>
  )
}

/** Signed out: the logo, a welcome and the black sign-in button, then the app links. */
function SignedOut() {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space[6] }]}>
      <ScreenStatusBar style="auto" />
      <View style={[styles.pad, styles.welcomeBlock]}>
        <BrandLogo height={64} />
        <Text variant="display" style={styles.welcome} accessibilityRole="header">{t('mobile.profile.welcome_title')}</Text>
        <Text variant="body" color="inkMuted">{t('mobile.profile.signed_out_body')}</Text>
        <View style={styles.signIn}>
          <Button large icon={LogIn} label={t('mobile.profile.sign_in_cta')} onPress={() => router.push('/connexion')} />
        </View>
      </View>
      <View style={styles.body}>
        <ListSection>
          <ListRow icon={Settings} title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider />
          <ListRow icon={CircleHelp} title={t('mobile.profile.help')} onPress={() => router.push('/faq')} />
          <ListDivider />
          <ListRow icon={MessageCircle} title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>
        <Text variant="caption" color="inkMuted" align="center">{t('mobile.profile.version', { version: Constants.expoConfig?.version ?? '—' })}</Text>
      </View>
    </ScrollView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: space[10] },
  pad: { paddingHorizontal: layout.gutter },
  flex: { flex: 1, gap: 4 },

  identity: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, color: colors.ink },
  avatarWrap: { width: 64, height: 64 },
  avatarImage: { width: '100%', height: '100%' },
  avatarBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  avatarBadge: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.elevated, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' },

  shortcuts: { flexDirection: 'row', gap: space[2], marginTop: space[5] },
  shortcut: { flex: 1, borderRadius: radii.sm, backgroundColor: colors.surface, paddingVertical: 14, paddingHorizontal: 10, gap: 2 },
  shortcutPressed: { backgroundColor: colors.surfacePressed },

  passport: { backgroundColor: colors.accentSoft, borderRadius: radii.md - 2, paddingVertical: space[3], gap: space[3], marginTop: space[3] },
  passportHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: space[4] },
  stamps: { gap: space[3], paddingHorizontal: space[4] },
  stampWrap: { width: 58, alignItems: 'center', gap: 4 },
  stamp: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  stampEmpty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.inkMuted, backgroundColor: 'transparent' },
  stampFlag: { fontSize: 24, lineHeight: 30 },

  block: { paddingTop: space[6], gap: space[3] },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: layout.gutter },
  carousel: { gap: space[3], paddingHorizontal: layout.gutter },
  usual: { width: 156, gap: 2 },
  usualPhoto: { width: 156, height: 112, borderRadius: radii.sm, marginBottom: space[2] },
  againChip: { position: 'absolute', left: space[2], top: 112 - 40, height: 32, paddingHorizontal: space[3], borderRadius: 16, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  againPressed: { opacity: 0.85 },
  againText: { color: '#121212' },

  body: { paddingHorizontal: layout.gutter, paddingTop: space[6], gap: space[5] },

  join: { borderRadius: radii.md - 2, borderWidth: 1, borderColor: colors.line, padding: space[4], gap: space[1] },
  joinActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  joinChip: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 40, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: colors.surface },
  joinPressed: { opacity: 0.85 },

  welcomeBlock: { gap: space[2] },
  welcome: { marginTop: space[4] },
  signIn: { marginTop: space[4] },
}))
