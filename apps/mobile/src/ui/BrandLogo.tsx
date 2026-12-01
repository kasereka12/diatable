import { Image } from 'expo-image'
import logo from '../../assets/logo.png'

/** The DiaTable logo (bowls + "dia table" lettering), from the website's logo.png. */
export function BrandLogo({ height = 56 }: { height?: number }) {
  // Source is 470 × 600.
  return (
    <Image
      source={logo}
      style={{ height, width: (height * 470) / 600 }}
      contentFit="contain"
      accessibilityRole="image"
      accessibilityLabel="DiaTable"
    />
  )
}
