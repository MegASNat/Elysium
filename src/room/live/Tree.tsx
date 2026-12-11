import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TREES } from '../../state/catalog'
import { TREE_STAGES } from '../../state/stats'
import type { TreeId } from '../../state/types'
import { LAYOUT } from './layout'

/**
 * Her potted tree by the window. Stage 0 is a sapling; each week with 3+
 * brave starts adds a stage (up to 6). It never shrinks or wilts.
 */
export function Tree({ kind, stage }: { kind: TreeId; stage: number }) {
  const t = TREES.find((x) => x.id === kind)!
  const crown = useRef<THREE.Group>(null)
  const k = stage / TREE_STAGES // 0..1
  const trunkH = 0.35 + k * 0.75
  const crownR = 0.16 + k * 0.28

  // Leaf clusters on a rough sphere; more and bigger as it grows.
  const clusters = useMemo(() => {
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const n = 5 + stage * 3
    return Array.from({ length: n }, () => {
      const a = rand() * Math.PI * 2
      const e = (rand() - 0.3) * 1.2
      const r = crownR * (0.55 + rand() * 0.45)
      return {
        p: [Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r * 0.8, Math.sin(a) * Math.cos(e) * r] as [number, number, number],
        s: crownR * (0.42 + rand() * 0.25),
        shade: rand(),
      }
    })
  }, [stage, crownR])
  const accents = useMemo(() => (stage >= 2 ? clusters.filter((_, i) => i % 2 === 0).slice(0, 3 + stage * 2) : []), [clusters, stage])

  useFrame(({ clock }) => {
    if (crown.current) crown.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.015
  })

  const leaf = new THREE.Color(t.leaf)
  return (
    <group position={LAYOUT.tree.pos}>
      {/* pot */}
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.15, 0.34, 28]} />
        <meshStandardMaterial color="#c47a55" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.345, 0]}>
        <cylinderGeometry args={[0.215, 0.215, 0.04, 28]} />
        <meshStandardMaterial color="#b56c49" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.01, 24]} />
        <meshStandardMaterial color="#3b2a1e" roughness={1} />
      </mesh>
      {/* trunk */}
      <mesh position={[0, 0.34 + trunkH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.018 + k * 0.012, 0.03 + k * 0.025, trunkH, 10]} />
        <meshStandardMaterial color="#7a5a3e" roughness={0.9} />
      </mesh>
      <group ref={crown} position={[0, 0.34 + trunkH, 0]}>
        {clusters.map((c, i) => (
          <mesh key={i} position={c.p} castShadow>
            <icosahedronGeometry args={[c.s, 1]} />
            <meshStandardMaterial color={leaf.clone().offsetHSL(0, 0, (c.shade - 0.5) * 0.08)} roughness={0.7} flatShading />
          </mesh>
        ))}
        {accents.map((c, i) => (
          <mesh key={`a${i}`} position={[c.p[0] * 1.25, c.p[1] * 1.2, c.p[2] * 1.25]}>
            <sphereGeometry args={[kind === 'blossom' ? 0.035 : kind === 'lemon' ? 0.03 : 0.018, 10, 10]} />
            <meshStandardMaterial color={t.accent} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
