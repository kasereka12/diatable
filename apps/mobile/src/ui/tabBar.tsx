import { useMemo } from 'react'
import { StyleSheet, type ColorValue } from 'react-native'
import { fonts, icons, useColors } from '@/theme'
import type { LucideIcon } from './icons'

/**
 * Tab bar (Net): background colour, hairline on top, the active tab (filled
 * icon and label) in the DiaTable accent, inactive ones outlined in muted grey. No system
 * blue, no shadow. Follows light / dark.
 */
export function useTabScreenOptions() {
  const colors = useColors()
  return useMemo(() => ({
    headerShown: false,
    // Switching tabs slides the content slightly instead of a hard cut.
    animation: 'shift' as const,
    tabBarActiveTintColor: colors.accent,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarStyle: {
      backgroundColor: colors.background,
      borderTopColor: colors.line,
      borderTopWidth: StyleSheet.hairlineWidth,
      elevation: 0,
      shadowOpacity: 0,
    },
    tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
    sceneStyle: { backgroundColor: colors.background },
  }), [colors])
}

/**
 * tabBarIcon factory: the Lucide glyph in the tint the navigator passes.
 * Active tab: the glyph filled with the DiaTable accent, its inner lines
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
