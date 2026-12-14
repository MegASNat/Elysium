import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Look } from './Outdoors'

/**
 * Paris around the Parisian apartment (v4): the apartment is the top floor of a Haussmann
 * building in a street of them. Cream limestone facades with tall windows and iron balconies,
 * blue-grey zinc roofs with chimney pots, plane trees along cobbled streets. At night some
 * windows glow. Like the Cabin's meadow, it surrounds the house on every side: no backstage.
 */
type V3 = [number, number, number]

/** Street level, two storeys below the apartment floor (y 0). */
export const STREET_Y = -7

function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

const FLOOR_H = 3.1
const BAY = 3.2

/** One facade texture: bays of tall windows, balconies on the 2nd and 5th floors, shops below. */
function facadeTexture(bays: number, floors: number, night: boolean, seed: number) {
  const px = 40 // pixels per metre
  const w = Math.round(bays * BAY * px)
  const h = Math.round((floors * FLOOR_H + 1.2) * px)
  const c = document.createElement('canvas')
  c.width = Math.min(2048, w)
  c.height = Math.min(2048, h)
  const sx = c.width / w
  const sy = c.height / h
  const g = c.getContext('2d')!
  g.scale(sx, sy)
  const rand = rng(seed)
  // limestone with faint courses
  g.fillStyle = '#e7dcc6'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(150,130,100,0.18)'
  g.lineWidth = 1
  for (let y = 0; y < h; y += px * 0.5) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(w, y)
    g.stroke()
  }
  const fy = (f: number) => h - (f + 1) * FLOOR_H * px // top of floor f (0 = ground)
  // ground floor: shopfronts and a carriage door
  g.fillStyle = '#d6c8ae'
  g.fillRect(0, fy(0), w, FLOOR_H * px)
  for (let b = 0; b < bays; b++) {
    const x = b * BAY * px + 0.35 * px
    const ww = (BAY - 0.7) * px
    g.fillStyle = b % 3 === 1 ? '#3f4b45' : '#2d3a4a'
    g.fillRect(x, fy(0) + 0.5 * px, ww, (FLOOR_H - 0.5) * px)
    g.fillStyle = night && rand() < 0.6 ? 'rgba(255,210,140,0.85)' : 'rgba(170,190,205,0.35)'
    g.fillRect(x + 0.15 * px, fy(0) + 0.8 * px, ww - 0.3 * px, (FLOOR_H - 1.1) * px)
  }
  // cornice lines
  g.fillStyle = '#cdbfa5'
  g.fillRect(0, fy(0) - 0.12 * px, w, 0.24 * px)
  g.fillRect(0, fy(floors - 1) - 0.25 * px, w, 0.4 * px)
  for (let f = 1; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      const x = b * BAY * px + 0.85 * px
      const ww = (BAY - 1.7) * px
      const top = fy(f) + 0.45 * px
      const hh = (FLOOR_H - 0.9) * px
      // window surround and glass
      g.fillStyle = '#d8ccb3'
      g.fillRect(x - 0.12 * px, top - 0.12 * px, ww + 0.24 * px, hh + 0.24 * px)
      const lit = night && rand() < 0.35
      g.fillStyle = lit ? '#ffd38a' : f % 2 ? '#3b4a5c' : '#425266'
      g.fillRect(x, top, ww, hh)
      if (!lit) {
        g.fillStyle = 'rgba(255,255,255,0.12)'
        g.fillRect(x, top, ww * 0.45, hh)
      }
      g.strokeStyle = '#efe6d4'
      g.lineWidth = 0.08 * px
      g.beginPath()
      g.moveTo(x + ww / 2, top)
      g.lineTo(x + ww / 2, top + hh)
      g.moveTo(x, top + hh * 0.4)
      g.lineTo(x + ww, top + hh * 0.4)
      g.stroke()
      // wrought-iron railing: continuous balconies on floors 2 and 5, small guards elsewhere
      g.strokeStyle = '#26282b'
      g.lineWidth = 0.05 * px
      const continuous = f === 2 || f === floors - 1
      const rx0 = continuous ? b * BAY * px : x
      const rx1 = continuous ? (b + 1) * BAY * px : x + ww
      const ry = top + hh - 0.9 * px
      g.beginPath()
      g.moveTo(rx0, ry)
      g.lineTo(rx1, ry)
      for (let k = rx0; k <= rx1; k += 0.14 * px) {
        g.moveTo(k, ry)
        g.lineTo(k, top + hh)
      }
      g.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

type Block = {
  pos: V3
  rotY: number
  bays: number
  floors: number
  depth: number
  seed: number
}

/** Rows of buildings around the apartment, with streets between them. */
function useBlocks() {
  return useMemo(() => {
    const rand = rng(23)
    const out: Block[] = []
    /** Fill [x0, x1] with buildings, starting from `from` ('left' or 'right') so the edge next to her building is exact. */
    const row = (x0: number, x1: number, z: number, rotY: number, depth: number, minFloors: number, extra: number, from: 'left' | 'right' = 'left') => {
      let x = from === 'left' ? x0 : x1
      for (;;) {
        const bays = 3 + Math.floor(rand() * 3)
        const w = bays * BAY
        if (from === 'left' ? x + w > x1 + 0.01 : x - w < x0 - 0.01) break
        const cx = from === 'left' ? x + w / 2 : x - w / 2
        out.push({ pos: [cx, STREET_Y, z], rotY, bays, floors: minFloors + Math.floor(rand() * (extra + 1)), depth, seed: Math.floor(rand() * 1e6) })
        x += from === 'left' ? w + 0.05 : -(w + 0.05)
      }
    }
    // Her window looks out (towards -z) over the street at the facades opposite, low enough
    // that the sky and clouds still show above their roofs.
    row(-80, 80, -30, 0, 14, 3, 1)
    // Her own building's neighbours: street facades flush with her back wall, courtyard side
    // flush with the open front, the same height as hers (three floors and a mansard).
    row(-70, -3.96, -4.55, Math.PI, 6.6, 3, 0, 'right')
    row(3.96, 70, -4.55, Math.PI, 6.6, 3, 0)
    // Far rows, so the view never ends at an edge.
    row(-120, 120, -66, 0, 16, 6, 1)
    row(-110, 110, 60, Math.PI, 16, 6, 1)
    return out
  }, [])
}

// Facades share a few painted variants per size, so a whole street costs only a handful of textures.
const facadeCache = new Map<string, THREE.CanvasTexture>()
function sharedFacade(bays: number, floors: number, night: boolean, seed: number) {
  const key = `${bays}-${floors}-${night ? 'n' : 'd'}-${seed % 3}`
  let t = facadeCache.get(key)
  if (!t) facadeCache.set(key, (t = facadeTexture(bays, floors, night, 101 + (seed % 3) * 7919)))
  return t
}

function Building({ b, night }: { b: Block; night: boolean }) {
  const w = b.bays * BAY
  const h = b.floors * FLOOR_H + 1.2
  const tex = sharedFacade(b.bays, b.floors, night, b.seed)
  const stone = '#e2d6be'
  return (
    <group position={b.pos} rotation={[0, b.rotY, 0]}>
      {/* body: the textured facade faces +z (towards the street) */}
      <mesh position={[0, h / 2, -b.depth / 2]}>
        <boxGeometry args={[w, h, b.depth]} />
        <meshStandardMaterial attach="material-0" color={stone} roughness={0.9} />
        <meshStandardMaterial attach="material-1" color={stone} roughness={0.9} />
        <meshStandardMaterial attach="material-2" color={stone} roughness={0.9} />
        <meshStandardMaterial attach="material-3" color={stone} roughness={0.9} />
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.85} emissiveMap={night ? tex : null} emissive={night ? '#6a5236' : '#000000'} />
        <meshStandardMaterial attach="material-5" map={tex} roughness={0.85} emissiveMap={night ? tex : null} emissive={night ? '#6a5236' : '#000000'} />
      </mesh>
      {/* zinc mansard roof (a four-sided frustum: rotate first, then stretch to the footprint) */}
      <group position={[0, h + 1.4, -b.depth / 2]} scale={[w / Math.SQRT2, 1, b.depth / Math.SQRT2]}>
        <mesh rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.78, 1, 2.8, 4, 1]} />
          <meshStandardMaterial color="#7b8794" roughness={0.55} metalness={0.3} />
        </mesh>
      </group>
      {[-0.3, 0.25].map((f, i) => (
        <mesh key={i} position={[f * w, h + 3.3, -b.depth / 2 + (i ? 1 : -1)]}>
          <boxGeometry args={[0.9, 1.3, 0.5]} />
          <meshStandardMaterial color="#b9826a" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/** Plane trees along the pavements: pale mottled trunks, light green crowns. */
function StreetTrees({ look }: { look: Look }) {
  const trees = useMemo(() => {
    const out: V3[] = []
    for (let x = -60; x <= 60; x += 9) {
      out.push([x + 2, STREET_Y, -26.5])
      if (Math.abs(x) > 8) out.push([x, STREET_Y, 9])
    }
    return out
  }, [])
  const clumps = useMemo(() => {
    const rand = rng(7)
    const m: THREE.Matrix4[] = []
    const q = new THREE.Quaternion()
    for (const t of trees) {
      for (let i = 0; i < 30; i++) {
        const u = rand() * Math.PI * 2
        const r = Math.sqrt(rand()) * 2.6
        const p = new THREE.Vector3(t[0] + Math.cos(u) * r, t[1] + 6.4 + (rand() - 0.35) * 2.4, t[2] + Math.sin(u) * r * 0.85)
        const s = 0.6 + rand() * 0.55
        m.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s * 0.8, s)))
      }
    }
    return m
  }, [trees])
  const ref = useRef<THREE.InstancedMesh>(null)
  const leaf = new THREE.Color('#7fa64a').multiplyScalar(0.45 + 0.55 * look.light)
  useLayoutEffect(() => {
    const im = ref.current
    if (!im) return
    const c = new THREE.Color()
    clumps.forEach((m, i) => {
      im.setMatrixAt(i, m)
      im.setColorAt(i, c.copy(leaf).multiplyScalar(0.8 + ((i * 29) % 13) / 50))
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  })
  return (
    <group>
      {trees.map((t, i) => (
        <mesh key={i} position={[t[0], t[1] + 3, t[2]]}>
          <cylinderGeometry args={[0.18, 0.26, 6, 8]} />
          <meshStandardMaterial color="#a59a83" roughness={1} />
        </mesh>
      ))}
      <instancedMesh ref={ref} args={[undefined, undefined, clumps.length]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
    </group>
  )
}

/** Cobbled street and stone pavements. */
function Streets({ look, snow }: { look: Look; snow: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { light: { value: 1 }, snow: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vXZ; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          uniform float light; uniform float snow; varying vec2 vXZ;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){
            vec2 g = vXZ * vec2(4.0, 6.0);
            vec2 cell = floor(g + vec2(floor(g.y) * 0.5, 0.0));
            vec2 f = fract(g + vec2(floor(g.y) * 0.5, 0.0));
            float edge = smoothstep(0.0, 0.08, f.x) * smoothstep(0.0, 0.08, 1.0 - f.x) * smoothstep(0.0, 0.1, f.y) * smoothstep(0.0, 0.1, 1.0 - f.y);
            vec3 cob = vec3(0.47, 0.46, 0.45) * (0.85 + 0.3 * hash(cell));
            vec3 c = mix(vec3(0.25), cob, edge);
            // pale stone pavements along the facades
            float pav = step(abs(vXZ.y + 5.8), 1.4) + step(abs(vXZ.y + 28.6), 1.4) + step(2.2, vXZ.y);
            c = mix(c, vec3(0.74, 0.71, 0.66) * (0.92 + 0.08 * hash(floor(vXZ * 1.5))), clamp(pav, 0.0, 1.0));
            c = mix(c, vec3(0.93, 0.95, 0.97), snow * 0.85);
            gl_FragColor = vec4(c * light, 1.0);
          }`,
      }),
    [],
  )
  useLayoutEffect(() => {
    mat.uniforms.light.value = 0.5 + 0.5 * look.light
    mat.uniforms.snow.value = snow ? 1 : 0
  })
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, STREET_Y, 0]}>
      <circleGeometry args={[400, 48]} />
    </mesh>
  )
}

/**
 * The two storeys under her apartment, on the open (courtyard) side: the Blender model paints the
 * cut face plain, so a limestone facade with windows and a shop is laid just in front of it.
 */
function FloorsBelow({ night }: { night: boolean }) {
  const tex = sharedFacade(2, 2, night, 4)
  // The mansard's cut outline (from the Blender model), clad in zinc like the neighbours' roofs.
  const mansard = useMemo(() => {
    const sh = new THREE.Shape()
    sh.moveTo(-3.98, 3.9)
    sh.lineTo(3.98, 3.9)
    sh.lineTo(3.4, 6.2)
    sh.lineTo(1.85, 6.7)
    sh.lineTo(-1.85, 6.7)
    sh.lineTo(-3.4, 6.2)
    sh.closePath()
    return new THREE.ShapeGeometry(sh)
  }, [])
  return (
    <group>
      <mesh position={[0, STREET_Y + 3.49, 2.046]}>
        <planeGeometry args={[7.96, 6.98]} />
        <meshStandardMaterial map={tex} roughness={0.85} emissiveMap={night ? tex : null} emissive={night ? '#6a5236' : '#000000'} />
      </mesh>
      <mesh geometry={mansard} position={[0, 0, 2.046]}>
        <meshStandardMaterial color="#7b8794" roughness={0.55} metalness={0.3} />
      </mesh>
    </group>
  )
}

export function City({ look, night, snow }: { look: Look; night: boolean; snow: boolean }) {
  const blocks = useBlocks()
  return (
    <group>
      <FloorsBelow night={night} />
      <Streets look={look} snow={snow} />
      {blocks.map((b, i) => (
        <Building key={i} b={b} night={night} />
      ))}
      <StreetTrees look={look} />
    </group>
  )
}
