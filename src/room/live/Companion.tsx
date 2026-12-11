import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { COMPANIONS } from '../../state/catalog'
import type { CompanionId } from '../../state/types'
import { LAYOUT } from './layout'

/**
 * The companion on the sofa. Asleep (curled, breathing) during focus; at
 * break time it wakes and does a long, slow stretch. Original shapes only.
 */
const lerp = THREE.MathUtils.lerp

export function Companion({ kind, awake, still }: { kind: CompanionId; awake: boolean; still: boolean }) {
  const c = COMPANIONS.find((x) => x.id === kind)!
  const body = useRef<THREE.Mesh>(null)
  const head = useRef<THREE.Group>(null)
  const legs = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Mesh>(null)
  const t = useRef(awake ? 1 : 0)

  useFrame(({ clock }, dt) => {
    const target = awake ? 1 : 0
    t.current = still ? target : THREE.MathUtils.damp(t.current, target, 1.6, dt)
    const k = t.current
    const time = clock.elapsedTime
    // stretch: front low, back high, then settle into sitting tall
    const stretch = awake && !still ? Math.max(0, Math.sin(time * 0.7)) * 0.6 : 0
    const breathe = still ? 0 : Math.sin(time * 1.6) * 0.03 * (1 - k)
    if (body.current) {
      body.current.scale.set(lerp(1.05, 0.9, k) + breathe, lerp(0.62, 0.85, k) + breathe, lerp(1.0, 1.3, k) + stretch * 0.25)
      body.current.position.y = lerp(0.075, 0.13, k)
      body.current.rotation.x = lerp(0, -0.25 + stretch * 0.35, k)
    }
    if (head.current) {
      head.current.position.set(lerp(0.09, 0, k), lerp(0.07, 0.25 - stretch * 0.1, k), lerp(0.07, 0.15 + stretch * 0.04, k))
      head.current.rotation.set(lerp(0.4, -0.15 - stretch * 0.3, k), lerp(-0.9, 0, k), 0)
    }
    if (legs.current) legs.current.scale.y = Math.max(0.001, k)
    if (tail.current) tail.current.rotation.z = lerp(1.2, 0.2 + Math.sin(time * 2) * 0.3, k)
  })

  const fur = <meshStandardMaterial color={c.fur} roughness={0.95} />
  const belly = <meshStandardMaterial color={c.belly} roughness={0.95} />
  const dark = <meshStandardMaterial color="#3a2a24" roughness={0.6} />

  return (
    <group position={[LAYOUT.sofa.pos[0], LAYOUT.sofa.seatY, LAYOUT.sofa.pos[2]]} rotation={[0, LAYOUT.sofa.rotY, 0]}>
      <group position={[0, 0, 0.04]} scale={kind === 'dog' ? 1.15 : 1}>
        <mesh ref={body} castShadow>
          <sphereGeometry args={[0.13, 20, 16]} />
          {fur}
        </mesh>
        <group ref={head}>
          <mesh castShadow>
            <sphereGeometry args={[0.075, 18, 14]} />
            {fur}
          </mesh>
          <mesh position={[0, -0.02, 0.055]} scale={[1, 0.75, 0.8]}>
            <sphereGeometry args={[0.035, 12, 10]} />
            {belly}
          </mesh>
          <mesh position={[0, -0.005, 0.087]}>
            <sphereGeometry args={[0.009, 8, 8]} />
            {dark}
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              {/* eyes: closed lines while asleep look like small dark ellipses */}
              <mesh position={[s * 0.028, 0.015, 0.066]} scale={[1, awake ? 1 : 0.25, 1]}>
                <sphereGeometry args={[0.009, 8, 8]} />
                {dark}
              </mesh>
              {kind === 'cat' && (
                <mesh position={[s * 0.042, 0.07, 0]} rotation={[0, 0, s * -0.35]}>
                  <coneGeometry args={[0.026, 0.06, 4]} />
                  {fur}
                </mesh>
              )}
              {kind === 'dog' && (
                <mesh position={[s * 0.07, 0.0, 0]} rotation={[0, 0, s * 0.25]} scale={[0.45, 1, 0.8]}>
                  <sphereGeometry args={[0.05, 12, 10]} />
                  <meshStandardMaterial color={new THREE.Color(c.fur).offsetHSL(0, 0, -0.18)} roughness={0.95} />
                </mesh>
              )}
              {kind === 'bunny' && (
                <mesh position={[s * 0.025, 0.11, -0.01]} rotation={[0, 0, s * -0.12]} scale={[0.35, 1, 0.25]}>
                  <sphereGeometry args={[0.07, 12, 10]} />
                  {fur}
                </mesh>
              )}
            </group>
          ))}
        </group>
        <group ref={legs}>
          {[
            [-0.06, 0.09],
            [0.06, 0.09],
            [-0.06, -0.09],
            [0.06, -0.09],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.04, z]}>
              <capsuleGeometry args={[0.022, 0.06, 4, 8]} />
              {fur}
            </mesh>
          ))}
        </group>
        <mesh ref={tail} position={[0, 0.06, -0.13]} rotation={[0.6, 0, 1.2]}>
          {kind === 'bunny' ? <sphereGeometry args={[0.035, 10, 8]} /> : <capsuleGeometry args={[0.018, kind === 'cat' ? 0.16 : 0.09, 4, 8]} />}
          {kind === 'bunny' ? belly : fur}
        </mesh>
      </group>
    </group>
  )
}
