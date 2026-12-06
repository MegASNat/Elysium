import { motion } from 'motion/react'

/**
 * A watercolour-style storybook cottage, drawn in SVG: tiled terracotta hip
 * roof with a dormer and chimney, cream walls with bits of exposed brick,
 * a blue door, a shuttered window with a flower box, ivy and flower pots.
 *
 * The "watercolour" look comes from an SVG filter that slightly wobbles every
 * edge (feTurbulence + feDisplacementMap) and soft, semi-transparent fills.
 *
 * `rooms` adds one shuttered window per room and widens the house.
 * `open` slides the door aside to show the warm light inside.
 */
type Props = { rooms: number; open: boolean }

const C = {
  wall: '#f4e7d4',
  wallShade: '#e8d4bb',
  brick: '#c98b66',
  brickDark: '#a8623f',
  roof: '#d4956a',
  roofDark: '#b8764d',
  blue: '#a9c6d6',
  blueDark: '#7b9db1',
  pane: '#56627a',
  ivy: '#7f9a5a',
  ivyDark: '#5e7a45',
  pot: '#c47a55',
  flower: ['#d9606f', '#e88a8f', '#f2b6a6'],
  glow: '#ffd98a',
}

export function HouseDrawing({ rooms, open }: Props) {
  const extra = 80 * (rooms - 1)
  const W = 300 + extra
  const L = 40 // wall left
  const R = 260 + extra // wall right
  const top = 135
  const base = 250

  const windows = Array.from({ length: rooms }, (_, i) => 168 + i * 80)

  return (
    <svg
      viewBox={`0 0 ${W} 290`}
      className="house-svg"
      role="img"
      aria-label={`Your cottage with ${rooms} room${rooms > 1 ? 's' : ''}`}
    >
      <defs>
        <filter id="wc" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <pattern id="tiles" width="20" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 5 H20 M0 10 H20 M0 0 V5 M10 5 V10" stroke={C.brickDark} strokeWidth="0.9" opacity="0.45" fill="none" />
        </pattern>
        <pattern id="bricks" width="14" height="7" patternUnits="userSpaceOnUse">
          <rect width="14" height="7" fill={C.brick} />
          <path d="M0 3.5 H14 M0 7 H14 M0 0 V3.5 M7 3.5 V7" stroke="#f1dccb" strokeWidth="0.9" fill="none" />
        </pattern>
        <linearGradient id="roofG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfa377" />
          <stop offset="1" stopColor={C.roof} />
        </linearGradient>
        <linearGradient id="wallG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf1e2" />
          <stop offset="1" stopColor={C.wall} />
        </linearGradient>
        <radialGradient id="glowG" cx="0.5" cy="0.6" r="0.6">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor={C.glow} />
        </radialGradient>
      </defs>

      <g filter="url(#wc)">
        {/* soft grass and shadow */}
        <ellipse cx={W / 2} cy={base + 6} rx={W / 2 - 10} ry="12" fill="#9db57e" opacity="0.35" />

        {/* bushes behind the right corner */}
        {[
          [R + 4, 205, 26],
          [R + 18, 228, 24],
          [R - 6, 236, 20],
          [R + 10, 182, 18],
        ].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? C.ivyDark : C.ivy} opacity="0.85" />
        ))}

        {/* chimney (behind roof) */}
        <rect x="74" y="44" width="20" height="48" fill="url(#bricks)" stroke={C.brickDark} strokeWidth="1.2" />
        <rect x="71" y="40" width="26" height="6" fill={C.brickDark} />

        {/* walls */}
        <rect x={L} y={top} width={R - L} height={base - top} fill="url(#wallG)" stroke="#c9ab8c" strokeWidth="1.2" />
        {/* soft shadow under the eaves */}
        <rect x={L} y={top} width={R - L} height="14" fill={C.wallShade} opacity="0.7" />
        {/* brick quoins on the right corner */}
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={R - (i % 2 ? 14 : 20)} y={top + 16 + i * 12} width={i % 2 ? 14 : 20} height="10" fill={C.brick} opacity="0.8" />
        ))}
        {/* exposed brick patches */}
        <rect x={R - 110 - extra / 2} y="226" width="64" height="22" fill="url(#bricks)" opacity="0.75" />
        <rect x={L + 2} y="178" width="20" height="28" fill="url(#bricks)" opacity="0.6" />

        {/* roof: hip roof with tile lines */}
        <path d={`M ${L - 18} ${top + 4} L ${L + 34} 66 L ${R - 34} 66 L ${R + 18} ${top + 4} Z`} fill="url(#roofG)" stroke={C.roofDark} strokeWidth="1.5" strokeLinejoin="round" />
        <path d={`M ${L - 18} ${top + 4} L ${L + 34} 66 L ${R - 34} 66 L ${R + 18} ${top + 4} Z`} fill="url(#tiles)" />
        <path d={`M ${L - 20} ${top + 4} H ${R + 20}`} stroke={C.roofDark} strokeWidth="4" strokeLinecap="round" />

        {/* dormer */}
        <g transform={`translate(${W / 2 - 150}, 0)`}>
          <rect x="128" y="84" width="44" height="30" fill={C.wall} stroke="#c9ab8c" strokeWidth="1" />
          <path d="M 120 88 L 150 64 L 180 88 Z" fill="url(#roofG)" stroke={C.roofDark} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M 120 88 L 150 64 L 180 88 Z" fill="url(#tiles)" />
          <rect x="137" y="92" width="26" height="16" fill={C.pane} stroke={C.blueDark} strokeWidth="2.5" />
          <path d="M 150 92 V 108" stroke={C.blueDark} strokeWidth="2" />
        </g>

        {/* downspout */}
        <path d={`M ${L - 8} ${top + 6} q 0 8 6 10 V ${base - 2}`} stroke="#7d8790" strokeWidth="3.5" fill="none" strokeLinecap="round" />

        {/* door: warm light behind, blue door slides aside when open */}
        <rect x="74" y="170" width="40" height={base - 170} fill="url(#glowG)" />
        <motion.g initial={false} animate={{ x: open ? -30 : 0, scaleX: open ? 0.25 : 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} style={{ originX: '74px' }}>
          <rect x="74" y="170" width="40" height={base - 170} fill={C.blue} stroke={C.blueDark} strokeWidth="2" />
          {[0, 1].map((r) =>
            [0, 1].map((c) => <rect key={`${r}${c}`} x={80 + c * 15} y={177 + r * 15} width="12" height="12" fill={C.pane} />),
          )}
          <rect x="80" y="210" width="28" height="32" fill="none" stroke={C.blueDark} strokeWidth="1.5" />
          <circle cx="106" cy="214" r="2" fill="#e9c46a" />
        </motion.g>
        <rect x="70" y={base - 2} width="48" height="6" fill="#d7c3a8" />

        {/* shuttered windows with flower boxes, one per room */}
        {windows.map((x, i) => (
          <g key={i}>
            <rect x={x - 17} y="158" width="15" height="46" fill={C.blue} stroke={C.blueDark} strokeWidth="1.2" />
            <rect x={x + 44} y="158" width="15" height="46" fill={C.blue} stroke={C.blueDark} strokeWidth="1.2" />
            {[0, 1, 2, 3, 4].map((k) => (
              <g key={k} stroke={C.blueDark} strokeWidth="0.8">
                <path d={`M ${x - 15} ${164 + k * 8} H ${x - 4}`} />
                <path d={`M ${x + 46} ${164 + k * 8} H ${x + 57}`} />
              </g>
            ))}
            <rect x={x} y="158" width="42" height="44" fill={open && i === 0 ? 'url(#glowG)' : C.pane} stroke="#eef4f7" strokeWidth="3" />
            <path d={`M ${x + 21} 158 V 202 M ${x} 180 H ${x + 42}`} stroke="#eef4f7" strokeWidth="2.2" />
            <rect x={x - 4} y="204" width="50" height="9" fill={C.pot} />
            {Array.from({ length: 9 }, (_, k) => (
              <circle key={k} cx={x + k * 5.5} cy={200 + (k % 2) * 3} r="3.4" fill={k % 3 === 1 ? C.ivy : C.flower[k % 3]} />
            ))}
          </g>
        ))}

        {/* ivy along the left eave and down the wall */}
        {Array.from({ length: 34 }, (_, i) => {
          const t = i / 33
          const x = t < 0.55 ? L - 6 + t * 230 : L - 6 + (1 - (t - 0.55) / 0.45) * 0 + Math.sin(i) * 4
          const y = t < 0.55 ? top + 8 + Math.sin(i * 1.7) * 5 : top + 10 + ((t - 0.55) / 0.45) * 90
          return <ellipse key={i} cx={x} cy={y} rx="6" ry="4.5" fill={i % 3 ? C.ivy : C.ivyDark} opacity="0.9" transform={`rotate(${i * 37} ${x} ${y})`} />
        })}

        {/* flower pots */}
        {[
          [52, 236, 1.1],
          [134, 240, 1],
          [64, 244, 0.85],
        ].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M -11 -10 L 11 -10 L 8 10 L -8 10 Z" fill={C.pot} stroke={C.brickDark} strokeWidth="1" />
            {Array.from({ length: 7 }, (_, k) => (
              <circle key={k} cx={-8 + (k % 4) * 5.5} cy={-14 - Math.floor(k / 4) * 6 - (k % 2) * 2} r="3.6" fill={k % 2 ? C.flower[(k + i) % 3] : C.ivy} />
            ))}
          </g>
        ))}
      </g>
    </svg>
  )
}
