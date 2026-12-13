import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { TREE_STAGES } from '../../state/stats'
import type { TreeId } from '../../state/types'
import { useLayout } from './layout'

/**
 * Her tree by the window, grown from code so each kind has a real shape:
 *  - olive id  → "Leafy tree": upright trunk, bright compound leaves, cream ceramic pot (Meg's ref 1)
 *  - lemon id  → "Red maple": curved trunk, airy red star-shaped leaves, planter of dark pebbles (ref 2)
 *  - blossom   → "Blossom bonsai": twisting S trunk, dense pink puffs over moss in a blue pot (ref 3)
 * Stage 0 is young; each week with 3+ brave starts adds a stage (up to 6): the tree gets bigger and
 * fuller. It never shrinks or wilts. (Ids are kept from v2 so saved choices still work.)
 */
type V3 = [number, number, number]

type Kind = {
  trunk: V3[] // trunk curve, in metres from the soil
  trunkR: [number, number]
  branches: number
  depth: number
  spread: number // radians away from the parent direction
  lift: number // 0 = horizontal children, 1 = upward
  branchLen: number
  foliage: 'oval' | 'star' | 'puff'
  perTip: number
  cluster: [number, number, number] // cluster radius x, y, z
  colors: string[]
  bark: string
  pot: 'ceramic' | 'pebbles' | 'bonsai'
  soilY: number // height of the soil surface (trunk base)
}

const KINDS: Record<TreeId, Kind> = {
  olive: {
    trunk: [[0, 0, 0], [0.02, 0.25, 0.01], [-0.02, 0.5, 0], [0.01, 0.72, -0.01]],
    trunkR: [0.045, 0.026],
    branches: 5,
    depth: 2,
    spread: 0.7,
    lift: 0.55,
    branchLen: 0.26,
    foliage: 'oval',
    perTip: 70,
    cluster: [0.17, 0.12, 0.17],
    colors: ['#8fbf4a', '#a5cf5c', '#6fa23a', '#5d8f34', '#b9d873'],
    bark: '#6b4a32',
    pot: 'ceramic',
    soilY: 0.44,
  },
  lemon: {
    trunk: [[0, 0, 0], [0.06, 0.3, 0.02], [-0.04, 0.6, 0], [0.08, 0.9, -0.02], [0.02, 1.05, 0]],
    trunkR: [0.05, 0.022],
    branches: 6,
    depth: 3,
    spread: 0.95,
    lift: 0.2,
    branchLen: 0.3,
    foliage: 'star',
    perTip: 24,
    cluster: [0.18, 0.09, 0.18],
    colors: ['#d8431f', '#e5592a', '#c2321a', '#ee7a35', '#b3261c'],
    bark: '#4a2e22',
    pot: 'pebbles',
    soilY: 0.2,
  },
  blossom: {
    trunk: [[0, 0, 0], [0.09, 0.12, 0.02], [-0.06, 0.26, 0], [0.05, 0.38, -0.02], [-0.02, 0.48, 0]],
    trunkR: [0.05, 0.022],
    branches: 6,
    depth: 2,
    spread: 1.05,
    lift: 0.15,
    branchLen: 0.25,
    foliage: 'puff',
    perTip: 80,
    cluster: [0.13, 0.07, 0.13],
    colors: ['#f48fb1', '#f7a8c4', '#ec6f9a', '#f9c9b4', '#fbd3dc'],
    bark: '#4e3a30',
    pot: 'bonsai',
    soilY: 0.62, // bonsai sits on a little wooden stand
  },
}

function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

/** A tube along a curve that narrows from r0 to r1, like a real limb. */
function taperedTube(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, tub = 16, rad = 8) {
  const g = new THREE.TubeGeometry(curve, tub, 1, rad, false)
  const pos = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i <= tub; i++) {
    const c = curve.getPointAt(i / tub)
    const r = r0 + (r1 - r0) * (i / tub)
    for (let j = 0; j <= rad; j++) {
      const idx = i * (rad + 1) + j
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c)
      pos.setXYZ(idx, v.x, v.y, v.z)
    }
  }
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  return g
}

function leafGeometry(kind: Kind['foliage']) {
  if (kind === 'puff') return new THREE.IcosahedronGeometry(0.016, 0)
  const s = new THREE.Shape()
  if (kind === 'star') {
    // five-lobed maple leaf
    const pts = 10
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2 + Math.PI / 2
      const r = i % 2 === 0 ? 0.06 : 0.024
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      if (i === 0) s.moveTo(x, y)
      else s.lineTo(x, y)
    }
  } else {
    s.moveTo(0, 0)
    s.quadraticCurveTo(0.03, 0.04, 0, 0.085)
    s.quadraticCurveTo(-0.03, 0.04, 0, 0)
  }
  return new THREE.ShapeGeometry(s)
}

function buildTree(k: Kind, seed: number) {
  const rand = rng(seed)
  const parts: THREE.BufferGeometry[] = []
  const tips: THREE.Vector3[] = []
  const trunk = new THREE.CatmullRomCurve3(k.trunk.map((p) => new THREE.Vector3(...p)))
  parts.push(taperedTube(trunk, k.trunkR[0], k.trunkR[1], 32, 10))

  const up = new THREE.Vector3(0, 1, 0)
  const grow = (start: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const bend = new THREE.Vector3(rand() - 0.5, rand() * 0.3, rand() - 0.5).multiplyScalar(len * 0.35)
    const end = start.clone().addScaledVector(dir, len).add(bend)
    const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(rand() - 0.5, rand() - 0.3, rand() - 0.5).multiplyScalar(len * 0.18))
    const c = new THREE.CatmullRomCurve3([start, mid, end])
    parts.push(taperedTube(c, r, r * 0.55, 8, 6))
    if (depth === 0) {
      tips.push(end)
      return
    }
    tips.push(mid.clone().lerp(end, 0.6)) // leaves along the limb too
    const kids = 2
    for (let i = 0; i < kids; i++) {
      const d = dir.clone().applyAxisAngle(up, (i === 0 ? 1 : -1) * (0.5 + rand() * 0.6))
      d.lerp(up, k.lift * 0.4).normalize()
      grow(end, d, len * 0.72, r * 0.6, depth - 1)
    }
  }

  const top = trunk.getPointAt(1)
  for (let i = 0; i < k.branches; i++) {
    const a = (i / k.branches) * Math.PI * 2 + rand() * 0.6
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const dir = out.multiplyScalar(Math.sin(k.spread)).add(up.clone().multiplyScalar(Math.cos(k.spread) * (0.4 + k.lift))).normalize()
    // start a little below the top so the crown fills in
    const start = trunk.getPointAt(0.78 + 0.22 * (i / k.branches))
    grow(i === 0 ? top.clone() : start, dir, k.branchLen * (0.85 + rand() * 0.3), k.trunkR[1] * 0.85, k.depth - 1)
  }
  const bark = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())

  // Leaves (or blossoms) clustered around every tip.
  const leaves: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  for (const t of tips) {
    for (let i = 0; i < k.perTip; i++) {
      const p = new THREE.Vector3(
        (rand() * 2 - 1) * k.cluster[0],
        (rand() * 2 - 0.6) * k.cluster[1],
        (rand() * 2 - 1) * k.cluster[2],
      ).add(t)
      e.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2)
      q.setFromEuler(e)
      const s = 0.7 + rand() * 0.6
      leaves.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)), c: new THREE.Color(k.colors[Math.floor(rand() * k.colors.length)]) })
    }
  }
  // Fill from the inside out, so a young tree looks full in the middle rather than patchy.
  const centre = new THREE.Vector3(0, top.y, 0)
  leaves.sort((a, b) => new THREE.Vector3().setFromMatrixPosition(a.m).distanceTo(centre) - new THREE.Vector3().setFromMatrixPosition(b.m).distanceTo(centre))
  return { bark, leaves, height: top.y }
}

function Pot({ kind, colors }: { kind: Kind['pot']; colors: string[] }) {
  const pebbles = useMemo(() => {
    const rand = rng(11)
    return Array.from({ length: 70 }, () => {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 0.3
      return [Math.cos(a) * r, 0.19 + rand() * 0.015, Math.sin(a) * r, 0.018 + rand() * 0.014] as const
    })
  }, [])
  const petals = useMemo(() => {
    const rand = rng(5)
    return Array.from({ length: 40 }, () => {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 0.2
      return [Math.cos(a) * r, Math.sin(a) * r, rand()] as const
    })
  }, [])

  if (kind === 'ceramic')
    return (
      <group>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.04, 32]} />
          <meshStandardMaterial color="#e6ddc8" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.2, 0.15, 0.4, 32]} />
          <meshStandardMaterial color="#ece4d2" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.447, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.01, 28]} />
          <meshStandardMaterial color="#3d2a1e" roughness={1} />
        </mesh>
      </group>
    )
  if (kind === 'pebbles')
    return (
      <group>
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.34, 0.32, 0.18, 40]} />
          <meshStandardMaterial color="#cfc6b6" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.186, 0]}>
          <cylinderGeometry args={[0.31, 0.31, 0.01, 40]} />
          <meshStandardMaterial color="#2a2624" roughness={1} />
        </mesh>
        {pebbles.map(([x, y, z, s], i) => (
          <mesh key={i} position={[x, y, z]} scale={[s, s * 0.6, s]}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={i % 3 ? '#2f2a27' : '#45403b'} roughness={0.9} />
          </mesh>
        ))}
      </group>
    )
  // bonsai: little wooden stand, blue hexagonal pot, moss mound, fallen blossoms
  return (
    <group>
      <mesh position={[0, 0.43, 0]}>
        <boxGeometry args={[0.5, 0.04, 0.4]} />
        <meshStandardMaterial color="#7a5638" roughness={0.7} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * 0.21, 0.205, sz * 0.16]}>
            <boxGeometry args={[0.035, 0.41, 0.035]} />
            <meshStandardMaterial color="#6a4a30" roughness={0.7} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.24, 0.2, 0.1, 6]} />
        <meshStandardMaterial color="#8fc3c4" roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.555, 0]} rotation={[0, Math.PI / 6, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.015, 6]} />
        <meshStandardMaterial color="#7fb3b5" roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.56, 0]} scale={[0.22, 0.07, 0.22]}>
        <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#5f9a3c" roughness={1} />
      </mesh>
      {petals.map(([x, z, c], i) => (
        <mesh key={i} position={[x, 0.565 + 0.07 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.0484)), z]}>
          <icosahedronGeometry args={[0.014, 0]} />
          <meshStandardMaterial color={colors[Math.floor(c * colors.length)]} roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

export function Tree({ kind, stage }: { kind: TreeId; stage: number }) {
  const LAYOUT = useLayout()
  const k = KINDS[kind] ?? KINDS.olive
  const crown = useRef<THREE.Group>(null)
  const leavesRef = useRef<THREE.InstancedMesh>(null)
  const grown = Math.min(1, stage / TREE_STAGES) // 0..1
  const tree = useMemo(() => buildTree(k, kind === 'olive' ? 3 : kind === 'lemon' ? 9 : 17), [k, kind])
  const leafGeo = useMemo(() => leafGeometry(k.foliage), [k])
  const visible = Math.max(1, Math.round(tree.leaves.length * (0.4 + 0.6 * grown)))

  useLayoutEffect(() => {
    const m = leavesRef.current
    if (!m) return
    tree.leaves.forEach((l, i) => {
      m.setMatrixAt(i, l.m)
      m.setColorAt(i, l.c)
    })
    m.count = visible
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [tree, visible])

  useLayoutEffect(
    () => () => {
      tree.bark.dispose()
      leafGeo.dispose()
    },
    [tree, leafGeo],
  )

  useFrame(({ clock }) => {
    if (crown.current) crown.current.rotation.z = Math.sin(clock.elapsedTime * 0.5) * 0.008
  })

  const scale = 0.6 + 0.4 * grown
  return (
    <group position={LAYOUT.tree.pos}>
      <Pot kind={k.pot} colors={k.colors} />
      <group ref={crown} position={[0, k.soilY, 0]} scale={scale}>
        <mesh geometry={tree.bark}>
          <meshStandardMaterial color={k.bark} roughness={0.95} />
        </mesh>
        <instancedMesh ref={leavesRef} args={[leafGeo, undefined, tree.leaves.length]}>
          <meshStandardMaterial roughness={0.65} side={THREE.DoubleSide} />
        </instancedMesh>
      </group>
    </group>
  )
}
