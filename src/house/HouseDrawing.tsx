import { motion } from 'motion/react'

/**
 * A tiny storybook house: triangle roof, chimney, door, one window per room.
 * Pure SVG so it stays crisp at any size. `rooms` widens the house.
 */
type Props = { rooms: number; open: boolean }

export function HouseDrawing({ rooms, open }: Props) {
  const bodyW = 150 + 70 * (rooms - 1)
  const W = bodyW + 60
  const cx = W / 2
  const bodyX = 30
  const bodyY = 120
  const bodyH = 120
  const doorW = 40
  const doorH = 66
  const doorX = cx - doorW / 2
  const doorY = bodyY + bodyH - doorH

  // Windows: spread evenly on both sides of the door.
  const windows = Array.from({ length: rooms }, (_, i) => {
    const left = i % 2 === 0
    const k = Math.floor(i / 2)
    const offset = 30 + doorW / 2 + 18 + k * 70
    return { x: left ? cx - offset - 14 : cx + offset - 14 }
  })

  return (
    <svg viewBox={`0 0 ${W} 260`} className="house-svg" role="img" aria-label={`Your house with ${rooms} room${rooms > 1 ? 's' : ''}`}>
      <defs>
        <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e98aa6" />
          <stop offset="1" stopColor="#d86f8f" />
        </linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf6" />
          <stop offset="1" stopColor="#fbeee6" />
        </linearGradient>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor="#ffd98a" />
        </radialGradient>
      </defs>

      {/* soft ground shadow */}
      <ellipse cx={cx} cy={bodyY + bodyH + 8} rx={bodyW / 2 + 30} ry="10" fill="#e9a3b8" opacity="0.35" />

      {/* chimney */}
      <rect x={bodyX + bodyW - 46} y="58" width="20" height="44" rx="3" fill="#c9667f" />

      {/* body */}
      <rect x={bodyX} y={bodyY} width={bodyW} height={bodyH} rx="10" fill="url(#wall)" stroke="#d98ba2" strokeWidth="2.5" />

      {/* roof: a soft triangle */}
      <path
        d={`M ${bodyX - 18} ${bodyY + 6} L ${cx} 34 L ${bodyX + bodyW + 18} ${bodyY + 6} Z`}
        fill="url(#roof)"
        stroke="#c65f80"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* round attic window */}
      <circle cx={cx} cy="88" r="11" fill="url(#glow)" stroke="#c65f80" strokeWidth="2" />

      {/* windows, one per room, glowing warm */}
      {windows.map((w, i) => (
        <g key={i}>
          <rect x={w.x} y={bodyY + 26} width="28" height="30" rx="5" fill="url(#glow)" stroke="#d98ba2" strokeWidth="2" />
          <path d={`M ${w.x + 14} ${bodyY + 26} V ${bodyY + 56} M ${w.x} ${bodyY + 41} H ${w.x + 28}`} stroke="#d98ba2" strokeWidth="1.6" />
        </g>
      ))}

      {/* doorway (warm light behind the door) */}
      <rect x={doorX} y={doorY} width={doorW} height={doorH} rx="18" fill="url(#glow)" />
      {/* the door slides open to show the warm light inside */}
      <motion.rect
        x={doorX}
        y={doorY}
        height={doorH}
        rx="18"
        fill="#9fc6e6"
        stroke="#6f9cc4"
        strokeWidth="2"
        initial={false}
        animate={{ width: open ? 10 : doorW }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.circle
        cx={doorX + doorW - 10}
        cy={doorY + doorH / 2 + 4}
        r="3"
        fill="#f7d37a"
        animate={{ opacity: open ? 0 : 1 }}
      />
      {/* little path */}
      <path d={`M ${cx - 14} ${bodyY + bodyH} Q ${cx} ${bodyY + bodyH + 14} ${cx - 6} 258 L ${cx + 22} 258 Q ${cx + 10} ${bodyY + bodyH + 14} ${cx + 14} ${bodyY + bodyH} Z`} fill="#f6d3dd" />
    </svg>
  )
}
