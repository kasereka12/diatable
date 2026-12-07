import { Linking, ScrollView, Switch, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { signOut } from '@/auth/signIn'
import { SITE_URL } from '@/lib/env'
import { useRestaurantOpenSwitch, useVendorTable } from '@/features/vendor/useVendor'
import { layout, makeStyles, radii, space, useColors } from '@/theme'
import { Button } from '@/ui/Button'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Bell, CircleHelp, HandCoins, LayoutGrid, Mail, Settings, ShieldCheck, Store } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * The vendor's table: open / closed switch (no new orders while closed),
 * switch between tables for a vendor with several, the full web dashboard,
 * app settings and sign out.
 */
export default function VendorTableScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { restaurant, restaurants, select } = useVendorTable()
  const openSwitch = useRestaurantOpenSwitch()

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="display" accessibilityRole="header">{restaurant.name}</Text>

        <View style={styles.openCard}>
          <View style={styles.flex}>
            <Text variant="name">{restaurant.is_open ? t('mobile.vendor.open') : t('mobile.vendor.closed')}</Text>
            <Text variant="meta" color="inkMuted">{restaurant.is_open ? t('mobile.vendor.open_body') : t('mobile.vendor.closed_body')}</Text>
          </View>
          <Switch
            value={restaurant.is_open}
            onValueChange={open => openSwitch.mutate({ id: restaurant.id, open })}
            trackColor={{ true: colors.success, false: colors.surfacePressed }}
            accessibilityLabel={t('mobile.vendor.open_a11y')}
          />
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

        {restaurants.some(r => r.type === 'homecook') && (
          <ListSection title={t('mobile.trust.home_chef')}>
            <ListRow icon={ShieldCheck} title={t('mobile.trust.title')} subtitle={t('mobile.trust.row_file')} onPress={() => router.push('/activation?role=homecook')} />
            <ListDivider afterIcon />
            <ListRow icon={HandCoins} title={t('mobile.trust.my_deposit')} subtitle={t('mobile.trust.row_deposit')} onPress={() => router.push('/ma-caution?role=homecook')} />
          </ListSection>
        )}

        <ListSection>
          {SITE_URL && <ListRow icon={LayoutGrid} title={t('mobile.vendor.open_web')} subtitle={t('mobile.vendor.open_web_body')} onPress={() => void Linking.openURL(`${SITE_URL}/tableau-de-bord`)} />}
          {SITE_URL && <ListDivider afterIcon />}
          <ListRow icon={Bell} title={t('mobile.notifications.title')} onPress={() => router.push('/notifications')} />
          <ListDivider afterIcon />
          <ListRow icon={Settings} title={t('mobile.profile.settings_short')} onPress={() => router.push('/parametres')} />
          <ListDivider afterIcon />
          <ListRow icon={CircleHelp} title={t('mobile.profile.help')} onPress={() => router.push('/faq')} />
          <ListDivider afterIcon />
          <ListRow icon={Mail} title={t('mobile.contact.profile_row')} onPress={() => router.push('/contact')} />
        </ListSection>

        <Button variant="secondary" label={t('mobile.profile.sign_out')} onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(colors => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[5] },
  openCard: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: radii.lg, borderWidth: 1, borderColor: colors.line, padding: space[4] },
  flex: { flex: 1 },
}))
