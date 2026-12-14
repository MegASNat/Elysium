import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SoftCloud } from './SoftCloud'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

/**
 * Full-screen, calm sky. The blue gradient is plain CSS (see .sky in index.css);
 * this transparent WebGL canvas floats blurry clouds on top of it.
 *
 * Clouds sit at different depths and speeds, so far clouds move slower than
 * near ones (parallax). That depth is what makes it feel like a real sky.
 */

type CloudSpec = {
  position: [number, number, number]
  scale: number
  speed: number
  opacity: number
  puffs: number
  seed: number
}

function useCloudField(count: number): CloudSpec[] {
  return useMemo(() => {
    const specs: CloudSpec[] = []
    for (let i = 0; i < count; i++) {
      // Spread clouds across three depth bands: far, middle, near.
      const band = i % 3
      const z = band === 0 ? -22 : band === 1 ? -14 : -7
      const depthFactor = band === 0 ? 0.55 : band === 1 ? 0.8 : 1
      specs.push({
        position: [-30 + ((i * 53) % 60), -6 + ((i * 37) % 17), z],
        scale: (0.8 + ((i * 29) % 10) / 14) * (band === 2 ? 1.2 : 1),
        speed: 0.12 + depthFactor * 0.22,
        opacity: band === 0 ? 0.55 : band === 1 ? 0.7 : 0.8,
        puffs: 7 + (i % 4),
        seed: 1000 + i * 17,
      })
    }
    return specs
  }, [count])
}

/** Camera drifts a tiny bit toward the pointer for a gentle sense of depth. */
function GentleParallax({ still }: { still: boolean }) {
  const target = useRef(new THREE.Vector2())
  useFrame((state) => {
    if (still) return
    target.current.lerp(state.pointer, 0.02)
    state.camera.position.x = target.current.x * 0.8
    state.camera.position.y = target.current.y * 0.5
    state.camera.lookAt(0, 0, -15)
  })
  return null
}

export type SkyVariant = 'blue' | 'pink'

const CLOUD_TINT: Record<SkyVariant, string> = { blue: '#fff7f0', pink: '#fff7f0' }

export function SkyScene({ variant = 'blue' }: { variant?: SkyVariant }) {
  const reducedMotion = usePrefersReducedMotion()
  const clouds = useCloudField(16)

  return (
    <div className={`sky sky--${variant}`} aria-hidden="true">
      <Canvas
        className="sky__canvas"
        camera={{ position: [0, 0, 8], fov: 55 }}
        flat // no tone mapping, so white clouds stay pure white
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
      >
        <GentleParallax still={reducedMotion} />
        {clouds.map((c, i) => (
          <SoftCloud key={i} {...c} still={reducedMotion} color={CLOUD_TINT[variant]} />
        ))}
      </Canvas>
      {/* A soft sun glow, pure CSS. */}
      <div className="sky__glow" />
    </div>
  )
}
