import type { ThreeElements } from '@react-three/fiber'
import type { ReactNode } from 'react'
import { useRoomTheme } from './ThemeContext'

/**
 * One inked, toon-shaded piece of the room. Pass a geometry as the child:
 *   <Part color="#fff" position={[0, 1, 0]}><sphereGeometry args={[0.2]} /></Part>
 * The same geometry is drawn twice: once shaded, once as the ink outline
 * (see inkMaterial.ts).
 */
type PartProps = Omit<ThreeElements['group'], 'children'> & {
  children: ReactNode
  color: string
  outline?: boolean
  emissive?: string
  emissiveIntensity?: number
}

export function Part({ children, color, outline = true, emissive, emissiveIntensity = 0, ...group }: PartProps) {
  const t = useRoomTheme()
  return (
    <group {...group}>
      <mesh>
        {children}
        <meshToonMaterial
          color={color}
          gradientMap={t.gradient}
          emissive={emissive ?? '#000000'}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      {outline && <mesh material={t.ink}>{children}</mesh>}
    </group>
  )
}
