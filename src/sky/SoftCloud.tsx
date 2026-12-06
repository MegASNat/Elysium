import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getCloudPuffTexture } from './cloudTexture'

export type SoftCloudProps = {
  /** Starting position in the scene. */
  position: [number, number, number]
  /** Overall size multiplier. */
  scale?: number
  /** Horizontal drift in world units per second. */
  speed?: number
  /** Number of overlapping puffs; more puffs = fluffier. */
  puffs?: number
  /** Max opacity of each puff. Lower = more see-through and dreamy. */
  opacity?: number
  /** Seed so each cloud has its own stable shape. */
  seed?: number
  /** Wrap the cloud back to the left edge after it passes this x. */
  wrapX?: number
  /** When true the cloud stays still (reduced motion). */
  still?: boolean
  /** Tint of the puffs. White for the blue sky, blush for the pink house sky. */
  color?: string
}

// Small deterministic random so clouds don't change shape on re-render.
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function SoftCloud({
  position,
  scale = 1,
  speed = 0.25,
  puffs = 9,
  opacity = 0.75,
  seed = 1,
  wrapX = 34,
  still = false,
  color = '#ffffff',
}: SoftCloudProps) {
  const group = useRef<THREE.Group>(null)
  const texture = getCloudPuffTexture()

  // Lay puffs out in a flattened, slightly lumpy ellipse: wide and soft on the
  // bottom, rounder on top, like a calm fair-weather cloud.
  const layout = useMemo(() => {
    const rand = mulberry32(seed)
    return Array.from({ length: puffs }, (_, i) => {
      const t = puffs === 1 ? 0.5 : i / (puffs - 1)
      const x = (t - 0.5) * 6 + (rand() - 0.5) * 1.2
      const hump = Math.sin(t * Math.PI) // taller in the middle
      const y = hump * 1.1 + (rand() - 0.5) * 0.6
      const z = (rand() - 0.5) * 0.8
      const s = 2.4 + hump * 2.2 + rand() * 1.0
      const o = opacity * (0.55 + rand() * 0.45)
      return { x, y, z, s, o }
    })
  }, [puffs, seed, opacity])

  const bobOffset = useMemo(() => mulberry32(seed + 99)() * Math.PI * 2, [seed])

  useFrame((state, delta) => {
    const g = group.current
    if (!g || still) return
    g.position.x += speed * delta
    if (g.position.x > wrapX) g.position.x = -wrapX
    // Very slow breathing bob. Calm, never bouncy.
    g.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.12 + bobOffset) * 0.25
  })

  return (
    <group ref={group} position={position} scale={scale}>
      {layout.map((p, i) => (
        <sprite key={i} position={[p.x, p.y, p.z]} scale={[p.s, p.s * 0.8, 1]}>
          <spriteMaterial
            map={texture}
            transparent
            opacity={p.o}
            depthWrite={false}
            color={color}
          />
        </sprite>
      ))}
    </group>
  )
}
