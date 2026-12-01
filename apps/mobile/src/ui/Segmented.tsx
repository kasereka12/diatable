import { Pressable, View } from 'react-native'
import { makeStyles, radii, shadowSoft } from '@/theme'
import { Text } from './Text'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

/** Two or three choices on a grey track; the selected one is a white raised pill. */
export function Segmented<T extends string>({ options, value, onChange }: { options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void }) {
  const styles = useStyles()
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map(o => {
        const active = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.item, active && styles.active]}
          >
            <Text variant="label" color={active ? 'ink' : 'inkSecondary'}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  track: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.pill, padding: 3 },
  item: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  active: { backgroundColor: colors.elevated, ...shadowSoft },
}))
