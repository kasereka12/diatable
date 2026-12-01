import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { colors, layout, radii, space } from '@/theme'
import { Text } from '@/ui/Text'
import type { CuisineOption, TypeFilter } from './useRestaurantFeed'

/**
 * Segmented control (§3, choice 5): "Home-made" is a first-level choice on
 * Home, not a buried filter. Segmented because it switches the kind of list,
 * not a section (Deliveroo's tabs-vs-segments rule).
 */
export function TypeSegment({ value, onChange }: { value: TypeFilter; onChange: (v: TypeFilter) => void }) {
  const { t } = useTranslation()
  const options: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: t('mobile.home.segment_all') },
    { value: 'restaurant', label: t('mobile.home.segment_restaurants') },
    { value: 'homecook', label: t('mobile.home.segment_homecook') },
  ]
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map(o => {
        const active = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segmentItem, active && styles.segmentActive]}
          >
            <Text variant="meta" color={active ? 'paperRaised' : 'inkSoft'} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Cuisine chips: text only (no flags, no emoji), active chip in solid ink. */
export function CuisineChips({
  options,
  value,
  onChange,
}: {
  options: CuisineOption[]
  value: string | null
  onChange: (v: string | null) => void
}) {
  const { t } = useTranslation()
  if (options.length === 0) return null
  const all: CuisineOption = { value: '', label: t('mobile.home.cuisine_all') }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      accessibilityRole="radiogroup"
    >
      {[all, ...options].map(o => {
        const active = (value ?? '') === o.value
        return (
          <Pressable
            key={o.value || 'all'}
            onPress={() => onChange(o.value || null)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text variant="meta" color={active ? 'paperRaised' : 'ink'}>{o.label}</Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    marginHorizontal: layout.gutter,
    padding: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.paperRaised,
  },
  segmentItem: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    paddingHorizontal: space[2],
  },
  segmentActive: { backgroundColor: colors.ink },
  chips: { paddingHorizontal: layout.gutter, gap: space[2] },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: space[4],
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
})
