import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'

/**
 * Content that arrives instead of popping in: a short rise and fade (260 ms),
 * staggered by `index` for lists (capped, so long lists don't wait), and a
 * smooth reflow when siblings appear or leave. Reanimated follows the
 * system's "reduce motion" setting.
 */
export function Reveal({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(260).delay(Math.min(index, 6) * 45)}
      layout={LinearTransition.duration(220)}
      style={style}
    >
      {children}
    </Animated.View>
  )
}
