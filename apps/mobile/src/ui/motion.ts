import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, Easing } from 'react-native'
import { motion } from '@/theme'

/** True when the user asked the OS to reduce motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    let mounted = true
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value) })
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => { mounted = false; sub.remove() }
  }, [])
  return reduced
}

/**
 * Press feedback (§3.8): scale 0.98 + opacity 0.9 over 120 ms, ease-out,
 * no bounce. Disabled when reduced motion is on.
 */
export function usePressFeedback() {
  const reduced = useReducedMotion()
  // A stable Animated.Value, created once (not read from a ref during render).
  const [progress] = useState(() => new Animated.Value(0))

  const animateTo = (toValue: number) => {
    if (reduced) return
    Animated.timing(progress, {
      toValue,
      duration: motion.fast,
      easing: toValue === 1 ? Easing.out(Easing.quad) : Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start()
  }

  return {
    onPressIn: () => animateTo(1),
    onPressOut: () => animateTo(0),
    style: {
      transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, motion.pressScale] }) }],
      opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }),
    },
  }
}
