import { ActivityIndicator, View } from 'react-native'
import { useColors } from '@/theme'

/** A space still loading its first data: a spinner, never a blank page. */
export function ScreenLoading() {
  const colors = useColors()
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  )
}
