import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/**
 * Warm golden motes that drift slowly through the room and softly pulse, like fireflies or
 * floating light. A little magic that never asks for attention. With reduced motion they
 * hold still and only glow.
 */
export function Fireflies({
  count = 36,
  min = [-3.2, 0.4, -4.1],
  max = [3.2, 3.0, 0.8],
  still = false,
  night = false,
  scatter = 7,
  color = '#ffd27a',
}: {
  count?: number
  min?: [number, number, number]
  max?: [number, number, number]
  still?: boolean
  night?: boolean
  /** Different seeds scatter different swarms. */
  scatter?: number
  color?: string
}) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    let s = scatter
    const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = min[k] + rand() * (max[k] - min[k])
      seed[i * 3] = rand() * 6.283 // phase
      seed[i * 3 + 1] = 0.6 + rand() * 0.8 // speed
      seed[i * 3 + 2] = 0.7 + rand() * 0.6 // size
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3))
    return g
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, scatter])

  const uniforms = useMemo(
    () => ({
      time: { value: 0 },
      strength: { value: 1 },
      color: { value: new THREE.Color('#ffd27a') },
      scale: { value: 1 },
    }),
    [],
  )
  useFrame((state, dt) => {
    // Write to the material's own uniforms (the renderer may hold a copy of the object above).
    const u = mat.current?.uniforms
    if (!u) return
    if (!still) u.time.value += dt
    u.strength.value = night ? 1.25 : 0.8
    u.color.value.set(color)
    u.scale.value = state.size.height * state.viewport.dpr
  })

  return (
    <points geometry={geo} frustumCulled={false} renderOrder={10}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        vertexShader={/* glsl */ `
          uniform float time; uniform float scale;
          attribute vec3 seed;
          varying float vPulse;
          void main() {
            float t = time * 0.35 * seed.y + seed.x;
            vec3 p = position + vec3(sin(t) * 0.25, sin(t * 1.3 + 1.7) * 0.18, cos(t * 0.8) * 0.25);
            vPulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * 1.1 * seed.y + seed.x * 3.0), 2.0);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = seed.z * 0.24 * scale / -mv.z;
          }`}
        fragmentShader={/* glsl */ `
          uniform vec3 color; uniform float strength;
          varying float vPulse;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            float core = smoothstep(0.16, 0.0, d);
            float halo = pow(smoothstep(1.0, 0.0, d), 2.0) * 0.6;
            float a = (core + halo) * vPulse * strength;
            if (a < 0.01) discard;
            gl_FragColor = vec4(color * (1.0 + core), a);
          }`}
      />
    </points>
  )
}
