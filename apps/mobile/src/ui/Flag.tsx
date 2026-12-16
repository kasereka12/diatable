import type { ReactElement } from 'react'
import { View } from 'react-native'
import Svg, { Circle, ClipPath, Defs, G, Path, Polygon, Rect } from 'react-native-svg'
import { ORIGINS } from '@diatable/core'
import { useColors } from '@/theme'

/** Five-point star centred on (cx, cy), outer radius r, as polygon points. */
function star(cx: number, cy: number, r: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.42 : r
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

const v3 = (a: string, b: string, c: string) => [
  <Rect key="a" width={8} height={24} fill={a} />,
  <Rect key="b" x={8} width={8} height={24} fill={b} />,
  <Rect key="c" x={16} width={8} height={24} fill={c} />,
]
const h3 = (a: string, b: string, c: string) => [
  <Rect key="a" width={24} height={8} fill={a} />,
  <Rect key="b" y={8} width={24} height={8} fill={b} />,
  <Rect key="c" y={16} width={24} height={8} fill={c} />,
]

/**
 * Simplified national flags on a 24 x 24 grid, drawn (no emoji: emoji flags
 * render as letters on many Android phones). Keyed by ORIGINS code.
 */
const FLAGS: Record<string, () => ReactElement[]> = {
  SN: () => [...v3('#00853f', '#fdef42', '#e31b23'), <Polygon key="s" points={star(12, 12, 3.4)} fill="#00853f" />],
  CI: () => v3('#f77f00', '#ffffff', '#009e60'),
  CD: () => [
    <Rect key="bg" width={24} height={24} fill="#007fff" />,
    <Path key="y" d="M-2 22 22 -2 26 2 2 26z" fill="#f7d618" />,
    <Path key="r" d="M-1 23.5 23.5 -1 25 0.5 0.5 25z" fill="#ce1021" />,
    <Polygon key="s" points={star(6.5, 6.5, 3.4)} fill="#f7d618" />,
  ],
  CM: () => [...v3('#007a5e', '#ce1126', '#fcd116'), <Polygon key="s" points={star(12, 12, 3.4)} fill="#fcd116" />],
  NG: () => v3('#008751', '#ffffff', '#008751'),
  GH: () => [...h3('#ce1126', '#fcd116', '#006b3f'), <Polygon key="s" points={star(12, 12, 3.6)} fill="#000000" />],
  MA: () => [<Rect key="bg" width={24} height={24} fill="#c1272d" />, <Polygon key="s" points={star(12, 12.5, 6)} fill="none" stroke="#006233" strokeWidth={1.2} />],
  LB: () => [
    <Rect key="bg" width={24} height={24} fill="#ffffff" />,
    <Rect key="t" width={24} height={6} fill="#ed1c24" />,
    <Rect key="b" y={18} width={24} height={6} fill="#ed1c24" />,
    <Polygon key="c" points="12,7.5 16,15.5 8,15.5" fill="#00a651" />,
  ],
  SY: () => [...h3('#ce1126', '#ffffff', '#000000'), <Polygon key="s1" points={star(8.5, 12, 2.2)} fill="#007a3d" />, <Polygon key="s2" points={star(15.5, 12, 2.2)} fill="#007a3d" />],
  TR: () => [
    <Rect key="bg" width={24} height={24} fill="#e30a17" />,
    <Circle key="o" cx={10} cy={12} r={5.5} fill="#ffffff" />,
    <Circle key="i" cx={11.4} cy={12} r={4.4} fill="#e30a17" />,
    <Polygon key="s" points={star(16.2, 12, 2.4)} fill="#ffffff" />,
  ],
  IN: () => [...h3('#ff9933', '#ffffff', '#138808'), <Circle key="wheel" cx={12} cy={12} r={2.6} fill="none" stroke="#000080" strokeWidth={0.9} />],
  CN: () => [<Rect key="bg" width={24} height={24} fill="#de2910" />, <Polygon key="s" points={star(8, 8, 4)} fill="#ffde00" />],
  IT: () => v3('#009246', '#ffffff', '#ce2b37'),
  FR: () => v3('#0055a4', '#ffffff', '#ef4135'),
  BR: () => [
    <Rect key="bg" width={24} height={24} fill="#009c3b" />,
    <Polygon key="d" points="12,4 21,12 12,20 3,12" fill="#ffdf00" />,
    <Circle key="c" cx={12} cy={12} r={4} fill="#002776" />,
  ],
}

/** Flag code for a restaurants.cuisine value (e.g. "senegalaise" -> "SN"). */
export function flagCodeForCuisine(cuisine: string | null | undefined): string | null {
  if (!cuisine) return null
  return ORIGINS.find(o => o.cuisine === cuisine)?.code ?? null
}

export function hasFlag(code: string | null | undefined): code is string {
  return !!code && code in FLAGS
}

/** A round flag with a hairline ring, decorative (the label next to it names the country). */
export function Flag({ code, size = 56 }: { code: string; size?: number }) {
  const colors = useColors()
  const draw = FLAGS[code]
  if (!draw) return null
  const id = `flag-${code}`
  return (
    <View accessible={false} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 24 24">
        <Defs>
          <ClipPath id={id}>
            <Circle cx={12} cy={12} r={12} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${id})`}>{draw()}</G>
      </Svg>
    </View>
  )
}
