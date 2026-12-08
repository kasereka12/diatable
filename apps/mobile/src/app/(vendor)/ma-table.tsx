import { Linking, Pressable, ScrollView, Switch, View } from 'react-native'
import { router } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { signOut } from '@/auth/signIn'
import { formatRating } from '@/features/home/format'
import { useNotifications } from '@/features/notifications/useNotifications'
import { RestaurantPhoto } from '@/features/restaurants/RestaurantPhoto'
import { usePartnerStatus } from '@/features/trust/useTrust'
import { useRestaurantOpenSwitch, useVendorTable } from '@/features/vendor/useVendor'
import { SITE_URL } from '@/lib/env'
import { layout, makeStyles, radii, shadowSoft, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/Icon'
import { Bell, CircleHelp, HandCoins, LayoutGrid, ShieldCheck, Star, Store, type LucideIcon } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Reveal } from '@/ui/Reveal'
import { Text } from '@/ui/Text'

/**
 * The vendor's table: its photo with the name (Home Chef badge, rating,
 * place), the open / closed switch on a card over it, four shortcuts
 * (reviews, notifications, and for a Home Chef the file and the deposit),
 * the switch between tables, the web dashboard, settings and sign out.
 */
export default function VendorTableScreen() {
  const styles = useStyles()
  const colors = useColors()
  const insets = useSafeAreaInsets()
  const { t, i18n } = useTranslation()
  const { restaurant, restaurants, select } = useVendorTable()
  const openSwitch = useRestaurantOpenSwitch()
  const notifications = useNotifications()
  const homecook = restaurant.type === 'homecook'
  const trust = usePartnerStatus('homecook', homecook)
  const rating = restaurant.reviews && restaurant.rating != null
    ? `${formatRating(restaurant.rating, i18n.language)} ★ · ${t('mobile.restaurant.reviews', { count: restaurant.reviews })}`
    : t('mobile.home.new')

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={[styles.hero, { height: insets.top + 220 }]}>
        <RestaurantPhoto uri={restaurant.image_url} name={restaurant.name} style={styles.heroPhoto} initialSize={48} />
        <LinearGradient colors={['rgba(10,8,6,0.2)', 'rgba(10,8,6,0.88)']} style={styles.shade} />
        <View style={styles.heroText}>
          {homecook && <View style={styles.badge}><Text variant="label" style={styles.badgeText}>{t('mobile.home.badge_homecook')}</Text></View>}
          <Text variant="display" style={styles.white} numberOfLines={2} accessibilityRole="header">{restaurant.name}</Text>
          <Text variant="meta" style={styles.soft} numberOfLines={1}>{[rating, restaurant.location].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>

      <Reveal style={styles.openCard}>
        <View style={styles.flex}>
          <Text variant="name">{restaurant.is_open ? t('mobile.vendor.table_open') : t('mobile.vendor.table_closed')}</Text>
          <Text variant="meta" color="inkMuted">{restaurant.is_open ? t('mobile.vendor.open_body') : t('mobile.vendor.closed_body')}</Text>
        </View>
        <Switch
          value={restaurant.is_open}
          onValueChange={open => openSwitch.mutate({ id: restaurant.id, open })}
          trackColor={{ true: colors.success, false: colors.surfacePressed }}
          accessibilityLabel={t('mobile.vendor.open_a11y')}
        />
      </Reveal>

      <View style={styles.body}>
        <View style={styles.tiles}>
          <Tile index={0} icon={Star} title={t('mobile.reviews.title')} sub={restaurant.reviews ? t('mobile.restaurant.reviews', { count: restaurant.reviews }) : t('mobile.home.new')} onPress={() => router.push({ pathname: '/avis/[id]', params: { id: restaurant.id } })} />
          <Tile index={1} icon={Bell} title={t('mobile.notifications.title')} sub={notifications.unread ? t('mobile.profile.unread_count', { count: notifications.unread }) : t('mobile.profile.all_read')} highlight={notifications.unread > 0} onPress={() => router.push('/notifications')} />
          {homecook ? (
            <>
              <Tile index={2} icon={ShieldCheck} title={t('mobile.trust.title')} sub={trust.data?.ready ? t('mobile.trust.file_complete') : t('mobile.trust.row_file')} highlight={!!trust.data && !trust.data.ready} onPress={() => router.push('/activation?role=homecook')} />
              <Tile index={3} icon={HandCoins} title={t('mobile.trust.my_deposit')} sub={trust.data ? `${Math.round(trust.data.deposit_balance)} MAD` : t('mobile.trust.row_deposit')} onPress={() => router.push('/ma-caution?role=homecook')} />
            </>
          ) : (
            <>
              {SITE_URL ? <Tile index={2} icon={LayoutGrid} title={t('mobile.vendor.dashboard_short')} sub={t('mobile.vendor.dashboard_sub')} onPress={() => void Linking.openURL(`${SITE_URL}/tableau-de-bord`)} /> : null}
              <Tile index={3} icon={CircleHelp} title={t('mobile.profile.help')} sub={t('mobile.vendor.help_sub')} onPress={() => router.push('/faq')} />
            </>
          )}
        </View>

        {restaurants.length > 1 && (
          <ListSection title={t('mobile.vendor.my_tables')}>
            {restaurants.map((r, i) => (
              <View key={r.id}>
                {i > 0 && <ListDivider afterIcon />}
                <ListRow icon={Store} title={r.name} selected={r.id === restaurant.id} accessibilityRole="radio" onPress={() => select(r.id)} />
              </View>
            ))}
          </ListSection>
        )}

        <ListSection>
          {SITE_URL && homecook ? <ListRow title={t('mobile.vendor.open_web')} subtitle={t('mobile.vendor.open_web_body')} onPress={() => void Linking.openURL(`${SITE_URL}/tableau-de-bord`)} /> : null}
          {SITE_URL && homecook ? <ListDivider /> : null}
          <ListRow title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider />
          {homecook ? <ListRow title={t('mobile.profile.help')} onPress={() => router.push('/faq')} /> : null}
          {homecook ? <ListDivider /> : null}
          <ListRow title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>

        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
      </View>
    </ScrollView>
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

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingBottom: space[10] },
  flex: { flex: 1, gap: 2 },
  white: { color: '#ffffff' },
  soft: { color: '#e8e2dc' },
  hero: { position: 'relative' },
  heroPhoto: { width: '100%', height: '100%', borderRadius: 0 },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroText: { position: 'absolute', left: layout.gutter, right: layout.gutter, bottom: space[8], gap: 6 },
  badge: { alignSelf: 'flex-start', backgroundColor: '#ffffff', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#121212' },
  openCard: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginHorizontal: layout.gutter, marginTop: -space[5], padding: space[4], borderRadius: radii.lg + 6, backgroundColor: colors.elevated, ...shadowSoft },
  body: { paddingHorizontal: layout.gutter, paddingTop: space[5], gap: space[5] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  tile: { width: '48.6%' },
  tileInner: { minHeight: 96, borderRadius: radii.lg + 2, backgroundColor: colors.surface, padding: space[3], justifyContent: 'space-between' },
  tilePressed: { backgroundColor: colors.surfacePressed },
}))
