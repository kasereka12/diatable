import { StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import { colors, fonts, motion, radii } from '@/theme'
import { Text } from '@/ui/Text'
import WOOD from '../../../assets/wood-dark.jpg'

export interface RestaurantImageProps {
  uri: string | null
  name: string
  /** width / height */
  aspectRatio: number
  closed?: boolean
  closedLabel?: string
  /** Initial size for the no-photo fallback. */
  monogramSize?: number
}

/**
 * Restaurant photo (§3.6): rounded, straight on the paper, disk-cached,
 * 180 ms fade, recessed-paper placeholder. No photo: the dark wood with the
 * restaurant's initial in Playfair, never a colour gradient or stock icon.
 * Closed: a night scrim and a "Closed" label.
 */
export function RestaurantImage({ uri, name, aspectRatio, closed, closedLabel, monogramSize = 44 }: RestaurantImageProps) {
  const initial = name.trim().charAt(0).toUpperCase()
  return (
    <View style={[styles.frame, { aspectRatio }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={motion.imageFade}
          cachePolicy="disk"
          recyclingKey={uri}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <>
          <Image source={WOOD} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={styles.monogramWrap}>
            <Text style={[styles.monogram, { fontSize: monogramSize, lineHeight: monogramSize * 1.15 }]}>{initial}</Text>
          </View>
        </>
      )}
      {closed && (
        <View style={styles.closedScrim}>
          <View style={styles.closedPill}>
            <Text variant="caption" color="onDark">{closedLabel}</Text>
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.paperSunken,
  },
  monogramWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  monogram: { fontFamily: fonts.serifBold, color: colors.onDark },
  closedScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 17, 26, 0.45)', // night at 45 %
    alignItems: 'center',
    justifyContent: 'center',
  },
  closedPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(18, 17, 26, 0.55)',
  },
})
