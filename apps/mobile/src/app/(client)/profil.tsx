import { useCallback } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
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
import { Bike, CircleHelp, CircleUserRound, Heart, LogIn, Mail, MapPin, ReceiptText, Settings } from '@/ui/icons'
import { ListDivider, ListRow, ListSection } from '@/ui/ListRow'
import { Text } from '@/ui/Text'
import { useOrigin } from '@/features/origin/useOrigin'

/** Brand orange, same in light and dark mode (launch screen). */
const BRAND = '#c8481a'

/** "Dina Mutaka" → "DM"; nothing usable → null. */
function initials(name: string | null | undefined): string | null {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return null
  return parts.slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('')
}

/**
 * Profile: an orange band with the customer (initials, name, phone or
 * email, "Edit"), then two short groups: my account (orders, favourites,
 * addresses, become a driver) and the app (settings, help, contact).
 */
export default function ProfileScreen() {
  const { origin } = useOrigin()
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { scheme } = useTheme()
  const { t } = useTranslation()
  const { session, profile } = useSession()

  // White status bar text over the band.
  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light')
    return () => setStatusBarStyle(scheme === 'dark' ? 'light' : 'dark')
  }, [scheme]))

  const name = profile?.full_name?.trim() || null
  const contact = session ? accountContact(session.user) : null
  const letters = initials(name)

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={[styles.band, { paddingTop: insets.top + space[6] }]}>
        {/* Orange above the band when pulling down (iOS bounce). */}
        <View style={styles.overscroll} />
        {session ? (
          <>
            <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no">
              {letters
                ? <Text style={styles.avatarText}>{letters}</Text>
                : <CircleUserRound size={36} color={BRAND} />}
            </View>
            <Text variant="display" style={styles.white} numberOfLines={1} accessibilityRole="header">
              {name ?? t('mobile.profile.title')}
            </Text>
            <View style={styles.identityRow}>
              {contact ? <Text variant="body" style={[styles.whiteSoft, styles.flex]} numberOfLines={1}>{contact}</Text> : <View style={styles.flex} />}
              <Pressable
                onPress={() => router.push('/compte')}
                accessibilityRole="button"
                accessibilityLabel={t('mobile.profile.edit_a11y')}
                style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}
                hitSlop={6}
              >
                <Text variant="label" style={styles.white}>{t('mobile.profile.edit')}</Text>
              </Pressable>
            </View>
          </>
        ) : (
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

      <View style={styles.body}>
        {session && (
          <ListSection title={t('mobile.profile.section_account')}>
            <ListRow icon={ReceiptText} title={t('mobile.profile.orders')} onPress={() => router.push('/commandes')} />
            <ListDivider afterIcon />
            <ListRow icon={Heart} title={t('mobile.account.favorites')} onPress={() => router.push('/favoris')} />
            <ListDivider afterIcon />
            <ListRow icon={MapPin} title={t('mobile.addresses.title')} onPress={() => router.push('/adresses')} />
            <ListDivider afterIcon />
            <ListRow icon={Bike} title={t('mobile.driver.profile_row')} onPress={() => router.push('/devenir-livreur')} />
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
}))
