import { useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { colors, layout, MAX_FONT_SCALE, radii, space, typeScale } from '@/theme'
import { Icon } from '@/ui/Icon'
import { MapPin, Search, X } from '@/ui/icons'
import { Text } from '@/ui/Text'
import woodDark from '../../../assets/wood-dark.jpg'
import woodTerracotta from '../../../assets/wood-terracotta.jpg'
import { greetingKey } from './format'

export interface HomeHeaderProps {
  search: string
  onSearchChange: (value: string) => void
}

/**
 * The "table top" (§3, choice 3): the only wood surface on the screen.
 * Dark wood under the status bar, a terracotta wood band at its foot (the
 * website's banner treatment), then the delivery place, the time-of-day
 * title and the search field.
 */
export function HomeHeader({ search, onSearchChange }: HomeHeaderProps) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const [focused, setFocused] = useState(false)
  // Computed at render: the title follows the time of day each time Home renders.
  const greeting = t(`mobile.home.${greetingKey()}`)

  return (
    <View>
      <View style={[styles.wood, { paddingTop: insets.top + space[4] }]}>
        <Image source={woodDark} style={StyleSheet.absoluteFill} contentFit="cover" />
        {/* Delivery place: shows the city scope until address selection exists. */}
        <View style={styles.place}>
          <Icon icon={MapPin} size="sm" color="terracotta" />
          <Text variant="meta" color="onDark">
            {t('mobile.home.deliver_to')} · <Text variant="meta" color="onDark" style={styles.placeStrong}>{t('mobile.home.any_city')}</Text>
          </Text>
        </View>
        <Text variant="display" color="onDark" accessibilityRole="header" style={styles.title}>
          {greeting}
        </Text>
        <View style={[styles.search, focused && styles.searchFocused]}>
          <Icon icon={Search} size="md" color="inkMuted" />
          <TextInput
            value={search}
            onChangeText={onSearchChange}
            placeholder={t('mobile.home.search_placeholder')}
            placeholderTextColor={colors.inkMuted}
            selectionColor={colors.terracotta}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            returnKeyType="search"
            autoCorrect={false}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel={t('mobile.home.search_placeholder')}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <Pressable
              onPress={() => onSearchChange('')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('mobile.home.clear_search')}
            >
              <Icon icon={X} size="md" color="inkSoft" />
            </Pressable>
          )}
        </View>
      </View>
      <Image source={woodTerracotta} style={styles.band} contentFit="cover" />
    </View>
  )
}

const styles = StyleSheet.create({
  wood: {
    paddingHorizontal: layout.gutter,
    paddingBottom: space[6],
    gap: space[3],
    backgroundColor: '#2a170d', // the baked wood's base colour, shown while the image decodes
    overflow: 'hidden',
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  placeStrong: { fontFamily: typeScale.bodyStrong.fontFamily },
  title: { maxWidth: 340 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 50,
    paddingHorizontal: space[4],
    borderRadius: radii.pill,
    backgroundColor: colors.paperRaised,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginTop: space[1],
  },
  searchFocused: { borderColor: colors.terracotta },
  searchInput: { ...typeScale.bodyLg, flex: 1, color: colors.ink, paddingVertical: space[3] },
  band: { height: 10, width: '100%' },
})
