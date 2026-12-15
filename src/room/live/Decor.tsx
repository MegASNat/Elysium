import { useMemo } from 'react'
import * as THREE from 'three'
import { useLayout } from './layout'

/**
 * Gifts she has placed in her room (v8). Small, warm, hand-sized objects drawn live, so they
 * sit in any house built on the Cabin's floor plan without a new bake.
 */
export function Decor({ items }: { items: string[] }) {
  const L = useLayout()
  const has = (id: string) => items.includes(id)
  const [dx, , dz] = L.desk.pos
  const top = L.desk.top
  const [sx, , sz] = L.sofa.pos
  const [hx, , hz] = L.shelf.pos
  const shelfTop = L.shelf.topY * L.shelf.scale

  return (
    <group>
      {has('notebooks') && <Notebooks position={[dx + 0.46, top, dz - 0.02]} />}
      {has('pencils') && <PencilCup position={[dx - 0.3, top, dz - 0.18]} />}
      {has('globe') && <Globe position={[dx + 0.16, top, dz - 0.2]} />}
      {has('mug') && <Mug position={[dx - 0.12, top, dz + 0.1]} />}
      {has('cushion') && <Cushion position={[sx + 0.75, 0, sz + 0.55]} />}
      {has('star') && <StarLantern position={[hx, shelfTop, hz - 0.38]} />}
    </group>
  )
}

type P = { position: [number, number, number] }

function Notebooks({ position }: P) {
  const books = [
    { c: '#c97b63', r: 0.08, y: 0 },
    { c: '#8fae8b', r: -0.06, y: 0.026 },
    { c: '#e8c27a', r: 0.15, y: 0.052 },
  ]
  return (
    <group position={position}>
      {books.map((b, i) => (
        <group key={i} position={[0, b.y + 0.012, 0]} rotation={[0, b.r, 0]}>
          <mesh>
            <boxGeometry args={[0.24, 0.022, 0.31]} />
            <meshStandardMaterial color={b.c} roughness={0.8} />
          </mesh>
          {/* pages */}
          <mesh position={[0.004, 0, 0]}>
            <boxGeometry args={[0.23, 0.016, 0.3]} />
            <meshStandardMaterial color="#fbf3e4" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function PencilCup({ position }: P) {
  const pencils = useMemo(
    () => [
      { c: '#f2c14e', x: 0.012, z: 0.008, t: 0.12 },
      { c: '#d98b9a', x: -0.014, z: 0.01, t: -0.1 },
      { c: '#7fa7c9', x: 0.004, z: -0.014, t: 0.05 },
      { c: '#4a3340', x: -0.006, z: -0.004, t: -0.18 },
    ],
    [],
  )
  return (
    <group position={position}>
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.045, 0.04, 0.11, 20, 1, true]} />
        <meshStandardMaterial color="#e9b8a2" roughness={0.7} side={2} />
      </mesh>
      <mesh position={[0, 0.002, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.004, 20]} />
        <meshStandardMaterial color="#e9b8a2" roughness={0.7} />
      </mesh>
      {pencils.map((p, i) => (
        <group key={i} position={[p.x, 0.1, p.z]} rotation={[p.t, 0, -p.t]}>
          <mesh>
            <cylinderGeometry args={[0.006, 0.006, 0.17, 6]} />
            <meshStandardMaterial color={p.c} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.093, 0]}>
            <coneGeometry args={[0.006, 0.016, 6]} />
            <meshStandardMaterial color="#e8d2b0" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Globe({ position }: P) {
  return (
    <group position={position}>
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 0.02, 20]} />
        <meshStandardMaterial color="#8a6a4a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.06, 8]} />
        <meshStandardMaterial color="#c9a46a" metalness={0.4} roughness={0.4} />
      </mesh>
      <group position={[0, 0.15, 0]} rotation={[0, 0.6, 0.41]}>
        <mesh>
          <sphereGeometry args={[0.085, 28, 20]} />
          <meshStandardMaterial color="#8fc1d6" roughness={0.55} />
        </mesh>
        {/* a few soft land shapes */}
        {[
          [0.3, 0.4, 0.045],
          [-0.9, -0.2, 0.05],
          [2.2, 0.1, 0.04],
        ].map(([lon, lat, r], i) => (
          <mesh key={i} position={[Math.cos(lat) * Math.cos(lon) * 0.083, Math.sin(lat) * 0.083, Math.cos(lat) * Math.sin(lon) * 0.083]} scale={[1, 0.7, 1]}>
            <sphereGeometry args={[r, 12, 8]} />
            <meshStandardMaterial color="#a9c98a" roughness={0.7} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.097, 0.004, 6, 32, Math.PI * 1.2]} />
          <meshStandardMaterial color="#c9a46a" metalness={0.4} roughness={0.4} />
        </mesh>
      </group>
    </group>
  )
}

function Mug({ position }: P) {
  return (
    <group position={position}>
      <mesh position={[0, 0.045, 0]}>
        <cylinderGeometry args={[0.04, 0.036, 0.09, 24]} />
        <meshStandardMaterial color="#f3e3d3" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.087, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.035, 20]} />
        <meshStandardMaterial color="#7a4a32" roughness={0.3} />
      </mesh>
      <mesh position={[0.045, 0.048, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.022, 0.006, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#f3e3d3" roughness={0.5} />
      </mesh>
    </group>
  )
}

function Cushion({ position }: P) {
  return (
    <group position={position}>
      <mesh position={[0, 0.07, 0]} scale={[1, 0.42, 1]}>
        <sphereGeometry args={[0.26, 28, 18]} />
        <meshStandardMaterial color="#d99aa5" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.125, 0]} scale={[1, 0.3, 1]}>
        <sphereGeometry args={[0.03, 12, 8]} />
        <meshStandardMaterial color="#b9707f" roughness={0.9} />
      </mesh>
    </group>
  )
}

function StarLantern({ position }: P) {
  const shape = useMemo(() => {
    const s = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2
      const r = i % 2 ? 0.045 : 0.11
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    s.closePath()
    return s
  }, [])
  return (
    <group position={position}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 0.06, 16]} />
        <meshStandardMaterial color="#6b4a32" roughness={0.7} />
      </mesh>
      <group position={[0, 0.17, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <extrudeGeometry
            args={[
              shape,
              { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 },
            ]}
          />
          <meshBasicMaterial color="#ffe3a0" toneMapped={false} />
        </mesh>
      </group>
      <pointLight position={[0, 0.17, 0]} color="#ffd27a" intensity={0.6} distance={1.6} />
    </group>
  )
}

