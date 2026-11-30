import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'
import { colors, layout, space } from '@/theme'
import { Text } from './Text'

export interface ScreenProps {
  children: ReactNode
  /** Safe-area edges to pad. Tab screens leave the bottom to the tab bar. */
  edges?: Edge[]
  scroll?: boolean
}

/** Paper background + safe area + screen gutter. */
export function Screen({ children, edges = ['top'], scroll = true }: ScreenProps) {
  return (
    <SafeAreaView edges={edges} style={styles.safe}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>{children}</View>
      )}
    </SafeAreaView>
  )
}

/** Overline + Playfair title, left-aligned, the way every screen opens. */
export function ScreenTitle({ overline, title, intro }: { overline?: string; title: string; intro?: string }) {
  return (
    <View style={styles.title}>
      {overline && <Text variant="overline" color="terracottaDeep">{overline}</Text>}
      <Text variant="display" accessibilityRole="header">{title}</Text>
      {intro && <Text variant="body" color="inkSoft" style={styles.intro}>{intro}</Text>}
    </View>
  )
}

/** Hairline rule in sand, the separator used instead of card containers. */
export function Rule() {
  return <View style={styles.rule} />
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[6], paddingBottom: space[10], gap: space[6] },
  title: { gap: space[2] },
  intro: { maxWidth: 520 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.rule },
})
