import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Part } from './Part'
import { useRoomTheme } from './ThemeContext'
import { getCloudPuffTexture } from '../sky/cloudTexture'

type V3 = [number, number, number]
/** Rounded box geometry as a child of <Part>. */
function RBox({ size, radius = 0.03 }: { size: V3; radius?: number }) {
  const geo = useMemo(() => roundedBoxGeometry(size[0], size[1], size[2], radius), [size, radius])
  return <primitive object={geo} attach="geometry" />
}

// Minimal rounded box geometry (same approach as drei's RoundedBox) so it can live inside <Part>.
function roundedBoxGeometry(w: number, h: number, d: number, r: number) {
  const shape = new THREE.Shape()
  const eps = 0.00001
  const rr = Math.min(r, w / 2 - eps, h / 2 - eps)
  shape.absarc(eps, eps, eps, -Math.PI / 2, -Math.PI, true)
  shape.absarc(eps, h - rr * 2, eps, Math.PI, Math.PI / 2, true)
  shape.absarc(w - rr * 2, h - rr * 2, eps, Math.PI / 2, 0, true)
  shape.absarc(w - rr * 2, eps, eps, 0, -Math.PI / 2, true)
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(d - rr * 2, eps),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: rr - eps,
    bevelThickness: rr,
    curveSegments: 4,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
}

// ───────────────────────── Furniture ─────────────────────────

export function Desk({ position, rotation }: { position: V3; rotation?: V3 }) {
  const t = useRoomTheme()
  return (
    <group position={position} rotation={rotation}>
      <Part color={t.wood} map={t.tex.wood} position={[0, 0.78, 0]}>
        <RBox size={[2.0, 0.08, 0.8]} radius={0.03} />
      </Part>
      {/* drawers */}
      <Part color={t.wood} map={t.tex.wood} position={[0, 0.64, 0.02]}>
        <RBox size={[1.8, 0.2, 0.7]} radius={0.02} />
      </Part>
      {[-0.45, 0.45].map((x) => (
        <Part key={x} color={t.woodDark} map={t.tex.woodDark} position={[x, 0.64, 0.38]}>
          <sphereGeometry args={[0.03, 12, 12]} />
        </Part>
      ))}
      {/* legs, slightly tapered */}
      {[
        [-0.9, -0.32],
        [0.9, -0.32],
        [-0.9, 0.32],
        [0.9, 0.32],
      ].map(([x, z]) => (
        <Part key={`${x}${z}`} color={t.woodDark} map={t.tex.woodDark} position={[x, 0.27, z]}>
          <cylinderGeometry args={[0.035, 0.025, 0.54, 10]} />
        </Part>
      ))}
    </group>
  )
}

export function Chair({ position, rotation }: { position: V3; rotation?: V3 }) {
  const t = useRoomTheme()
  return (
    <group position={position} rotation={rotation}>
      <Part color={t.wood} map={t.tex.wood} position={[0, 0.48, 0]}>
        <RBox size={[0.5, 0.06, 0.48]} radius={0.025} />
      </Part>
      {[
        [-0.21, -0.2],
        [0.21, -0.2],
        [-0.21, 0.2],
        [0.21, 0.2],
      ].map(([x, z]) => (
        <Part key={`${x}${z}`} color={t.woodDark} map={t.tex.woodDark} position={[x, 0.23, z]}>
          <cylinderGeometry args={[0.025, 0.02, 0.46, 8]} />
        </Part>
      ))}
      {/* curved back with spindles */}
      <Part color={t.wood} map={t.tex.wood} position={[0, 1.02, 0.22]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.22, 0.03, 8, 20, Math.PI]} />
      </Part>
      {[-0.22, -0.07, 0.07, 0.22].map((x) => (
        <Part key={x} color={t.woodDark} map={t.tex.woodDark} position={[x, 0.76, 0.22]}>
          <cylinderGeometry args={[0.018, 0.018, 0.52, 8]} />
        </Part>
      ))}
    </group>
  )
}

export function Armchair({ position, rotation }: { position: V3; rotation?: V3 }) {
  const t = useRoomTheme()
  const fabric = t.curtain.a
  return (
    <group position={position} rotation={rotation}>
      <Part color={fabric} position={[0, 0.32, 0]}>
        <RBox size={[1.0, 0.36, 0.85]} radius={0.14} />
      </Part>
      <Part color={t.curtain.b} position={[0, 0.55, 0.05]}>
        <RBox size={[0.74, 0.14, 0.68]} radius={0.07} />
      </Part>
      <Part color={fabric} position={[0, 0.85, -0.34]}>
        <RBox size={[1.0, 0.8, 0.22]} radius={0.11} />
      </Part>
      {[-0.46, 0.46].map((x) => (
        <Part key={x} color={fabric} position={[x, 0.62, 0]}>
          <RBox size={[0.18, 0.32, 0.85]} radius={0.09} />
        </Part>
      ))}
      {/* a little knitted throw */}
      <Part color={t.mug[0]} position={[0.1, 0.66, 0.22]} rotation={[0.2, 0.3, 0.1]}>
        <RBox size={[0.5, 0.05, 0.36]} radius={0.025} />
      </Part>
      {[-0.4, 0.4].map((x) =>
        [-0.32, 0.32].map((z) => (
          <Part key={`${x}${z}`} color={t.woodDark} map={t.tex.woodDark} position={[x, 0.07, z]}>
            <cylinderGeometry args={[0.04, 0.03, 0.14, 8]} />
          </Part>
        )),
      )}
    </group>
  )
}

const SHELVES = [0.25, 0.85, 1.45, 2.05]

export function Bookshelf({ position, rotation }: { position: V3; rotation?: V3 }) {
  const t = useRoomTheme()
  const books = useMemo(() => {
    let seed = 11
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    return SHELVES.slice(0, 3).flatMap((y, row) => {
      const out: { x: number; y: number; h: number; w: number; tilt: number; color: string }[] = []
      let x = -0.5
      while (x < 0.45) {
        const w = 0.06 + rand() * 0.06
        const h = 0.34 + rand() * 0.16
        const lean = row === 1 && x > 0.25 ? 0.25 : 0
        out.push({ x: x + w / 2, y: y + 0.03 + h / 2, h, w, tilt: lean, color: t.books[Math.floor(rand() * t.books.length)] })
        x += w + 0.01
        if (row === 2 && x > 0.05) break // leave room for a plant
      }
      return out
    })
  }, [t.books])

  return (
    <group position={position} rotation={rotation}>
      {[-0.56, 0.56].map((x) => (
        <Part key={x} color={t.wood} map={t.tex.wood} position={[x, 1.15, 0]}>
          <RBox size={[0.06, 2.3, 0.42]} radius={0.02} />
        </Part>
      ))}
      {SHELVES.map((y) => (
        <Part key={y} color={t.wood} map={t.tex.wood} position={[0, y, 0]}>
          <RBox size={[1.18, 0.05, 0.42]} radius={0.015} />
        </Part>
      ))}
      {books.map((b, i) => (
        <Part key={i} color={b.color} position={[b.x, b.y, 0.02]} rotation={[0, 0, -b.tilt]}>
          <RBox size={[b.w, b.h, 0.3]} radius={0.01} />
        </Part>
      ))}
      <Plant position={[0.3, 1.48, 0]} scale={0.6} />
      <Mug position={[-0.3, 2.08, 0.02]} colorIndex={1} steam={false} />
    </group>
  )
}

export function BookStack({ position, rotation, count = 4 }: { position: V3; rotation?: V3; count?: number }) {
  const t = useRoomTheme()
  return (
    <group position={position} rotation={rotation}>
      {Array.from({ length: count }, (_, i) => (
        <Part key={i} color={t.books[i % t.books.length]} position={[0, 0.035 + i * 0.07, 0]} rotation={[0, (i % 2 ? 0.12 : -0.08) * (i + 1), 0]}>
          <RBox size={[0.42 - i * 0.03, 0.065, 0.3 - i * 0.015]} radius={0.012} />
        </Part>
      ))}
    </group>
  )
}

export function Mug({ position, colorIndex = 0, steam = true }: { position: V3; colorIndex?: number; steam?: boolean }) {
  const t = useRoomTheme()
  const c = t.mug[colorIndex % t.mug.length]
  const accent = t.mug[(colorIndex + 1) % t.mug.length]
  return (
    <group position={position}>
      <Part color={c} position={[0, 0.075, 0]} roughness={0.35}>
        <cylinderGeometry args={[0.065, 0.06, 0.15, 20]} />
      </Part>
      {/* a stripe around the mug */}
      <Part color={accent} position={[0, 0.09, 0]} outline={false}>
        <cylinderGeometry args={[0.0665, 0.0655, 0.03, 20]} />
      </Part>
      <Part color={c} position={[0.075, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.035, 0.012, 8, 16, Math.PI]} />
      </Part>
      {/* cocoa */}
      <Part color="#6b3e26" position={[0, 0.145, 0]} outline={false}>
        <cylinderGeometry args={[0.058, 0.058, 0.01, 20]} />
      </Part>
      {steam && t.extras.steam && <Steam position={[0, 0.2, 0]} />}
    </group>
  )
}

/** Wisps of steam: soft puffs that rise, grow and fade. */
function Steam({ position }: { position: V3 }) {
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

export function Plant({ position, scale = 1 }: { position: V3; scale?: number }) {
  const t = useRoomTheme()
  const leaves = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        const up = 0.35 + (i % 3) * 0.12
        return { pos: [Math.cos(a) * 0.12, up, Math.sin(a) * 0.12] as V3, rot: [Math.sin(a) * 0.6, a, Math.cos(a) * 0.6] as V3 }
      }),
    [],
  )
  return (
    <group position={position} scale={scale}>
      <Part color={t.plantPot} position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.17, 0.12, 0.28, 18]} />
      </Part>
      <Part color="#5b4030" position={[0, 0.27, 0]} outline={false}>
        <cylinderGeometry args={[0.15, 0.15, 0.02, 18]} />
      </Part>
      {leaves.map((l, i) => (
        <Part key={i} color={t.leaf} position={l.pos} rotation={l.rot} scale={[0.7, 1.4, 0.35]}>
          <sphereGeometry args={[0.1, 10, 10]} />
        </Part>
      ))}
    </group>
  )
}

/** Floor lamp. Click it to switch the warm light on or off. */
export function FloorLamp({ position }: { position: V3 }) {
  const t = useRoomTheme()
  const [on, setOn] = useState(true)
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation()
        setOn((v) => !v)
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <Part color={t.woodDark} map={t.tex.woodDark} position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.22, 0.26, 0.06, 24]} />
      </Part>
      <Part color={t.woodDark} map={t.tex.woodDark} position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 1.6, 10]} />
      </Part>
      <Part color={t.lampShade} position={[0, 1.72, 0]} emissive={t.lampShade} emissiveIntensity={on ? 2.2 : 0} roughness={0.9}>
        <cylinderGeometry args={[0.18, 0.32, 0.36, 24, 1, true]} />
      </Part>
      {on && <pointLight position={[0, 1.5, 0]} color="#ffc777" intensity={6} distance={6} decay={1.5} />}
    </group>
  )
}

export function Rug({ position }: { position: V3 }) {
  const t = useRoomTheme()
  return (
    <group position={position}>
      <Part color={t.rugEdge} position={[0, 0.012, 0]} outline={false}>
        <cylinderGeometry args={[1.55, 1.55, 0.02, 48]} />
      </Part>
      <Part color={t.rug} position={[0, 0.024, 0]} outline={false}>
        <cylinderGeometry args={[1.4, 1.4, 0.02, 48]} />
      </Part>
      <Part color={t.rugEdge} position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]} outline={false}>
        <torusGeometry args={[0.95, 0.025, 6, 48]} />
      </Part>
    </group>
  )
}

// ───────────────────────── Desk details ─────────────────────────

export function InkAndPapers({ position }: { position: V3 }) {
  return (
    <group position={position}>
      {[0, 1, 2].map((i) => (
        <Part key={i} color="#fbf7ee" position={[i * 0.08 - 0.1, 0.005 + i * 0.004, i * 0.03]} rotation={[0, i * 0.25 - 0.2, 0]}>
          <boxGeometry args={[0.32, 0.004, 0.44]} />
        </Part>
      ))}
      {/* ink bottle */}
      <Part color="#2c4b5c" position={[0.42, 0.07, -0.12]}>
        <cylinderGeometry args={[0.05, 0.06, 0.14, 8]} />
      </Part>
      <Part color="#c9a35a" position={[0.42, 0.16, -0.12]}>
        <cylinderGeometry args={[0.03, 0.03, 0.04, 8]} />
      </Part>
      {/* quill */}
      <Part color="#3b2f2a" position={[0.05, 0.03, 0.05]} rotation={[0, 0.6, Math.PI / 2.2]}>
        <cylinderGeometry args={[0.006, 0.006, 0.36, 6]} />
      </Part>
    </group>
  )
}

export function CocoaTreats({ position }: { position: V3 }) {
  const t = useRoomTheme()
  return (
    <group position={position}>
      {/* cookie plate */}
      <Part color={t.mug[0]} position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.2, 0.17, 0.024, 28]} />
      </Part>
      {[
        [0, 0.05],
        [0.08, -0.05],
        [-0.08, -0.04],
        [0.01, -0.02],
      ].map(([x, z], i) => (
        <Part key={i} color="#c98a4b" position={[x, 0.035 + (i === 3 ? 0.02 : 0), z]} rotation={[i === 3 ? 0.3 : 0, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.02, 16]} />
        </Part>
      ))}
      {/* marshmallow jar */}
      <Part color="#f3efe6" position={[0.42, 0.13, -0.05]}>
        <cylinderGeometry args={[0.1, 0.1, 0.26, 20]} />
      </Part>
      <Part color={t.curtain.a} position={[0.42, 0.28, -0.05]}>
        <cylinderGeometry args={[0.105, 0.105, 0.04, 20]} />
      </Part>
    </group>
  )
}

/** Warm fairy lights hanging in a gentle swag along the curved wall. */
export function FairyLights({ radius, height }: { radius: number; height: number }) {
  const bulbs = useMemo(() => {
    const out: { p: V3; c: string }[] = []
    const colors = ['#ffd36b', '#ff9aa8', '#fff1c2', '#ffb36b']
    const n = 28
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + 0.25 + (i / (n - 1)) * (Math.PI - 0.5)
      const local = (i % 7) / 6
      const sag = Math.sin(local * Math.PI) * 0.18
      out.push({ p: [Math.sin(a) * (radius - 0.08), height - sag, Math.cos(a) * (radius - 0.08)], c: colors[i % colors.length] })
    }
    return out
  }, [radius, height])
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    group.current?.children.forEach((m, i) => {
      const mat = (m as THREE.Mesh).material as THREE.MeshBasicMaterial
      mat.opacity = 0.75 + Math.sin(clock.elapsedTime * 1.2 + i) * 0.25
    })
  })
  return (
    <group ref={group}>
      {bulbs.map((b, i) => (
        <mesh key={i} position={b.p}>
          <sphereGeometry args={[0.035, 10, 10]} />
          <meshBasicMaterial color={new THREE.Color(b.c).multiplyScalar(3)} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}
