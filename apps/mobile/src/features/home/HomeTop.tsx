import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { DEFAULT_CITY } from '@diatable/core'
import { useSession } from '@/auth/SessionProvider'
import { useNotifications } from '@/features/notifications/useNotifications'
import { useUserLocation } from '@/location/LocationProvider'
import { makeStyles, fonts, layout, MAX_FONT_SCALE, radii, space, typeScale, useColors } from '@/theme'
import { Icon } from '@/ui/Icon'
import { Bell, CircleUserRound, MapPin, Search, X } from '@/ui/icons'
import { Text } from '@/ui/Text'

/**
 * Top of Home (Uber Eats direction): the delivery area in bold on the left,
 * the bell (or sign-in) on the right, then the search field. The area is a
 * plain label until address selection exists (no chevron: it does not open
 * anything yet). `focusKey` changes when the tab bar's search pill is
 * pressed: the field then takes the focus.
 */
export function HomeTop({ search, onSearchChange, focusKey }: { search: string; onSearchChange: (v: string) => void; focusKey?: string }) {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { profile, session } = useSession()
  const { place, area } = useUserLocation()
  const [focused, setFocused] = useState(false)
  const notifications = useNotifications()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  useEffect(() => {
    if (focusKey) input.current?.focus()
  }, [focusKey])
  const firstName = profile?.full_name?.trim().split(/\s+/)[0]
  const period = greetingPeriod(new Date().getHours())

  return (
    <View style={styles.wrap}>
      {/* Where we deliver (small), the greeting (large), the bell, as in the mockup. */}
      <View style={styles.row}>
        <View style={styles.place}>
          <Text variant="meta" color="inkMuted" numberOfLines={1}>
            {firstName ? t(`mobile.home.greet_${period}_name`, { name: firstName }) : t(`mobile.home.greet_${period}`)}
          </Text>
          <View style={styles.placeLine}>
            <Icon icon={MapPin} size={18} color="ink" />
            <Text variant="title" accessibilityRole="header" numberOfLines={1} style={styles.placeText}>{place && area && place !== DEFAULT_CITY ? place : DEFAULT_CITY}</Text>
          </View>
        </View>
        {session ? (
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={t('mobile.notifications.open_a11y', { count: notifications.unread })}
            hitSlop={8}
            style={styles.avatar}
          >
            <Icon icon={Bell} size="md" color="ink" />
            {notifications.unread > 0 && <View style={styles.dot} />}
          </Pressable>
        ) : (
          <Pressable onPress={() => router.push('/connexion')} accessibilityRole="button" accessibilityLabel={t('mobile.profile.sign_in_cta')} hitSlop={8} style={styles.avatar}>
            <Icon icon={CircleUserRound} size="md" color="ink" />
          </Pressable>
        )}
      </View>

      <View style={[styles.search, focused && styles.searchFocused]}>
        <Icon icon={Search} size="md" color="inkMuted" />
        <TextInput
          ref={input}
          value={search}
          onChangeText={onSearchChange}
          placeholder={t('mobile.home.search_placeholder')}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.ink}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          returnKeyType="search"
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={t('mobile.home.search_placeholder')}
          style={styles.input}
        />
        {search.length > 0 && (
          <Pressable onPress={() => onSearchChange('')} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('mobile.home.clear_search')}>
            <Icon icon={X} size="md" color="inkSecondary" />
          </Pressable>
        )}
      </View>
    </View>
  )
}

/** Part of the day for the greeting. */
function greetingPeriod(h: number): 'morning' | 'day' | 'evening' {
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 18) return 'day'
  return 'evening'
}

const useStyles = makeStyles(colors => ({
  wrap: { paddingHorizontal: layout.gutter, gap: space[4] },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  place: { gap: 2, flex: 1, marginEnd: space[3] },
  placeText: { flexShrink: 1 },
  placeLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent, borderWidth: 1.5, borderColor: colors.surface },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 48,
    paddingHorizontal: space[4],
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  searchFocused: { borderColor: colors.ink, backgroundColor: colors.background },
  input: { ...typeScale.bodyLg, fontFamily: fonts.semibold, flex: 1, color: colors.ink, paddingVertical: space[3] },
}))
