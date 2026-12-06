import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { getCloudPuffTexture } from '../sky/cloudTexture'

type V3 = [number, number, number]

/** Wisps of steam: soft puffs that rise, grow and fade. */
export function Steam({ position }: { position: V3 }) {
  const tex = getCloudPuffTexture()
  const refs = useRef<(THREE.Sprite | null)[]>([])
  const N = 5
  useFrame(({ clock }) => {
    refs.current.forEach((s, i) => {
      if (!s) return
      const p = (clock.elapsedTime * 0.35 + i / N) % 1
      s.position.set(Math.sin(p * 6 + i) * 0.03, p * 0.45, 0)
      const sc = 0.06 + p * 0.14
      s.scale.set(sc, sc, 1)
      ;(s.material as THREE.SpriteMaterial).opacity = Math.sin(p * Math.PI) * 0.55
    })
  })
  return (
    <group position={position}>
      {Array.from({ length: N }, (_, i) => (
        <sprite key={i} ref={(el) => void (refs.current[i] = el)}>
          <spriteMaterial map={tex} transparent depthWrite={false} opacity={0} />
        </sprite>
      ))}
    </group>
  )
}

export default Steam
