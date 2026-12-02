import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'
import { makeStyles, layout, space } from '@/theme'
import { BrandLogo } from './BrandLogo'
import { Text } from './Text'

export interface ScreenProps {
  children: ReactNode
  /** Safe-area edges to pad. Tab screens leave the bottom to the tab bar. */
  edges?: Edge[]
  scroll?: boolean
}

/** White background + safe area + screen gutter. */
export function Screen({ children, edges = ['top'], scroll = true }: ScreenProps) {
  const styles = useStyles()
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

/** Small muted label + large bold title, left-aligned: how every screen opens. */
export function ScreenTitle({ overline, logo, title, intro }: { overline?: string; logo?: boolean; title: string; intro?: string }) {
  const styles = useStyles()
  return (
    <View style={styles.title}>
      {logo && <View style={styles.logo}><BrandLogo height={64} /></View>}
      {overline && <Text variant="meta" color="inkMuted">{overline}</Text>}
      <Text variant="display" accessibilityRole="header">{title}</Text>
      {intro && <Text variant="body" color="inkSecondary" style={styles.intro}>{intro}</Text>}
    </View>
  )
}

/** Hairline separator. */
export function Rule() {
  const styles = useStyles()
  return <View style={styles.rule} />
}

const useStyles = makeStyles(colors => ({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: { paddingHorizontal: layout.gutter, paddingTop: space[5], paddingBottom: space[10], gap: space[5] },
  title: { gap: space[1] },
  intro: { maxWidth: 520, marginTop: space[1] },
  logo: { marginBottom: space[4] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
}))
