import { useCallback, useMemo } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import Constants from 'expo-constants'
import { router, useFocusEffect } from 'expo-router'
import { setStatusBarStyle } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { accountContact } from '@/auth/phone'
import { useSession } from '@/auth/SessionProvider'
import { signOut } from '@/auth/signIn'
import { fonts, layout, makeStyles, radii, space, useTheme } from '@/theme'
import { BrandLogo } from '@/ui/BrandLogo'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bike, ChevronRight, CircleHelp, CircleUserRound, Heart, LogIn, Mail, MapPin, ReceiptText, Settings, UtensilsCrossed } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Text } from '@/ui/Text'
import { useOrigin } from '@/features/origin/useOrigin'
import { useFavoriteIds } from '@/features/favorites/useFavorites'
import { useMyOrders } from '@/features/orders/useMyOrders'
import { SITE_URL } from '@/lib/env'
import { Reveal } from '@/ui/Reveal'

/** Brand orange, same in light and dark mode (launch screen). */
const BRAND = '#c8481a'

/** "Dina Mutaka" → "DM"; nothing usable → null. */
function initials(name: string | null | undefined): string | null {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return null
  return parts.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('')
}

/**
 * Profile: the customer (initials, name, "taste of home"), three counters
 * (orders, favourite tables, tables tried) and the dish they order most,
 * then two short groups (my account, the app), and an invitation to cook
 * or deliver. Signed out: an orange welcome band with "Sign in".
 */
export default function ProfileScreen() {
  const { origin } = useOrigin()
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { scheme } = useTheme()
  const { t } = useTranslation()
  const { session, profile } = useSession()

  // Signed out: white status bar text over the orange band.
  useFocusEffect(useCallback(() => {
    setStatusBarStyle(session ? (scheme === 'dark' ? 'light' : 'dark') : 'light')
    return () => setStatusBarStyle(scheme === 'dark' ? 'light' : 'dark')
  }, [scheme, session]))

  const orders = useMyOrders()
  const favorites = useFavoriteIds()
  const stats = useMemo(() => {
    const all = (orders.data ?? []).filter(o => o.status !== 'cancelled')
    const tables = new Set(all.map(o => o.restaurant_id).filter(Boolean)).size
    const counts = new Map<string, number>()
    for (const o of all) for (const i of o.order_items ?? []) counts.set(i.name, (counts.get(i.name) ?? 0) + i.quantity)
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
    return { orders: all.length, tables, topDish: top && top[1] > 1 ? top[0] : null }
  }, [orders.data])

  const name = profile?.full_name?.trim() || null
  const contact = session ? accountContact(session.user) : null
  const letters = initials(name)

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      {session ? (
        <View style={[styles.me, { paddingTop: insets.top + space[5] }]}>
          <Pressable onPress={() => router.push('/compte')} accessibilityRole="button" accessibilityLabel={t('mobile.profile.edit_a11y')} style={styles.identity}>
            <View style={styles.meAvatar} accessibilityElementsHidden importantForAccessibility="no">
              {letters ? <Text style={styles.meAvatarText}>{letters}</Text> : <CircleUserRound size={32} color="#ffffff" />}
            </View>
            <View style={styles.flex}>
              <Text variant="display" numberOfLines={1} accessibilityRole="header">{name ?? t('mobile.profile.title')}</Text>
              <Text variant="meta" color="inkMuted" numberOfLines={1}>
                {origin ? t('mobile.profile.taste_of_home', { country: t(`mobile.origin.country_${origin.code}`) }) : contact ?? ''}
              </Text>
            </View>
            <Icon icon={ChevronRight} size="sm" color="inkMuted" />
          </Pressable>

          <View style={styles.tiles}>
            <Reveal index={0} style={styles.tile}>
              <Pressable onPress={() => router.push('/commandes')} accessibilityRole="button" style={styles.tileInner}>
                <Text variant="display" tabular>{stats.orders}</Text>
                <Text variant="caption" color="inkMuted">{t('mobile.profile.stat_orders', { count: stats.orders })}</Text>
              </Pressable>
            </Reveal>
            <Reveal index={1} style={styles.tile}>
              <Pressable onPress={() => router.push('/favoris')} accessibilityRole="button" style={styles.tileInner}>
                <Text variant="display" tabular>{favorites.count}</Text>
                <Text variant="caption" color="inkMuted">{t('mobile.profile.stat_favorites', { count: favorites.count })}</Text>
              </Pressable>
            </Reveal>
            <Reveal index={2} style={styles.tile}>
              <View style={styles.tileInner}>
                <Text variant="display" tabular>{stats.tables}</Text>
                <Text variant="caption" color="inkMuted">{t('mobile.profile.stat_tables', { count: stats.tables })}</Text>
              </View>
            </Reveal>
          </View>

          {stats.topDish && (
            <Reveal index={3} style={styles.top}>
              <Icon icon={UtensilsCrossed} size="sm" color="accent" />
              <Text variant="bodyStrong" style={styles.flex}>{t('mobile.profile.top_dish', { dish: stats.topDish })}</Text>
            </Reveal>
          )}
        </View>
      ) : (
      <View style={[styles.band, { paddingTop: insets.top + space[6] }]}>
        {/* Orange above the band when pulling down (iOS bounce). */}
        <View style={styles.overscroll} />
        {(
          <>
            <BrandLogo height={72} white />
            <Text variant="display" style={[styles.white, styles.welcome]} accessibilityRole="header">{t('mobile.profile.welcome_title')}</Text>
            <Text variant="body" style={styles.whiteSoft}>{t('mobile.profile.signed_out_body')}</Text>
            <Pressable
              onPress={() => router.push('/connexion')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.signIn, pressed && styles.signInPressed]}
            >
              <Icon icon={LogIn} size="md" color="ink" />
              <Text variant="button" style={styles.signInText}>{t('mobile.profile.sign_in_cta')}</Text>
            </Pressable>
          </>
        )}
      </View>
      )}

      <View style={styles.body}>
        {session && (
          <ListSection title={t('mobile.profile.section_account')}>
            <ListRow icon={MapPin} title={t('mobile.addresses.title')} onPress={() => router.push('/adresses')} />
            <ListDivider afterIcon />
            <ListRow icon={Heart} title={t('mobile.account.favorites')} onPress={() => router.push('/favoris')} />
            <ListDivider afterIcon />
            <ListRow icon={ReceiptText} title={t('mobile.profile.orders')} onPress={() => router.push('/commandes')} />
          </ListSection>
        )}

        <ListSection title={t('mobile.profile.section_app')}>
          <ListRow icon={Settings} title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider afterIcon />
          <ListRow icon={MapPin} title={t('mobile.origin.profile_row')} value={origin ? `${origin.flag} ${t(`mobile.origin.country_${origin.code}`)}` : t('mobile.origin.none')} onPress={() => router.push('/origine')} />
          <ListDivider afterIcon />
          <ListRow icon={CircleHelp} title={t('mobile.profile.help')} onPress={() => router.push('/faq')} />
          <ListDivider afterIcon />
          <ListRow icon={Mail} title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>

        {/* Cook or deliver with DiaTable. */}
        <View style={styles.join}>
          <Text variant="name">{t('mobile.profile.join_title')}</Text>
          <Text variant="meta" color="inkMuted">{t('mobile.profile.join_body')}</Text>
          <View style={styles.joinActions}>
            <Pressable onPress={() => router.push('/devenir-livreur')} accessibilityRole="button" style={({ pressed }) => [styles.joinBtn, pressed && styles.joinPressed]}>
              <Icon icon={Bike} size="sm" color="ink" />
              <Text variant="label">{t('mobile.profile.join_driver')}</Text>
            </Pressable>
            {SITE_URL ? (
              <Pressable onPress={() => void Linking.openURL(`${SITE_URL}/devenir-vendeur`)} accessibilityRole="link" style={({ pressed }) => [styles.joinBtn, pressed && styles.joinPressed]}>
                <Icon icon={UtensilsCrossed} size="sm" color="ink" />
                <Text variant="label">{t('mobile.profile.join_cook')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {session && <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />}
        <Text variant="caption" color="inkMuted" align="center">
          {t('mobile.profile.version', { version: Constants.expoConfig?.version ?? '—' })}
        </Text>
      </View>
    </ScrollView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: space[10] },
  flex: { flex: 1 },
  band: {
    backgroundColor: BRAND,
    paddingHorizontal: layout.gutter,
    paddingBottom: space[6],
    gap: space[2],
    borderBottomLeftRadius: radii.sheet,
    borderBottomRightRadius: radii.sheet,
  },
  overscroll: { position: 'absolute', left: 0, right: 0, top: -1000, height: 1000, backgroundColor: BRAND },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[2],
  },
  avatarText: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 32, color: BRAND },
  white: { color: '#ffffff' },
  whiteSoft: { color: 'rgba(255,255,255,0.85)' },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  edit: {
    paddingHorizontal: space[4],
    height: 34,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPressed: { backgroundColor: 'rgba(255,255,255,0.15)' },
  welcome: { marginTop: space[3] },
  signIn: {
    marginTop: space[3],
    height: 50,
    borderRadius: radii.md,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  signInPressed: { opacity: 0.9 },
  signInText: { color: '#121212' },
  body: { paddingHorizontal: layout.gutter, paddingTop: space[6], gap: space[6] },
  me: { paddingHorizontal: layout.gutter, gap: space[4] },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 64 },
  meAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' },
  meAvatarText: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30, color: '#ffffff' },
  tiles: { flexDirection: 'row', gap: space[2] },
  tile: { flex: 1 },
  tileInner: { backgroundColor: colors.surface, borderRadius: radii.lg, paddingVertical: space[3], paddingHorizontal: space[3], minHeight: 76, justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3], backgroundColor: colors.surface, borderRadius: radii.lg, padding: space[4] },
  join: { borderWidth: 1.5, borderColor: colors.line, borderRadius: radii.lg, padding: space[4], gap: space[1] },
  joinActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[2] },
  joinBtn: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 44, paddingHorizontal: space[4], borderRadius: radii.pill, backgroundColor: colors.surface },
  joinPressed: { backgroundColor: colors.surfacePressed },
}))
