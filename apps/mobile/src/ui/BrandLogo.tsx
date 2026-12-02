import { Image } from 'expo-image'
import logo from '../../assets/logo.png'
import logoWhite from '../../assets/logo-white.png'

/**
 * The DiaTable logo (bowls + "dia table" lettering), from the website's
 * logo.png. `white`: the same logo in white, for the orange launch screen.
 */
export function BrandLogo({ height = 56, white = false }: { height?: number; white?: boolean }) {
  // Source is 470 × 600.
  return (
    <Image
      source={white ? logoWhite : logo}
      style={{ height, width: (height * 470) / 600 }}
      contentFit="contain"
      accessibilityRole="image"
      accessibilityLabel="DiaTable"
    />
  )
}
