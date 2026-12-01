import { StyleSheet, View } from 'react-native'
import { space } from '@/theme'
import { Icon } from './Icon'
import type { LucideIcon } from './icons'
import { Rule } from './Screen'
import { Text } from './Text'

export interface InfoRow {
  icon: LucideIcon
  title: string
  body?: string
}

/**
 * A list of icon + text rows separated by sand hairlines, like the lines of a
 * menu. Used by the placeholder screens to say what each screen will hold.
 */
export function InfoRows({ rows }: { rows: InfoRow[] }) {
  return (
    <View>
      <Rule />
      {rows.map(row => (
        <View key={row.title}>
          <View style={styles.row}>
            <View style={styles.icon}><Icon icon={row.icon} color="terracotta" /></View>
            <View style={styles.text}>
              <Text variant="bodyStrong">{row.title}</Text>
              {row.body && <Text variant="meta" color="inkMuted">{row.body}</Text>}
            </View>
          </View>
          <Rule />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[4], paddingVertical: space[4], alignItems: 'flex-start' },
  icon: { paddingTop: 1 },
  text: { flex: 1, gap: space[1] },
})
