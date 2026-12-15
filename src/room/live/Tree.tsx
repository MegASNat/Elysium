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
  droop: number // how much the outer twigs bend down (maple, bonsai)
  branchLen: number
  foliage: 'palmate' | 'pinnate' | 'blossom'
  perTip: number
  cluster: [number, number, number] // cluster radius x, y, z
  /** Squashes the crown into its silhouette: [width, height] scale of leaf offsets from the crown centre. */
  crown: [number, number]
  leafSize: number
  colors: string[]
  bark: string
  pot: 'ceramic' | 'pebbles' | 'bonsai'
  soilY: number // height of the soil surface (trunk base)
}

const KINDS: Record<TreeId, Kind> = {
  // Ref 2: a schefflera-like tree, straight trunk, full rounded crown of compound leaves.
  olive: {
    trunk: [[0, 0, 0], [0.012, 0.25, 0.006], [-0.01, 0.5, 0], [0.006, 0.7, -0.004]],
    trunkR: [0.05, 0.03],
    branches: 8,
    depth: 2,
    spread: 0.95,
    lift: 0.55,
    droop: 0.2,
    branchLen: 0.3,
    foliage: 'pinnate',
    perTip: 22,
    cluster: [0.2, 0.17, 0.2],
    crown: [1.1, 1.3],
    leafSize: 1.25,
    colors: ['#7fb23e', '#93c24c', '#6a9f33', '#5a8c2c', '#a8cf5e'],
    bark: '#6b4a32',
    pot: 'ceramic',
    soilY: 0.44,
  },
  // Ref 1: a Japanese red maple, slender curving trunk, wide layered umbrella crown, drooping edges.
  lemon: {
    trunk: [[0, 0, 0], [0.04, 0.3, 0.015], [-0.03, 0.62, 0], [0.05, 0.9, -0.015], [0.01, 1.08, 0]],
    trunkR: [0.042, 0.02],
    branches: 7,
    depth: 3,
    spread: 1.15,
    lift: 0.12,
    droop: 0.55,
    branchLen: 0.3,
    foliage: 'palmate',
    perTip: 28,
    cluster: [0.18, 0.12, 0.18],
    crown: [1.0, 1.7],
    leafSize: 1,
    colors: ['#c8321a', '#d8431f', '#e5592a', '#b3261c', '#ee7a35', '#a71f17'],
    bark: '#3f271d',
    pot: 'pebbles',
    soilY: 0.2,
  },
  // Ref 3: a cherry-blossom bonsai, thick twisting S trunk, dense dome of tiny flowers.
  blossom: {
    trunk: [[0, 0, 0], [0.08, 0.1, 0.02], [-0.06, 0.22, 0], [0.05, 0.34, -0.02], [-0.01, 0.44, 0]],
    trunkR: [0.08, 0.03],
    branches: 7,
    depth: 2,
    spread: 1.2,
    lift: 0.1,
    droop: 0.25,
    branchLen: 0.25,
    foliage: 'blossom',
    perTip: 200,
    cluster: [0.16, 0.18, 0.16],
    crown: [1.0, 1.3],
    leafSize: 1.35,
    colors: ['#f48fb1', '#f7a8c4', '#ec6f9a', '#f9c9d4', '#fbd3dc', '#e85d8f'],
    bark: '#3e2e26',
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

/**
 * A leaf as a fan of triangles around a centre point, so it can be folded along the midrib
 * and cupped like a real leaf (flat cut-outs read as paper stars). `radius(a)` is the outline,
 * with angle 0 pointing along the leaf (+y).
 */
function fanLeaf(radius: (a: number) => number, n: number, centre: number, fold: number, cup: number) {
  const pos: number[] = [0, centre, 0]
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = radius(a)
    pos.push(Math.sin(a) * r, centre + Math.cos(a) * r, 0)
  }
  const idx: number[] = []
  for (let i = 1; i <= n; i++) idx.push(0, i, i + 1)
  const g = new THREE.BufferGeometry()
  const arr = new Float32Array(pos)
  for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i]
    const y = arr[i + 1]
    arr[i + 2] = fold * Math.abs(x) - cup * (y - centre) * (y - centre) // V along the midrib, tips curl down
  }
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function leafGeometry(kind: Kind['foliage']) {
  if (kind === 'palmate') {
    // Japanese maple: seven deep, pointed lobes spread like a hand, with a small notch at the stem.
    const lobes = 7
    const spread = Math.PI * 1.55 // lobes fan over ~280°
    const leaf = fanLeaf(
      (a) => {
        const t = ((a + Math.PI) % (Math.PI * 2)) - Math.PI // -π..π, 0 = tip
        if (Math.abs(t) > spread / 2) return 0.012 // stem notch
        const u = ((t + spread / 2) / spread) * (lobes - 1) // 0..6 across lobes
        const f = Math.abs(u - Math.round(u)) // 0 at a lobe tip, 0.5 between lobes
        const len = 1 - 0.28 * Math.pow(Math.abs(t) / (spread / 2), 2) // side lobes shorter
        const serr = 0.04 * Math.abs(Math.sin(u * Math.PI * 6))
        return 0.062 * len * (0.3 + 0.7 * Math.pow(1 - 2 * f, 1.6)) * (1 - serr)
      },
      84,
      0.01,
      0.18,
      2.2,
    )
    return leaf
  }
  if (kind === 'blossom') {
    // A five-petal cherry flower, cupped.
    return fanLeaf((a) => 0.019 * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos((a * 5) / 2)), 0.5)), 40, 0, 0, 6)
  }
  // Compound leaf (schefflera / money tree): leaflets radiating from one stalk tip.
  // each leaflet a long pointed oval, its base at the stalk tip
  const ell = (a: number) => 1 / Math.sqrt((Math.sin(a) / 0.017) ** 2 + (Math.cos(a) / 0.05) ** 2)
  const leaflet = fanLeaf((a) => ell(a) * (Math.cos(a) > 0 ? 1 + 0.25 * Math.cos(a) ** 8 : 1), 28, 0.05, 0.25, 4)
  const parts: THREE.BufferGeometry[] = []
  const count = 7
  for (let i = 0; i < count; i++) {
    const g = leaflet.clone()
    const ang = (i - (count - 1) / 2) * 0.42
    const s = 1 - Math.abs(i - (count - 1) / 2) * 0.09
    g.scale(s, s, s)
    g.rotateX(0.25) // leaflets droop a little away from the stalk
    g.rotateZ(-ang)
    parts.push(g)
  }
  leaflet.dispose()
  const merged = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())
  return merged
}

function buildTree(k: Kind, seed: number) {
  const rand = rng(seed)
  const parts: THREE.BufferGeometry[] = []
  const tips: { p: THREE.Vector3; d: THREE.Vector3 }[] = []
  const trunk = new THREE.CatmullRomCurve3(k.trunk.map((p) => new THREE.Vector3(...p)))
  parts.push(taperedTube(trunk, k.trunkR[0], k.trunkR[1], 32, 12))

  const up = new THREE.Vector3(0, 1, 0)
  const grow = (start: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number, level: number) => {
    const bend = new THREE.Vector3(rand() - 0.5, rand() * 0.3, rand() - 0.5).multiplyScalar(len * 0.3)
    // outer twigs arch over and droop (maple, bonsai)
    const sag = new THREE.Vector3(0, -k.droop * len * (level / (k.depth + 1)), 0)
    const end = start.clone().addScaledVector(dir, len).add(bend).add(sag)
    const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(rand() - 0.5, (rand() - 0.2) * 0.6, rand() - 0.5).multiplyScalar(len * 0.16))
    const c = new THREE.CatmullRomCurve3([start, mid, end])
    parts.push(taperedTube(c, r, r * 0.62, 8, 6))
    const along = end.clone().sub(mid).normalize()
    if (depth === 0) {
      tips.push({ p: end, d: along })
      return
    }
    tips.push({ p: mid.clone().lerp(end, 0.6), d: along }) // leaves along the limb too
    const kids = depth >= 2 ? 3 : 2
    for (let i = 0; i < kids; i++) {
      const turn = ((i / (kids - 1)) * 2 - 1) * (0.55 + rand() * 0.45)
      const d = along.clone().applyAxisAngle(up, turn)
      d.lerp(up, k.lift * 0.35).normalize()
      grow(end, d, len * (0.68 + rand() * 0.1), r * 0.62, depth - 1, level + 1)
    }
  }

  const top = trunk.getPointAt(1)
  for (let i = 0; i < k.branches; i++) {
    const a = (i / k.branches) * Math.PI * 2 + rand() * 0.6
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const dir = out.multiplyScalar(Math.sin(k.spread)).add(up.clone().multiplyScalar(Math.cos(k.spread) * (0.4 + k.lift))).normalize()
    // start a little below the top so the crown fills in
    const start = trunk.getPointAt(0.8 + 0.2 * (i / k.branches))
    grow(i === 0 ? top.clone() : start, dir, k.branchLen * (0.85 + rand() * 0.3), k.trunkR[1] * 0.9, k.depth - 1, 1)
  }
  const bark = mergeGeometries(parts)!
  parts.forEach((p) => p.dispose())

  // Crown centre and size, for leaf orientation and the fake ambient shading.
  const box = new THREE.Box3()
  tips.forEach((t) => box.expandByPoint(t.p))
  const centre = box.getCenter(new THREE.Vector3())
  centre.y -= (box.max.y - box.min.y) * 0.15
  const size = box.getSize(new THREE.Vector3())
  const reach = Math.max(size.x, size.z) / 2 + 0.05

  const leaves: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const q = new THREE.Quaternion()
  const twist = new THREE.Quaternion()
  const normal = new THREE.Vector3()
  const zAxis = new THREE.Vector3(0, 0, 1)
  for (const t of tips) {
    for (let i = 0; i < k.perTip; i++) {
      const off = new THREE.Vector3((rand() * 2 - 1) * k.cluster[0], (rand() * 2 - 0.5) * k.cluster[1], (rand() * 2 - 1) * k.cluster[2])
      if (off.lengthSq() > k.cluster[0] * k.cluster[0] * 1.1) off.multiplyScalar(0.7) // rounder clusters
      if (k.foliage === 'blossom') off.y = Math.abs(off.y) // blossom clouds sit on top of the branches
      const p = t.p.clone().add(off)
      // squash into the kind's silhouette (umbrella, dome, oval)
      p.x = centre.x + (p.x - centre.x) * k.crown[0]
      p.z = centre.z + (p.z - centre.z) * k.crown[0]
      p.y = centre.y + (p.y - centre.y) * k.crown[1]
      // Leaves face outward and up to the light, with a natural random tilt and spin.
      normal.copy(p).sub(centre).setY(0).normalize().add(new THREE.Vector3(0, 0.7, 0))
      normal.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.9)).normalize()
      q.setFromUnitVectors(zAxis, normal)
      twist.setFromAxisAngle(zAxis, rand() * Math.PI * 2)
      q.multiply(twist)
      const s = (0.75 + rand() * 0.5) * k.leafSize
      // Inner and lower leaves sit in shade; outer, upper ones catch the light.
      const radial = Math.min(1, p.clone().sub(centre).setY(0).length() / reach)
      const height = THREE.MathUtils.clamp((p.y - box.min.y) / Math.max(0.05, size.y), 0, 1)
      const light = 0.62 + 0.25 * radial + 0.18 * height
      const c = new THREE.Color(k.colors[Math.floor(rand() * k.colors.length)]).multiplyScalar(Math.min(1.08, light))
      leaves.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)), c })
    }
  }
  // Cap the crown: branch tips rarely reach the very top, so lay extra leaves over the upper half of
  // the crown's outline. This closes the bald patch Meg saw on top of every tree.
  const lb = new THREE.Box3()
  const lp = new THREE.Vector3()
  leaves.forEach((l) => lb.expandByPoint(lp.setFromMatrixPosition(l.m)))
  const lc = lb.getCenter(new THREE.Vector3())
  const lh = lb.getSize(new THREE.Vector3()).multiplyScalar(0.5)
  // A rounded dome, not a flat lid: its height is at least 3/4 of the crown's half width.
  const domeH = Math.max(lh.y, Math.max(lh.x, lh.z) * 0.75)
  const capCount = Math.round(leaves.length * 0.6)
  const minCos = Math.cos(THREE.MathUtils.degToRad(80))
  for (let i = 0; i < capCount; i++) {
    const theta = rand() * Math.PI * 2
    const phi = Math.acos(minCos + rand() * (1 - minCos)) // 0 = straight up
    const r = 0.8 + rand() * 0.22
    const p = new THREE.Vector3(
      lc.x + lh.x * r * Math.sin(phi) * Math.cos(theta),
      lc.y + domeH * r * Math.cos(phi),
      lc.z + lh.z * r * Math.sin(phi) * Math.sin(theta),
    )
    normal.copy(p).sub(lc).normalize().add(new THREE.Vector3(0, 0.6, 0))
    normal.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.8)).normalize()
    q.setFromUnitVectors(zAxis, normal)
    twist.setFromAxisAngle(zAxis, rand() * Math.PI * 2)
    q.multiply(twist)
    const sz = (0.75 + rand() * 0.5) * k.leafSize
    const light = 0.85 + 0.2 * Math.cos(phi)
    const c = new THREE.Color(k.colors[Math.floor(rand() * k.colors.length)]).multiplyScalar(Math.min(1.08, light))
    leaves.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(sz, sz, sz)), c })
  }
  // Fill from the inside out, so a young tree looks full in the middle rather than patchy.
  const mid = new THREE.Vector3(centre.x, top.y, centre.z)
  const v = new THREE.Vector3()
  leaves.sort((a, b) => v.setFromMatrixPosition(a.m).distanceTo(mid) - new THREE.Vector3().setFromMatrixPosition(b.m).distanceTo(mid))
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

/**
 * Stage 0 is just the pot with soil: the seed is planted. From stage 1 the tree appears and
 * fills out week by week. Tapping it (or its pot) calls `onClick`.
 */
export function Tree({ kind, stage, onClick }: { kind: TreeId; stage: number; onClick?: () => void }) {
  const LAYOUT = useLayout()
  const k = KINDS[kind] ?? KINDS.olive
  const crown = useRef<THREE.Group>(null)
  const leavesRef = useRef<THREE.InstancedMesh>(null)
  const planted = stage === 0 // only the pot for now
  const grown = Math.min(1, Math.max(0, stage - 1) / (TREE_STAGES - 1)) // 0..1 from stage 1 to 6
  const tree = useMemo(() => buildTree(k, kind === 'olive' ? 3 : kind === 'lemon' ? 9 : 17), [k, kind])
  const leafGeo = useMemo(() => leafGeometry(k.foliage), [k])
  // Always the whole crown, top included: the tree grows by size, never by losing its outer leaves.
  const visible = tree.leaves.length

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
    <group
      position={LAYOUT.tree.pos}
      onClick={
        onClick &&
        ((e) => {
          e.stopPropagation()
          onClick()
        })
      }
      onPointerOver={onClick && (() => (document.body.style.cursor = 'pointer'))}
      onPointerOut={onClick && (() => (document.body.style.cursor = ''))}
    >
      <Pot kind={k.pot} colors={k.colors} />
      {/* an invisible tap target the size of the grown tree, so the pot alone is easy to tap too */}
      {onClick && (
        <mesh position={[0, planted ? 0.4 : 0.9, 0]}>
          <cylinderGeometry args={[0.42, 0.42, planted ? 0.8 : 1.8, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      <group ref={crown} position={[0, k.soilY, 0]} scale={scale} visible={!planted}>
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
