import type { ReactElement } from 'react'
import { ORIGINS } from '@diatable/core'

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
  <rect key="a" width={8} height={24} fill={a} />,
  <rect key="b" x={8} width={8} height={24} fill={b} />,
  <rect key="c" x={16} width={8} height={24} fill={c} />,
]
const h3 = (a: string, b: string, c: string) => [
  <rect key="a" width={24} height={8} fill={a} />,
  <rect key="b" y={8} width={24} height={8} fill={b} />,
  <rect key="c" y={16} width={24} height={8} fill={c} />,
]

/**
 * Simplified national flags on a 24 x 24 grid, the same drawings as the
 * mobile app (no emoji: emoji flags render as letters on Windows). Keyed by
 * ORIGINS code.
 */
const FLAGS: Record<string, () => ReactElement[]> = {
  SN: () => [...v3('#00853f', '#fdef42', '#e31b23'), <polygon key="s" points={star(12, 12, 3.4)} fill="#00853f" />],
  CI: () => v3('#f77f00', '#ffffff', '#009e60'),
  CD: () => [
    <rect key="bg" width={24} height={24} fill="#007fff" />,
    <path key="y" d="M-2 22 22 -2 26 2 2 26z" fill="#f7d618" />,
    <path key="r" d="M-1 23.5 23.5 -1 25 0.5 0.5 25z" fill="#ce1021" />,
    <polygon key="s" points={star(6.5, 6.5, 3.4)} fill="#f7d618" />,
  ],
  CM: () => [...v3('#007a5e', '#ce1126', '#fcd116'), <polygon key="s" points={star(12, 12, 3.4)} fill="#fcd116" />],
  NG: () => v3('#008751', '#ffffff', '#008751'),
  GH: () => [...h3('#ce1126', '#fcd116', '#006b3f'), <polygon key="s" points={star(12, 12, 3.6)} fill="#000000" />],
  MA: () => [<rect key="bg" width={24} height={24} fill="#c1272d" />, <polygon key="s" points={star(12, 12.5, 6)} fill="none" stroke="#006233" strokeWidth={1.2} />],
  LB: () => [
    <rect key="bg" width={24} height={24} fill="#ffffff" />,
    <rect key="t" width={24} height={6} fill="#ed1c24" />,
    <rect key="b" y={18} width={24} height={6} fill="#ed1c24" />,
    <polygon key="c" points="12,7.5 16,15.5 8,15.5" fill="#00a651" />,
  ],
  SY: () => [...h3('#ce1126', '#ffffff', '#000000'), <polygon key="s1" points={star(8.5, 12, 2.2)} fill="#007a3d" />, <polygon key="s2" points={star(15.5, 12, 2.2)} fill="#007a3d" />],
  TR: () => [
    <rect key="bg" width={24} height={24} fill="#e30a17" />,
    <circle key="o" cx={10} cy={12} r={5.5} fill="#ffffff" />,
    <circle key="i" cx={11.4} cy={12} r={4.4} fill="#e30a17" />,
    <polygon key="s" points={star(16.2, 12, 2.4)} fill="#ffffff" />,
  ],
  IN: () => [...h3('#ff9933', '#ffffff', '#138808'), <circle key="wheel" cx={12} cy={12} r={2.6} fill="none" stroke="#000080" strokeWidth={0.9} />],
  CN: () => [<rect key="bg" width={24} height={24} fill="#de2910" />, <polygon key="s" points={star(8, 8, 4)} fill="#ffde00" />],
  IT: () => v3('#009246', '#ffffff', '#ce2b37'),
  FR: () => v3('#0055a4', '#ffffff', '#ef4135'),
  BR: () => [
    <rect key="bg" width={24} height={24} fill="#009c3b" />,
    <polygon key="d" points="12,4 21,12 12,20 3,12" fill="#ffdf00" />,
    <circle key="c" cx={12} cy={12} r={4} fill="#002776" />,
  ],
}

/** Flag code for a restaurants.cuisine value (e.g. "senegalaise" -> "SN"), when we draw that flag. */
export function flagForCuisine(cuisine: string | null | undefined): string | null {
  if (!cuisine) return null
  const code = ORIGINS.find(o => o.cuisine === cuisine)?.code ?? null
  return code && code in FLAGS ? code : null
}

/**
 * A round flag, decorative (the text next to it names the country). `ring`
 * adds a white border and a soft shadow, for a flag laid over a photo.
 */
export default function Flag({ code, size = 20, ring = 0, className = '' }: { code: string; size?: number; ring?: number; className?: string }) {
  const draw = FLAGS[code]
  if (!draw) return null
  return (
    <span
      aria-hidden="true"
      className={`inline-flex flex-none overflow-hidden rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: ring ? `0 0 0 ${ring}px #fff, 0 4px 12px rgba(0,0,0,0.18)` : undefined,
        // An outline is painted over the drawing: a hairline edge for white stripes.
        outline: ring ? undefined : '1px solid rgba(0,0,0,0.1)',
        outlineOffset: -1,
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 24 24" style={{ display: 'block' }}>{draw()}</svg>
    </span>
  )
}
