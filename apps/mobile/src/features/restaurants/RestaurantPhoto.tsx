import { StyleSheet, View, type ViewStyle } from 'react-native'
import { Image } from 'expo-image'
import { makeStyles, fonts, motion, radii } from '@/theme'
import { Text } from '@/ui/Text'

export interface RestaurantPhotoProps {
  uri: string | null
  name: string
  style: ViewStyle
  closed?: boolean
  closedLabel?: string
  /** Initial size for the no-photo fallback. */
  initialSize?: number
}

/**
 * Restaurant or dish photo: disk-cached, 180 ms fade, grey placeholder while
 * loading. No photo: the name's initial in the accent on the grey surface.
 * Closed: dark scrim with a "Closed" pill.
 */
export function RestaurantPhoto({ uri, name, style, closed, closedLabel, initialSize = 40 }: RestaurantPhotoProps) {
  const styles = useStyles()
  return (
    <View style={[styles.frame, style]}>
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
        <View style={styles.initialWrap}>
          <Text style={[styles.initial, { fontSize: initialSize, lineHeight: initialSize * 1.2 }]}>
            {name.trim().charAt(0).toUpperCase()}
          </Text>
        </View>
      )}
      {closed && (
        <View style={styles.scrim}>
          <View style={styles.closedPill}>
            <Text variant="label" color="onAccent">{closedLabel}</Text>
          </View>
        </View>
      )}
    </View>
  )
}

const useStyles = makeStyles(colors => ({
  frame: { overflow: 'hidden', backgroundColor: colors.surface, borderRadius: radii.lg },
  initialWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.extrabold, color: colors.accent },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center' },
  closedPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radii.pill, backgroundColor: 'rgba(0,0,0,0.55)' },
}))
