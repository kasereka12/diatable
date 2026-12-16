import { useMemo } from 'react'
import { Platform, StyleSheet, type ColorValue } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { fonts, icons, useColors, useTheme } from '@/theme'
import type { LucideIcon } from './icons'

/** Floating tab bar: height of the pill and its gap to the screen edges. */
const BAR_HEIGHT = 64
const BAR_MARGIN = 14

/**
 * The navigator handles the bottom safe area itself (the pill floats above
 * the system bar): pass as `safeAreaInsets` on <Tabs>.
 */
export const TAB_SAFE_AREA = { bottom: 0 }

/**
 * Tab bar: a floating rounded pill (like Instagram or Facebook) above the
 * system bar, with a soft shadow; the active tab (filled icon and label) in
 * the DiaTable accent, inactive ones outlined in muted grey. Follows light / dark.
 */
export function useTabScreenOptions() {
  const colors = useColors()
  const { scheme } = useTheme()
  const insets = useSafeAreaInsets()
  const bottom = Math.max(insets.bottom, 8) + 6
  return useMemo(() => ({
    headerShown: false,
    // Switching tabs slides the content slightly instead of a hard cut.
    animation: 'shift' as const,
    tabBarActiveTintColor: colors.accent,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarStyle: {
      height: BAR_HEIGHT,
      marginHorizontal: BAR_MARGIN,
      marginBottom: bottom,
      paddingTop: 6,
      paddingBottom: 8,
      borderRadius: BAR_HEIGHT / 2,
      backgroundColor: scheme === 'dark' ? colors.surface : colors.background,
      // Hairline all around instead of only on top: the pill keeps its edge on any background.
      borderTopWidth: StyleSheet.hairlineWidth,
      borderWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line,
      borderColor: colors.line,
      ...Platform.select({
        android: { elevation: 10 },
        default: { shadowColor: '#000', shadowOpacity: scheme === 'dark' ? 0.4 : 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
      }),
    },
    tabBarItemStyle: { borderRadius: BAR_HEIGHT / 2 },
    // 12 pt (the type scale's floor), not scaled with the system text size:
    // the pill has a fixed height and larger labels overflowed it. The
    // icons carry the meaning; screens themselves scale.
    tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
    tabBarAllowFontScaling: false,
    sceneStyle: { backgroundColor: colors.background },
  }), [colors, scheme, bottom])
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
