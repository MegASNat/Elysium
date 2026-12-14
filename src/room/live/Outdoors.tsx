import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { getCloudPuffTexture } from '../../sky/cloudTexture'
import type { WeatherId } from '../../state/types'
import type { TimeOfDay } from './WindowView'
import { City, STREET_Y } from './City'

/**
 * The world around the Cabin (v3): sky, sun or moon, stars, soft layered clouds, a meadow
 * with wildflowers, rolling hills, a lake and trees. It surrounds the cabin on every side,
 * so through the window and around the walls there is always real scenery, never "backstage".
 * Everything follows her local time of day and chosen weather.
 */
export type Look = { top: string; horizon: string; ground: string; sun: string; cloudTop: string; cloudBase: string; light: number }

const LOOKS: Record<TimeOfDay, Look> = {
  morning: { top: '#7fb4e6', horizon: '#fde2c6', ground: '#9cbf6a', sun: '#fff1d6', cloudTop: '#fffaf2', cloudBase: '#e9d6cf', light: 0.95 },
  day: { top: '#86aee6', horizon: '#fbdcd2', ground: '#8fbf5a', sun: '#fff4e2', cloudTop: '#fffaf6', cloudBase: '#ead6da', light: 1 }, // Golden Hour Haze: soft blue melting into a blush horizon
  sunset: { top: '#5f6fae', horizon: '#f7ae86', ground: '#8a9a55', sun: '#ffd08a', cloudTop: '#ffd9c2', cloudBase: '#9a7f9e', light: 0.8 },
  night: { top: '#0b1330', horizon: '#26345e', ground: '#2c3d2e', sun: '#e8eeff', cloudTop: '#7d89ad', cloudBase: '#2a3352', light: 0.35 },
}

function weatherLook(l: Look, w: WeatherId): Look {
  if (w === 'rain') {
    const grey = (c: string, k: number) => '#' + new THREE.Color(c).lerp(new THREE.Color('#8f9aa8'), k).getHexString()
    return { ...l, top: grey(l.top, 0.65), horizon: grey(l.horizon, 0.6), cloudTop: grey(l.cloudTop, 0.45), cloudBase: grey(l.cloudBase, 0.55), ground: grey(l.ground, 0.25), light: l.light * 0.75 }
  }
  if (w === 'snow') return { ...l, ground: '#' + new THREE.Color(l.ground).lerp(new THREE.Color('#f2f5f8'), 0.85 * l.light).getHexString(), horizon: '#' + new THREE.Color(l.horizon).lerp(new THREE.Color('#e6ecf2'), 0.5).getHexString() }
  return l
}

const SUN_DIR: Record<TimeOfDay, V3> = {
  morning: [0.55, 0.22, -0.8],
  day: [-0.3, 0.55, -0.78],
  sunset: [-0.62, 0.1, -0.78],
  night: [0.25, 0.45, -0.86],
}
type V3 = [number, number, number]

function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

/* ---------------- sky ---------------- */

function SkyDome({ look, sunDir }: { look: Look; sunDir: THREE.Vector3 }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color() },
          horizon: { value: new THREE.Color() },
          sunCol: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3() },
        },
        vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top; uniform vec3 horizon; uniform vec3 sunCol; uniform vec3 sunDir; varying vec3 vDir;
          void main(){
            float h = max(vDir.y, 0.0);
            vec3 c = mix(horizon, top, pow(h, 0.55));
            float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
            c += sunCol * (pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.12);   // soft glow around the sun
            if (vDir.y < 0.0) c = horizon;                                 // below the hills
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  )
  mat.uniforms.top.value.set(look.top)
  mat.uniforms.horizon.value.set(look.horizon)
  mat.uniforms.sunCol.value.set(look.sun)
  mat.uniforms.sunDir.value.copy(sunDir)
  return (
    <mesh material={mat} renderOrder={-10}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  )
}

function SunMoon({ night, sunDir, color }: { night: boolean; sunDir: THREE.Vector3; color: string }) {
  const glow = getCloudPuffTexture()
  const p = sunDir.clone().multiplyScalar(300)
  return (
    <group position={p}>
      <sprite scale={night ? [22, 22, 1] : [60, 60, 1]}>
        <spriteMaterial map={glow} color={color} transparent opacity={night ? 0.25 : 0.55} depthWrite={false} fog={false} />
      </sprite>
      <mesh>
        <sphereGeometry args={[night ? 6 : 9, 24, 12]} />
        <meshBasicMaterial color={night ? '#eef1ff' : '#fffaf0'} fog={false} />
      </mesh>
    </group>
  )
}

function Stars() {
  const geo = useMemo(() => {
    const rand = rng(21)
    const pts: number[] = []
    for (let i = 0; i < 900; i++) {
      const a = rand() * Math.PI * 2
      const y = 0.08 + rand() * 0.92
      const r = Math.sqrt(1 - y * y)
      pts.push(Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  }, [])
  return (
    <points geometry={geo}>
      <pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} transparent opacity={0.85} depthWrite={false} fog={false} />
    </points>
  )
}

/**
 * Clouds: each is 18–26 soft puffs in a flattened dome, lit from above (bright tops, shaded
 * bases) so they read as real fair-weather cumulus rather than flat discs. They drift slowly.
 */
function Clouds({ look, count, still, dark }: { look: Look; count: number; still: boolean; dark: boolean }) {
  const tex = getCloudPuffTexture()
  const group = useRef<THREE.Group>(null)
  const clouds = useMemo(() => {
    const rand = rng(77)
    return Array.from({ length: count }, (_, i) => {
      // Most clouds sit in the half of the sky she looks at (behind the cabin, through the window).
      const a = i < count * 0.75 ? Math.PI * 1.08 + (i / (count * 0.75)) * Math.PI * 0.84 + rand() * 0.12 : rand() * Math.PI * 2
      const dist = 200 + rand() * 100
      const y = 32 + rand() * 45
      const w = 26 + rand() * 30
      const puffs = Array.from({ length: 18 + Math.floor(rand() * 9) }, () => {
        const t = rand() * 2 - 1
        const dome = 1 - t * t
        const py = dome * w * 0.22 * rand()
        return { x: t * w * 0.5, y: py, z: (rand() - 0.5) * w * 0.3, s: w * (0.28 + 0.22 * dome + rand() * 0.12), lit: py / (w * 0.22) }
      })
      return { pos: [Math.cos(a) * dist, y, Math.sin(a) * dist] as V3, puffs }
    })
  }, [count])
  const top = new THREE.Color(look.cloudTop)
  const base = new THREE.Color(look.cloudBase)
  useFrame((_, dt) => {
    if (group.current && !still) group.current.rotation.y += dt * 0.004
  })
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={c.pos}>
          {c.puffs.map((p, j) => (
            <sprite key={j} position={[p.x, p.y, p.z]} scale={[p.s, p.s * 0.8, 1]}>
              <spriteMaterial
                map={tex}
                color={base.clone().lerp(top, Math.min(1, 0.25 + p.lit))}
                transparent
                opacity={dark ? 0.9 : 0.8}
                depthWrite={false}
                fog={false}
              />
            </sprite>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ---------------- land ---------------- */

function Meadow({ look, snow }: { look: Look; snow: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { base: { value: new THREE.Color() }, light: { value: 1 }, snow: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vXZ; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          uniform vec3 base; uniform float light; uniform float snow; varying vec2 vXZ;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
          void main(){
            float n = noise(vXZ * 0.08) * 0.55 + noise(vXZ * 0.6) * 0.3 + noise(vXZ * 3.0) * 0.15;
            vec3 c = base * (0.82 + n * 0.36);
            c = mix(c, c * vec3(1.06, 1.05, 0.85), smoothstep(0.55, 0.8, noise(vXZ * 0.15))); // sunny dry patches
            // wildflowers: tiny specks, thicker near the cabin
            float d = length(vXZ);
            vec2 cell = floor(vXZ * 6.0);
            float f = hash(cell);
            float near = 1.0 - smoothstep(6.0, 40.0, d);
            if (snow < 0.5 && f > 0.993 - near * 0.01 && d > 4.5) {
              float k = hash(cell + 7.0);
              vec3 fl = k < 0.4 ? vec3(1.0, 0.98, 0.92) : k < 0.7 ? vec3(0.98, 0.85, 0.3) : vec3(0.62, 0.52, 0.9);
              vec2 inCell = fract(vXZ * 6.0) - 0.5;
              c = mix(c, fl, smoothstep(0.16, 0.06, length(inCell)) * 0.85);
            }
            gl_FragColor = vec4(c * light, 1.0);
          }`,
      }),
    [],
  )
  mat.uniforms.base.value.set(look.ground)
  mat.uniforms.light.value = 0.55 + 0.45 * look.light
  mat.uniforms.snow.value = snow ? 1 : 0
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <circleGeometry args={[400, 64]} />
    </mesh>
  )
}

function Hills({ look }: { look: Look }) {
  const hills = useMemo(() => {
    const rand = rng(3)
    return Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + rand() * 0.3
      const d = 170 + rand() * 90
      return { p: [Math.cos(a) * d, -2, Math.sin(a) * d] as V3, s: [60 + rand() * 60, 14 + rand() * 22, 40 + rand() * 30] as V3, k: rand() }
    })
  }, [])
  const far = new THREE.Color(look.ground).lerp(new THREE.Color(look.horizon), 0.45)
  return (
    <group>
      {hills.map((h, i) => (
        <mesh key={i} position={h.p} scale={h.s}>
          <sphereGeometry args={[1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color={far.clone().lerp(new THREE.Color(look.horizon), h.k * 0.25)} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

function Lake({ look }: { look: Look }) {
  const c = new THREE.Color(look.top).lerp(new THREE.Color(look.horizon), 0.45)
  return (
    <group position={[-38, 0.01, -70]} rotation={[-Math.PI / 2, 0, 0.2]}>
      <mesh scale={[60, 22, 1]}>
        <circleGeometry args={[1, 64]} />
        <meshBasicMaterial color={c} />
      </mesh>
      <mesh scale={[63, 24.5, 1]} position={[0, 0, -0.005]}>
        <circleGeometry args={[1, 64]} />
        <meshBasicMaterial color={new THREE.Color(look.ground).multiplyScalar(0.8)} />
      </mesh>
    </group>
  )
}

/**
 * Meadow oaks like the ones in Meg's cabin photo: a short trunk and a broad, lumpy crown made of
 * many leafy clumps, darker underneath and inside, brighter on top. All clumps of all trees are
 * one instanced mesh, so 30+ trees cost a couple of draw calls.
 */
function Trees({ look, snow }: { look: Look; snow: boolean }) {
  const { trees, clumps } = useMemo(() => {
    const rand = rng(41)
    const trees: { p: V3; s: number; k: number }[] = []
    while (trees.length < 34) {
      const a = rand() * Math.PI * 2
      const d = 22 + rand() * 110
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      if (z > -18 && Math.abs(x) < 45) continue // keep the open front and the cabin's sides clear
      trees.push({ p: [x, 0, z], s: 0.8 + rand() * 0.9, k: rand() })
    }
    const clumps: { m: THREE.Matrix4; shade: number }[] = []
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    for (const t of trees) {
      const n = 34
      const cw = 2.9 + t.k * 0.8 // crown half-width
      const ch = 2.1 + t.k * 0.5 // crown half-height
      const cy = 4.6
      for (let i = 0; i < n; i++) {
        // points on and just inside an ellipsoid, flatter underneath like an oak
        const u = rand() * Math.PI * 2
        const v = Math.acos(1 - 2 * Math.pow(rand(), 0.8))
        const r = 0.7 + rand() * 0.3
        let y = Math.cos(v) * ch * r
        if (y < 0) y *= 0.55
        const x = Math.sin(v) * Math.cos(u) * cw * r
        const z = Math.sin(v) * Math.sin(u) * cw * r
        const size = 0.75 + rand() * 0.7
        e.set(rand() * 3, rand() * 3, rand() * 3)
        q.setFromEuler(e)
        const p = new THREE.Vector3(x, cy + y, z).multiplyScalar(t.s).add(new THREE.Vector3(...t.p))
        const shade = 0.6 + 0.4 * ((y / ch + 1) / 2) // lower clumps in shade
        clumps.push({ m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(size, size * 0.85, size).multiplyScalar(t.s)), shade })
      }
    }
    return { trees, clumps }
  }, [])
  const leaf = new THREE.Color('#5d8a3a').multiplyScalar(0.45 + 0.55 * look.light)
  if (snow) leaf.lerp(new THREE.Color('#eef2f5').multiplyScalar(look.light), 0.3)
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const c = new THREE.Color()
    clumps.forEach((cl, i) => {
      m.setMatrixAt(i, cl.m)
      m.setColorAt(i, c.copy(leaf).multiplyScalar(cl.shade * (0.92 + ((i * 37) % 17) / 100)))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={t.p} scale={t.s}>
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[0.24, 0.42, 3.4, 9]} />
            <meshStandardMaterial color="#5a4332" roughness={1} />
          </mesh>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.7, 3.4, 0.1]} rotation={[0, 0, -sx * 0.8]}>
              <cylinderGeometry args={[0.1, 0.18, 1.8, 7]} />
              <meshStandardMaterial color="#5a4332" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
      <instancedMesh ref={ref} args={[undefined, undefined, clumps.length]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
    </group>
  )
}

/** A soft dark patch under the cabin so it sits on the grass. */
function ContactShadow() {
  const tex = getCloudPuffTexture()
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -1.1]}>
      <planeGeometry args={[11, 10]} />
      <meshBasicMaterial map={tex} color="#000000" transparent opacity={0.35} depthWrite={false} />
    </mesh>
  )
}

/* ---------------- weather ---------------- */

/** Grass level, just under the cabin's stone foundation (floor is y 0). */
export const GROUND_Y = -0.35

type Shelter = { x: number; z0: number; z1: number; y: number }
const CABIN: Shelter = { x: 4.3, z0: -5.0, z1: 2.6, y: 5.6 } // keep rain and snow out of the cabin

/** Rain or snow in the group's local space, falling from `top` to 0, never inside `shelter`. */
function Precipitation({ kind, top = 16, shelter = CABIN }: { kind: 'rain' | 'snow'; top?: number; shelter?: Shelter }) {
  const N = kind === 'rain' ? 2200 : 1400
  const ref = useRef<THREE.Points>(null)
  const { geo, vel } = useMemo(() => {
    const rand = rng(kind === 'rain' ? 5 : 9)
    const pos = new Float32Array(N * 3)
    const v = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rand() - 0.5) * 60
      pos[i * 3 + 1] = rand() * top
      pos[i * 3 + 2] = -45 + rand() * 60
      v[i] = kind === 'rain' ? 14 + rand() * 6 : 0.8 + rand() * 0.6
    }
    return { geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), vel: v }
  }, [N, kind, top])
  useFrame(({ clock }, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute
    const a = p.array as Float32Array
    for (let i = 0; i < N; i++) {
      a[i * 3 + 1] -= vel[i] * dt
      if (kind === 'snow') a[i * 3] += Math.sin(clock.elapsedTime * 0.6 + i) * 0.004
      const inside = Math.abs(a[i * 3]) < shelter.x && a[i * 3 + 2] > shelter.z0 && a[i * 3 + 2] < shelter.z1 && a[i * 3 + 1] < shelter.y
      if (a[i * 3 + 1] < 0 || inside) a[i * 3 + 1] = top
    }
    p.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial
        color={kind === 'rain' ? '#c9d6e6' : '#ffffff'}
        size={kind === 'rain' ? 0.05 : 0.09}
        transparent
        opacity={kind === 'rain' ? 0.55 : 0.9}
        depthWrite={false}
      />
    </points>
  )
}

/** Where the house stands: the Cabin's meadow, or a Paris street for the apartment. */
export type Setting = 'meadow' | 'city'

// Her building's row (street-local): rain and snow stay out of it.
const BUILDING_ROW: Shelter = { x: 80, z0: -4.6, z1: 2.4, y: 30 }

export function Outdoors({ weather, tod, still, setting = 'meadow' }: { weather: WeatherId; tod: TimeOfDay; still: boolean; setting?: Setting }) {
  const look = weatherLook(LOOKS[tod], weather)
  const sunDir = useMemo(() => new THREE.Vector3(...SUN_DIR[tod]).normalize(), [tod])
  const night = tod === 'night'
  const overcast = weather === 'rain' || weather === 'snow'
  const cloudCount = weather === 'sun' ? 7 : weather === 'clouds' ? 14 : 18
  return (
    <group>
      <fog attach="fog" args={[look.horizon, 90, 330]} />
      <SkyDome look={look} sunDir={sunDir} />
      {night && !overcast && <Stars />}
      {!overcast && <SunMoon night={night} sunDir={sunDir} color={look.sun} />}
      <Clouds look={look} count={cloudCount} still={still} dark={overcast} />
      {setting === 'city' ? (
        <>
          <City look={look} night={night} snow={weather === 'snow'} />
          <group position={[0, STREET_Y, 0]}>
            {!still && weather === 'rain' && <Precipitation kind="rain" top={30} shelter={BUILDING_ROW} />}
            {!still && weather === 'snow' && <Precipitation kind="snow" top={30} shelter={BUILDING_ROW} />}
          </group>
        </>
      ) : (
        /* The cabin stands on a stone foundation; the grass meets it just below the floor. */
        <group position={[0, GROUND_Y, 0]}>
          <Hills look={look} />
          <Meadow look={look} snow={weather === 'snow'} />
          <Lake look={look} />
          <Trees look={look} snow={weather === 'snow'} />
          <ContactShadow />
          {!still && weather === 'rain' && <Precipitation kind="rain" />}
          {!still && weather === 'snow' && <Precipitation kind="snow" />}
        </group>
      )}
    </group>
  )
}
