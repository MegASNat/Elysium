import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Part } from './Part'
import { useRoomTheme } from './ThemeContext'
import { gingham, windowView } from './textures'

/**
 * The room itself: a round floor and a curved, alcove-like wall (half a
 * cylinder), with a tall window in the middle. Deliberately not a box.
 */
export const ROOM_RADIUS = 4.2
export const WALL_HEIGHT = 3.6
const WIN = { w: 2.1, h: 2.1, y: 2.0 }
const WIN_Z = -ROOM_RADIUS + 0.12

export function RoomShell() {
  const t = useRoomTheme()
  const view = useMemo(() => windowView(t.windowView), [t.windowView])

  return (
    <group>
      {/* round floor platform with a soft rim */}
      <Part color={t.floor} position={[0, -0.1, 0]}>
        <cylinderGeometry args={[ROOM_RADIUS + 0.2, ROOM_RADIUS + 0.1, 0.2, 64]} />
      </Part>
      {/* floorboards on top of the platform */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0.3]} receiveShadow>
        <circleGeometry args={[ROOM_RADIUS + 0.15, 64]} />
        {t.shading === 'toon' ? (
          <meshToonMaterial map={t.tex.floor} gradientMap={t.gradient} />
        ) : (
          <meshStandardMaterial map={t.tex.floor} roughness={0.7} />
        )}
      </mesh>

      {/* curved back wall */}
      <mesh position={[0, WALL_HEIGHT / 2, 0]} receiveShadow>
        <cylinderGeometry args={[ROOM_RADIUS, ROOM_RADIUS, WALL_HEIGHT, 64, 1, true, Math.PI / 2, Math.PI]} />
        <SurfaceMaterial map={t.tex.wall} side={THREE.BackSide} />
      </mesh>
      {/* wainscot band and top rim, following the curve */}
      <mesh position={[0, 0.5, 0]} receiveShadow>
        <cylinderGeometry args={[ROOM_RADIUS - 0.02, ROOM_RADIUS - 0.02, 1.0, 64, 1, true, Math.PI / 2, Math.PI]} />
        <SurfaceMaterial color={t.wallTrim} side={THREE.BackSide} />
      </mesh>
      <Part color={t.wood} map={t.tex.wood} position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[ROOM_RADIUS - 0.05, 0.035, 8, 64, Math.PI]} />
      </Part>
      <Part color={t.wood} map={t.tex.wood} position={[0, WALL_HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[ROOM_RADIUS - 0.02, 0.06, 8, 64, Math.PI]} />
      </Part>

      {/* window: painted view + frame + sill */}
      <mesh position={[0, WIN.y, WIN_Z - 0.03]}>
        <planeGeometry args={[WIN.w, WIN.h]} />
        {/* slightly below white so the bright sky in the view doesn't bloom into a blur */}
        <meshBasicMaterial map={view} color="#dcdcdc" />
      </mesh>
      <group position={[0, WIN.y, WIN_Z]}>
        {/* outer frame */}
        <Part color="#fbf7ee" position={[0, WIN.h / 2, 0]}>
          <boxGeometry args={[WIN.w + 0.16, 0.08, 0.1]} />
        </Part>
        <Part color="#fbf7ee" position={[0, -WIN.h / 2, 0]}>
          <boxGeometry args={[WIN.w + 0.16, 0.08, 0.1]} />
        </Part>
        {[-1, 1].map((s) => (
          <Part key={s} color="#fbf7ee" position={[(s * (WIN.w + 0.08)) / 2, 0, 0]}>
            <boxGeometry args={[0.08, WIN.h + 0.08, 0.1]} />
          </Part>
        ))}
        {/* mullions */}
        <Part color="#fbf7ee" position={[0, 0, 0]}>
          <boxGeometry args={[0.04, WIN.h, 0.05]} />
        </Part>
        <Part color="#fbf7ee" position={[0, WIN.h * 0.18, 0]}>
          <boxGeometry args={[WIN.w, 0.04, 0.05]} />
        </Part>
        {/* sill */}
        <Part color={t.wood} map={t.tex.wood} position={[0, -WIN.h / 2 - 0.06, 0.12]}>
          <boxGeometry args={[WIN.w + 0.4, 0.06, 0.3]} />
        </Part>
      </group>

      <Curtain side={-1} />
      <Curtain side={1} />
      {/* curtain rod */}
      <Part color={t.woodDark} map={t.tex.woodDark} position={[0, WIN.y + WIN.h / 2 + 0.28, WIN_Z + 0.18]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, WIN.w + 1.9, 10]} />
      </Part>
      {[-1, 1].map((s) => (
        <Part key={s} color={t.woodDark} map={t.tex.woodDark} position={[s * (WIN.w / 2 + 0.95), WIN.y + WIN.h / 2 + 0.28, WIN_Z + 0.18]}>
          <sphereGeometry args={[0.05, 12, 12]} />
        </Part>
      ))}

      {t.extras.snow && <Snow />}
    </group>
  )
}

/** Soft, folded curtain gathered toward the window edge, swaying very slightly. */
function Curtain({ side }: { side: -1 | 1 }) {
  const t = useRoomTheme()
  const ref = useRef<THREE.Mesh>(null)
  const width = 0.95
  const height = WIN.h + 0.75
  const tex = useMemo(() => (t.curtain.pattern === 'gingham' ? gingham(t.curtain.a, t.curtain.b) : null), [t.curtain])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 40, 20)
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const v = 1 - (y / height + 0.5) // 0 at top, 1 at bottom
      // folds, deeper toward the bottom; pinch in at the tie-back
      const tie = Math.exp(-Math.pow((v - 0.62) / 0.12, 2))
      const fold = Math.sin(x * 26) * (0.035 + v * 0.03)
      pos.setX(i, x * (1 - tie * 0.55) - side * tie * 0.18)
      pos.setZ(i, fold + tie * 0.05)
    }
    g.computeVertexNormals()
    return g
  }, [height, side])
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.5 + side) * 0.015
  })
  const x = side * (WIN.w / 2 + 0.42)
  return (
    <mesh ref={ref} geometry={geo} position={[x, WIN.y + WIN.h / 2 + 0.25 - height / 2, WIN_Z + 0.2]} castShadow receiveShadow>
      {t.shading === 'toon' ? (
        <meshToonMaterial color={tex ? '#ffffff' : t.curtain.a} map={tex} gradientMap={t.gradient} side={THREE.DoubleSide} />
      ) : (
        <meshStandardMaterial color={tex ? '#ffffff' : t.curtain.a} map={tex} roughness={1} side={THREE.DoubleSide} />
      )}
    </mesh>
  )
}

/** Snowflakes drifting down just outside the window glass. */
function Snow() {
  const N = 140
  const ref = useRef<THREE.Points>(null)
  const { positions, speeds } = useMemo(() => {
    let seed = 42
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    const p = new Float32Array(N * 3)
    const s = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      p[i * 3] = (rand() - 0.5) * WIN.w
      p[i * 3 + 1] = WIN.y - WIN.h / 2 + rand() * WIN.h
      p[i * 3 + 2] = WIN_Z - 0.02
      s[i] = 0.12 + rand() * 0.2
    }
    return { positions: p, speeds: s }
  }, [])
  useFrame(({ clock }, dt) => {
    const pts = ref.current
    if (!pts) return
    const a = pts.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < N; i++) {
      let y = a.getY(i) - speeds[i] * dt
      if (y < WIN.y - WIN.h / 2) y = WIN.y + WIN.h / 2
      a.setY(i, y)
      a.setX(i, a.getX(i) + Math.sin(clock.elapsedTime + i) * 0.0008)
    }
    a.needsUpdate = true
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.03} transparent opacity={0.9} depthWrite={false} />
    </points>
  )
}

/** Toon or soft material for big surfaces, following the theme. */
function SurfaceMaterial({ color = '#ffffff', map = null, side }: { color?: string; map?: THREE.Texture | null; side: THREE.Side }) {
  const t = useRoomTheme()
  return t.shading === 'toon' ? (
    <meshToonMaterial color={color} map={map} gradientMap={t.gradient} side={side} />
  ) : (
    <meshStandardMaterial color={color} map={map} roughness={0.95} side={side} />
  )
}
