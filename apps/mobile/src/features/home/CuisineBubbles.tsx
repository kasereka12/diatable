import { Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { useTranslation } from 'react-i18next'
import { makeStyles, fonts, layout, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { ChefHat, LayoutGrid } from '@/ui/icons'
import { Text } from '@/ui/Text'
import { Flag, flagCodeForCuisine, hasFlag } from '@/ui/Flag'
import type { CuisineOption, TypeFilter } from './useRestaurantFeed'

const SIZE = 56

export interface BubbleSelection {
  type: TypeFilter
  cuisine: string | null
}

/**
 * Quick filters as round bubbles (Uber Eats category row): All, Home Chef,
 * then each cuisine as the round flag of its country (photo of one of its
 * tables when there is no flag). One selection at a time; the active bubble
 * gets an ink ring and a bold label.
 */
export function CuisineBubbles({
  options,
  value,
  onChange,
}: {
  options: CuisineOption[]
  value: BubbleSelection
  onChange: (v: BubbleSelection) => void
}) {
  const styles = useStyles()
  const { t } = useTranslation()
  const items = [
    { key: 'all', label: t('mobile.home.all_filter'), icon: LayoutGrid, image: null, active: value.type === 'all' && !value.cuisine, next: { type: 'all' as const, cuisine: null } },
    { key: 'homecook', label: t('mobile.home.homecook_filter'), icon: ChefHat, image: null, active: value.type === 'homecook', next: { type: 'homecook' as const, cuisine: null } },
    ...options.map(o => ({ key: o.value, label: o.label, icon: null, flag: flagCodeForCuisine(o.value), image: o.image, active: value.cuisine === o.value, next: { type: 'all' as const, cuisine: o.value } })),
  ]

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="radiogroup">
      {items.map(b => (
        <Pressable
          key={b.key}
          onPress={() => onChange(b.active && b.key !== 'all' ? { type: 'all', cuisine: null } : b.next)}
          accessibilityRole="radio"
          accessibilityState={{ checked: b.active }}
          accessibilityLabel={b.label}
          style={styles.item}
        >
          <View style={[styles.ring, b.active && styles.ringActive]}>
            <View style={styles.circle}>
              {'flag' in b && hasFlag(b.flag) ? (
                <Flag code={b.flag} size={SIZE} />
              ) : b.image ? (
                <Image source={{ uri: b.image }} style={styles.image} contentFit="cover" cachePolicy="disk" />
              ) : b.icon ? (
                <Icon icon={b.icon} size="lg" color="ink" />
              ) : (
                <Text style={styles.initial}>{b.label.charAt(0)}</Text>
              )}
            </View>
          </View>
          <Text variant="caption" color={b.active ? 'ink' : 'inkSecondary'} style={b.active && styles.labelActive} numberOfLines={1}>
            {b.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  )
}

const useStyles = makeStyles(colors => ({
  row: { paddingHorizontal: layout.gutter - 4, gap: space[2] },
  item: { alignItems: 'center', width: SIZE + 18, gap: 6 },
  ring: { padding: 2, borderRadius: (SIZE + 8) / 2, borderWidth: 2, borderColor: 'transparent' },
  ringActive: { borderColor: colors.ink },
  circle: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: colors.surface, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: SIZE, height: SIZE },
  initial: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.ink },
  labelActive: { fontFamily: fonts.extrabold },
}))
