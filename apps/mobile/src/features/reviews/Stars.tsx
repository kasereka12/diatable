import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/ui/Icon'
import { Star } from '@/ui/icons'

/** Five stars: read-only (size sm) or a picker when onChange is given. */
export function Stars({ value, size = 14, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
  const { t } = useTranslation()
  if (!onChange) {
    return (
      <View style={{ flexDirection: 'row', gap: 2 }} accessible accessibilityLabel={t('mobile.reviews.star_a11y', { count: value })}>
        {[1, 2, 3, 4, 5].map(i => (
          <Icon key={i} icon={Star} size={size} color={i <= value ? 'star' : 'line'} fill={i <= value ? 'star' : undefined} />
        ))}
      </View>
    )
  }
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="adjustable" accessibilityValue={{ min: 0, max: 5, now: value }}>
      {[1, 2, 3, 4, 5].map(i => (
        <Pressable
          key={i}
          onPress={() => onChange(i)}
          accessibilityRole="button"
          accessibilityLabel={t('mobile.reviews.star_a11y', { count: i })}
          accessibilityState={{ selected: i <= value }}
          hitSlop={4}
        >
          <Icon icon={Star} size={size} color={i <= value ? 'star' : 'inkMuted'} fill={i <= value ? 'star' : undefined} />
        </Pressable>
      ))}
    </View>
  )
}
