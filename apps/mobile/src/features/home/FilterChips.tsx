import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import type { ListingSort } from '@diatable/core'
import { layout, makeStyles, radii, space } from '@/theme'
import { Icon } from '@/ui/Icon'
import { ArrowUpDown, Check, ChevronDown, Star, Tag, type LucideIcon } from '@/ui/icons'
import { Text } from '@/ui/Text'

export interface ListFilters {
  sort: ListingSort
  promo: boolean
  topRated: boolean
}

export const DEFAULT_LIST_FILTERS: ListFilters = { sort: 'recommended', promo: false, topRated: false }

const SORTS: ListingSort[] = ['recommended', 'rating', 'fastest', 'newest']

/**
 * Second row of the pinned filter bar, under the cuisines: sort (opens a
 * sheet), Promotions and Top rated (4.5+) toggles. Active chips are filled.
 */
export function FilterChips({ value, onChange }: { value: ListFilters; onChange: (v: ListFilters) => void }) {
  const styles = useStyles()
  const { t } = useTranslation()
  const [sortOpen, setSortOpen] = useState(false)
  const sorted = value.sort !== 'recommended'

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Chip
          icon={ArrowUpDown}
          label={sorted ? t(`mobile.home.sort_${value.sort}`) : t('mobile.home.sort')}
          active={sorted}
          trailing={ChevronDown}
          onPress={() => setSortOpen(true)}
          a11yLabel={t('mobile.home.sort_a11y', { current: t(`mobile.home.sort_${value.sort}`) })}
        />
        <Chip icon={Tag} label={t('mobile.home.promo_filter')} active={value.promo} onPress={() => onChange({ ...value, promo: !value.promo })} toggle />
        <Chip icon={Star} label={t('mobile.home.top_rated_filter')} active={value.topRated} onPress={() => onChange({ ...value, topRated: !value.topRated })} toggle />
      </ScrollView>
      <SortSheet
        open={sortOpen}
        value={value.sort}
        onClose={() => setSortOpen(false)}
        onPick={sort => { onChange({ ...value, sort }); setSortOpen(false) }}
      />
    </>
  )
}

function Chip({ icon, label, active, trailing, onPress, toggle, a11yLabel }: {
  icon: LucideIcon
  label: string
  active: boolean
  trailing?: LucideIcon
  onPress: () => void
  toggle?: boolean
  a11yLabel?: string
}) {
  const styles = useStyles()
  const tone = active ? 'onAccent' : 'ink'
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={toggle ? 'switch' : 'button'}
      accessibilityState={toggle ? { checked: active } : undefined}
      accessibilityLabel={a11yLabel ?? label}
      hitSlop={4}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      <Icon icon={icon} size={15} color={tone} />
      <Text variant="label" color={tone}>{label}</Text>
      {trailing && <Icon icon={trailing} size={14} color={tone} />}
    </Pressable>
  )
}

function SortSheet({ open, value, onClose, onPick }: { open: boolean; value: ListingSort; onClose: () => void; onPick: (s: ListingSort) => void }) {
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { t } = useTranslation()
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.cancel')} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space[4] }]}>
          <Text variant="title" style={styles.sheetTitle}>{t('mobile.home.sort_title')}</Text>
          {SORTS.map(s => (
            <Pressable
              key={s}
              onPress={() => onPick(s)}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === s }}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            >
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(`mobile.home.sort_${s}`)}</Text>
                <Text variant="meta" color="inkMuted">{t(`mobile.home.sort_${s}_hint`)}</Text>
              </View>
              {value === s && <Icon icon={Check} size="md" color="accent" />}
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  )
}

const useStyles = makeStyles(colors => ({
  row: { paddingHorizontal: layout.gutter, gap: space[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: space[3],
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.ink },
  pressed: { opacity: 0.8 },
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, paddingTop: space[5] },
  sheetTitle: { paddingHorizontal: layout.gutter, marginBottom: space[2] },
  option: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 60, paddingHorizontal: layout.gutter, paddingVertical: space[3] },
}))
