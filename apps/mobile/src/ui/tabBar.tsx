import { useMemo } from 'react'
import { StyleSheet, type ColorValue } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { fonts, icons, useColors } from '@/theme'
import type { LucideIcon } from './icons'

/** Classic tab bar: height of the row above the bottom safe area. */
const BAR_HEIGHT = 58

/**
 * The bar pads the bottom safe area itself (see paddingBottom below): pass
 * as `safeAreaInsets` on <Tabs>.
 */
export const TAB_SAFE_AREA = { bottom: 0 }

/**
 * Tab bar of the vendor and driver spaces (the client space has its own,
 * ClientTabBar): a classic full-width bar with a hairline on top, like the
 * Uber Eats merchant app (validated 2026-12-16). Active tab in ink (filled
 * icon, bold label), inactive ones outlined in muted grey. Follows light / dark.
 */
export function useTabScreenOptions() {
  const colors = useColors()
  const insets = useSafeAreaInsets()
  const bottom = Math.max(insets.bottom, 6)
  return useMemo(() => ({
    headerShown: false,
    // Switching tabs slides the content slightly instead of a hard cut.
    animation: 'shift' as const,
    tabBarActiveTintColor: colors.ink,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarStyle: {
      height: BAR_HEIGHT + bottom,
      paddingTop: 6,
      paddingBottom: bottom,
      backgroundColor: colors.background,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line,
      elevation: 0,
    },
    // 12 pt (the type scale's floor), not scaled with the system text size:
    // the bar has a fixed height and larger labels overflowed it. The
    // icons carry the meaning; screens themselves scale.
    tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
    tabBarAllowFontScaling: false,
    sceneStyle: { backgroundColor: colors.background },
  }), [colors, bottom])
}

/**
 * tabBarIcon factory: the Lucide glyph in the tint the navigator passes.
 * Active tab: the glyph filled in ink, its inner lines
 * (door, face, receipt lines) drawn in the background colour so the shape
 * stays readable. Inactive: outline in muted grey.
 */
export function tabIcon(Glyph: LucideIcon) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    const colors = useColors()
    // The navigator passes the theme's hex tints (useTabScreenOptions), always strings.
    if (focused) return <Glyph size={icons.lg} color={colors.background} fill={color as string} strokeWidth={1.75} />
    return <Glyph size={icons.lg} color={color as string} strokeWidth={icons.strokeWidth} />
  }
  return TabIcon
}
