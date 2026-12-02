import { useEffect, useState } from 'react'
import { Animated, Easing, StyleSheet } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { BrandLogo } from './BrandLogo'
import { useReducedMotion } from './motion'

const MIN_VISIBLE_MS = 1800

/**
 * In-app launch screen: the white DiaTable logo on the brand orange (same as
 * the native splash, so there is no jump between the two), shown
 * while fonts and the stored session load (and at least 1.8 s so the brand
 * stays long enough to be seen), then faded out over the app. It also covers Expo Go,
 * where the native splash is Expo's own.
 */
export function LaunchScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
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
    <Animated.View pointerEvents="none" style={[styles.fill, { opacity }]}>
      <StatusBar style="light" />
      <Animated.View style={{ transform: [{ scale }] }}>
        <BrandLogo height={150} white />
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  // Brand orange in light and dark mode alike (app.json splash backgroundColor).
  fill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#c8481a' },
})
