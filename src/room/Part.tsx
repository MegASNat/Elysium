import type { ThreeElements } from '@react-three/fiber'
import type { ReactNode } from 'react'
import type * as THREE from 'three'
import { useRoomTheme } from './ThemeContext'

/**
 * One inked, shaded piece of the room. Pass a geometry as the child:
 *   <Part color="#fff" position={[0, 1, 0]}><sphereGeometry args={[0.2]} /></Part>
 * The same geometry is drawn twice: once shaded (casting and receiving soft
 * shadows), once as the ink outline (see inkMaterial.ts).
 * The theme decides toon (banded) or soft (physically based) shading.
 */
type PartProps = Omit<ThreeElements['group'], 'children'> & {
  children: ReactNode
  color: string
  outline?: boolean
  emissive?: string
  emissiveIntensity?: number
  /** Optional surface texture, e.g. wood grain. */
  map?: THREE.Texture | null
  /** Soft shading only: 0 = glossy, 1 = matte. */
  roughness?: number
  shadows?: boolean
}

export function Part({
  children,
  color,
  outline = true,
  emissive,
  emissiveIntensity = 0,
  map = null,
  roughness = 0.8,
  shadows = true,
  ...group
}: PartProps) {
  const t = useRoomTheme()
  const common = {
    color: map ? '#ffffff' : color,
    map,
    emissive: emissive ?? '#000000',
    emissiveIntensity,
  }
  return (
    <group {...group}>
      <mesh castShadow={shadows} receiveShadow>
        {children}
        {t.shading === 'toon' ? (
          <meshToonMaterial {...common} gradientMap={t.gradient} />
        ) : (
          <meshStandardMaterial {...common} roughness={roughness} metalness={0} />
        )}
      </mesh>
      {outline && <mesh material={t.ink}>{children}</mesh>}
    </group>
  )
}
