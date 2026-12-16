import { useEffect, useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { makeStyles, layout, radii, space } from '@/theme'
import { Text } from '@/ui/Text'

/**
 * Menu category tabs: grey pills, the active one black (Uber Eats-style).
 * The active tab is kept in view as the menu scrolls.
 */
export function CategoryTabs({ titles, active, onSelect }: { titles: string[]; active: number; onSelect: (index: number) => void }) {
  const styles = useStyles()
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const xs = useRef<number[]>([])

  useEffect(() => {
    const x = xs.current[active]
    if (x != null) scroller.current?.scrollTo({ x: Math.max(0, x - layout.gutter), animated: true })
  }, [active])

  return (
    <View style={styles.bar}>
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="tablist">
        {titles.map((title, i) => (
          <Pressable
            key={title}
            onPress={() => onSelect(i)}
            onLayout={(e: LayoutChangeEvent) => { xs.current[i] = e.nativeEvent.layout.x }}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === active }}
            style={[styles.tab, i === active && styles.tabActive]}
          >
            <Text variant="label" color={i === active ? 'onAction' : 'ink'}>{title}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, backgroundColor: colors.background },
  row: { paddingHorizontal: layout.gutter, paddingVertical: space[2], gap: space[2] },
  tab: { height: 36, paddingHorizontal: 14, borderRadius: radii.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tabActive: { backgroundColor: colors.action },
}))
