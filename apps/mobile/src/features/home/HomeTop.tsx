import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { Image } from 'expo-image'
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
 * Top of Home (Net): delivery scope on the left, account on the right, then
 * the search field. The scope is a plain label until address selection
 * exists (no chevron: it does not open anything yet).
 */
export function HomeTop({ search, onSearchChange }: { search: string; onSearchChange: (v: string) => void }) {
  const styles = useStyles()
  const colors = useColors()
  const { t } = useTranslation()
  const { profile, session } = useSession()
  const { place, area } = useUserLocation()
  const [focused, setFocused] = useState(false)
  const notifications = useNotifications()
  const initial = profile?.full_name?.trim().charAt(0).toUpperCase()
  const firstName = profile?.full_name?.trim().split(/\s+/)[0]
  const period = greetingPeriod(new Date().getHours())

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.place}>
          <Text variant="caption" color="inkMuted">{t('mobile.home.deliver_to')}</Text>
          <View style={styles.placeLine}>
            <Icon icon={MapPin} size="sm" color="accent" />
            <Text variant="name" numberOfLines={1} style={styles.placeText}>{place && area ? `${place}, ${DEFAULT_CITY}` : DEFAULT_CITY}</Text>
          </View>
        </View>
        {session ? (
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={t('mobile.notifications.open_a11y', { count: notifications.unread })}
            hitSlop={8}
            style={[styles.avatar, styles.bell]}
          >
            <Icon icon={Bell} size="md" color="ink" />
            {notifications.unread > 0 && <View style={styles.dot} />}
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => router.push('/profil')}
          accessibilityRole="button"
          accessibilityLabel={t('mobile.tabs.profile')}
          hitSlop={8}
          style={[styles.avatar, session && initial ? styles.avatarFilled : null]}
        >
          {session && profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatarPhoto} contentFit="cover" />
          ) : session && initial ? (
            <Text variant="bodyStrong" color="onAccent">{initial}</Text>
          ) : (
            <Icon icon={CircleUserRound} size="md" color="ink" />
          )}
        </Pressable>
      </View>

      <Text variant="display" accessibilityRole="header" style={styles.greeting}>
        {firstName ? t(`mobile.home.greet_${period}_name`, { name: firstName }) : t(`mobile.home.greet_${period}`)}
      </Text>

      <View style={[styles.search, focused && styles.searchFocused]}>
        <Icon icon={Search} size="md" color="inkMuted" />
        <TextInput
          value={search}
          onChangeText={onSearchChange}
          placeholder={t('mobile.home.search_placeholder')}
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.accent}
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
  greeting: { fontSize: 26, lineHeight: 31 },
  avatarPhoto: { width: '100%', height: '100%' },
  wrap: { paddingHorizontal: layout.gutter, gap: space[4] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  place: { gap: 2, flex: 1, marginEnd: space[3] },
  placeText: { flexShrink: 1 },
  placeLine: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  avatarFilled: { backgroundColor: colors.ink },
  bell: { marginEnd: space[2] },
  dot: { position: 'absolute', top: 8, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent, borderWidth: 1.5, borderColor: colors.surface },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 48,
    paddingHorizontal: space[4],
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  searchFocused: { borderColor: colors.ink, backgroundColor: colors.background },
  input: { ...typeScale.bodyLg, fontFamily: fonts.semibold, flex: 1, color: colors.ink, paddingVertical: space[3] },
}))
