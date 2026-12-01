import { useEffect, useState } from 'react'
import { Animated, Easing, StyleSheet } from 'react-native'
import { useColors } from '@/theme'
import { BrandLogo } from './BrandLogo'
import { useReducedMotion } from './motion'

const MIN_VISIBLE_MS = 700

/**
 * In-app launch screen: the DiaTable logo on the theme background, shown
 * while fonts and the stored session load (and at least 700 ms so it does
 * not just flash), then faded out over the app. It also covers Expo Go,
 * where the native splash is Expo's own.
 */
export function LaunchScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const colors = useColors()
  const reduced = useReducedMotion()
  const [opacity] = useState(() => new Animated.Value(1))
  const [scale] = useState(() => new Animated.Value(0.94))
  const [minElapsed, setMinElapsed] = useState(false)

  useEffect(() => {
    const id = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS)
    if (!reduced) Animated.timing(scale, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
    return () => clearTimeout(id)
  }, [scale, reduced])

  useEffect(() => {
    if (!ready || !minElapsed) return
    Animated.timing(opacity, { toValue: 0, duration: reduced ? 0 : 260, easing: Easing.in(Easing.quad), useNativeDriver: true })
      .start(() => onDone())
  }, [ready, minElapsed, opacity, reduced, onDone])

  return (
    <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: colors.background, opacity }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <BrandLogo height={150} />
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
})
