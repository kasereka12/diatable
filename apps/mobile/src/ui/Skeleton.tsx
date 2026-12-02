import { useEffect, useState } from 'react'
import { Animated, Easing, type DimensionValue, type ViewStyle } from 'react-native'
import { motion, radii, useColors } from '@/theme'
import { useReducedMotion } from './motion'

/**
 * Calm opacity pulse on recessed background (§3.8): no shimmer sweep. Static when
 * reduced motion is on.
 */
export function useSkeletonPulse() {
  const reduced = useReducedMotion()
  const [opacity] = useState(() => new Animated.Value(1))

  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.75)
      return
    }
    const half = motion.skeletonPulse / 2
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: half, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [opacity, reduced])

  return opacity
}

export interface SkeletonBlockProps {
  width?: DimensionValue
  height: number
  radius?: number
  opacity: Animated.Value
  style?: ViewStyle
}

/** One placeholder shape. Share one pulse (useSkeletonPulse) across a whole skeleton screen. */
export function SkeletonBlock({ width = '100%', height, radius = radii.xs, opacity, style }: SkeletonBlockProps) {
  const colors = useColors()
  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.surface, opacity }, style]}
    />
  )
}

/**
 * True once `active` has stayed true for `delay` ms: skeletons only show for
 * loads longer than 300 ms (§3.9), so fast responses never flash.
 */
export function useDelayedFlag(active: boolean, delay: number = motion.skeletonDelay): boolean {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!active) return
    const id = setTimeout(() => setShown(true), delay)
    return () => {
      clearTimeout(id)
      setShown(false)
    }
  }, [active, delay])
  return active && shown
}
