import { Html, OrbitControls, Outlines, Sparkles, useGLTF, useTexture } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { HOUSES, type RoomStyleId } from '../house/rooms'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { FIREFLY_COLORS, PALETTES, REWARDS } from '../state/catalog'
import { useElysium } from '../state/store'
import { treeStage } from '../state/stats'
import type { PaletteId } from '../state/types'
import { Books } from './live/Books'
import { Decor } from './live/Decor'
import { DeskClock, type ClockState } from './live/DeskClock'
import { cameraFor, layoutFor, shelfPose, type CameraPoses } from './live/layout'
import { Fireflies } from './live/Fireflies'
import { Outdoors } from './live/Outdoors'
import { Tree } from './live/Tree'
import { timeOfDay, WindowView, type TimeOfDay } from './live/WindowView'
import { Steam } from './Steam'
import { THEMES, type RoomTheme } from './themes'

type V3 = [number, number, number]

/**
 * The room is a Blender scene (blender/scripts/build_rooms.py) exported as a Draco-compressed
 * GLB with all lighting baked in: Shell (floor, window), Walls, Props (furniture), Sofa and Lamp.
 * Every surface shows its baked texture unlit, so it costs almost nothing to draw. Tapping the
 * lamp cross-fades to a second bake made with the lamp switched off.
 *
 * On top of the bake, the app adds the live things that change with her: the books, the tree,
 * the desk clock and the window view (src/room/live/). A shared tint follows the
 * real time of day and warms during breaks; Walls and Sofa can be recoloured by palette.
 */
const DRACO = '/draco/'
const modelUrl = (style: RoomStyleId) => `/models/rooms/${style}.glb`
const offUrl = (style: RoomStyleId, part: 'shell' | 'props') => `/models/rooms/${style}-${part}-lamp-off.jpg`

const TOD_TINT: Record<TimeOfDay, V3> = {
  morning: [1.02, 0.98, 0.94],
  day: [1, 1, 1],
  sunset: [1.05, 0.92, 0.82],
  night: [0.72, 0.74, 0.9],
}
const BREAK_WARMTH: V3 = [1.08, 0.95, 0.82]

type Shared = { tint: { value: THREE.Color }; lampOff: { value: number } }

/**
 * Unlit material that shows the lamp-on bake, the lamp-off bake, or a blend of both, times the
 * shared tint. With `recolor`, the texel's brightness is kept and its colour swapped for `color`.
 */
function bakedMaterial(source: THREE.Material, off: THREE.Texture, shared: Shared, recolor?: { color: THREE.Color; refLum: number }) {
  const on = (source as THREE.MeshStandardMaterial).map
  const uniforms = {
    offMap: { value: off },
    groupColor: { value: recolor?.color ?? new THREE.Color(1, 1, 1) },
    refLum: { value: recolor?.refLum ?? 1 },
    recolor: { value: recolor ? 1 : 0 },
  }
  const mat = new THREE.MeshBasicMaterial({ map: on })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, shared)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
uniform sampler2D offMap; uniform float lampOff; uniform vec3 tint;
uniform vec3 groupColor; uniform float refLum; uniform float recolor;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec4 texel = mix(texture2D(map, vMapUv), texture2D(offMap, vMapUv), lampOff);
if (recolor > 0.5) {
  float r = dot(texel.rgb, vec3(0.299, 0.587, 0.114)) / refLum;
  r = r < 1.0 ? r : 1.0 + (r - 1.0) * 0.35; // soften highlights so the colour isn't washed to white
  texel.rgb = min(groupColor * r, vec3(1.0));
}
diffuseColor *= texel;
diffuseColor.rgb *= tint;`,
      )
  }
  mat.customProgramCacheKey = () => 'baked-room-v2'
  return { mat, uniforms }
}

/**
 * Average brightness of the bake under a mesh, so a recolour keeps its light and shade.
 * Samples triangle centres (vertices sit on island edges, where the bake fades to black).
 */
function averageLum(image: CanvasImageSource & { width: number; height: number }, geom: THREE.BufferGeometry) {
  const uv = geom.getAttribute('uv')
  if (!uv) return 0.7
  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return 0.7
  ctx.drawImage(image, 0, 0, S, S)
  const data = ctx.getImageData(0, 0, S, S).data
  const index = geom.getIndex()
  const tris = (index ? index.count : uv.count) / 3
  const vert = (i: number) => (index ? index.getX(i) : i)
  const step = Math.max(1, Math.floor(tris / 600))
  const lin = (c: number) => Math.pow(c / 255, 2.2)
  let sum = 0
  let n = 0
  for (let t = 0; t < tris; t += step) {
    const [i0, i1, i2] = [vert(t * 3), vert(t * 3 + 1), vert(t * 3 + 2)]
    const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3
    const v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3 // flipY=false: v runs down the image
    const x = Math.min(S - 1, Math.max(0, Math.floor(u * S)))
    const y = Math.min(S - 1, Math.max(0, Math.floor(v * S)))
    const o = (y * S + x) * 4
    const l = 0.299 * lin(data[o]) + 0.587 * lin(data[o + 1]) + 0.114 * lin(data[o + 2])
    if (l > 0.01) {
      sum += l
      n++
    }
  }
  return n ? sum / n : 0.7
}

function BakedRoom({
  style,
  theme,
  palette,
  shared,
  lampOn,
  onLamp,
}: {
  style: RoomStyleId
  theme: RoomTheme
  palette: PaletteId
  shared: Shared
  lampOn: boolean
  onLamp: () => void
}) {
  const reduced = usePrefersReducedMotion()
  const { nodes } = useGLTF(modelUrl(style), DRACO)
  const [shellOff, propsOff] = useTexture([offUrl(style, 'shell'), offUrl(style, 'props')])
  const [hover, setHover] = useState(false)

  const shell = nodes.Shell as THREE.Mesh
  const props = nodes.Props as THREE.Mesh
  const lamp = nodes.Lamp as THREE.Mesh
  // Added in decision 0007; older builds of the GLB don't have them, so they are optional.
  const walls = nodes.Walls as THREE.Mesh | undefined
  const sofa = nodes.Sofa as THREE.Mesh | undefined

  const mats = useMemo(() => {
    for (const t of [shellOff, propsOff]) {
      t.flipY = false // glTF texture convention
      t.colorSpace = THREE.SRGBColorSpace
    }
    const p = PALETTES.find((x) => x.id === palette)
    const recolor = (mesh: THREE.Mesh | undefined, hex: string | null | undefined) => {
      if (!mesh || !hex) return undefined
      const map = (mesh.material as THREE.MeshStandardMaterial).map
      const img = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined
      return { color: new THREE.Color(hex), refLum: img ? averageLum(img, mesh.geometry) : 0.7 }
    }
    return {
      shell: bakedMaterial(shell.material as THREE.Material, shellOff, shared),
      props: bakedMaterial(props.material as THREE.Material, propsOff, shared),
      walls: walls && bakedMaterial(walls.material as THREE.Material, shellOff, shared, recolor(walls, p?.wall)),
      sofa: sofa && bakedMaterial(sofa.material as THREE.Material, propsOff, shared, recolor(sofa, p?.sofa)),
    }
  }, [shell, props, walls, sofa, shellOff, propsOff, shared, palette])

  useEffect(
    () => () => void [mats.shell, mats.props, mats.walls, mats.sofa].forEach((m) => m?.mat.dispose()),
    [mats],
  )
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : ''
    return () => void (document.body.style.cursor = '')
  }, [hover])

  // Gentle cross-fade between the two bakes (instant with reduced motion).
  useFrame((_, dt) => {
    const target = lampOn ? 0 : 1
    const u = shared.lampOff
    u.value = reduced ? target : THREE.MathUtils.damp(u.value, target, 3, dt)
  })

  /** Keep each part's own placement from the GLB. */
  const at = (n: THREE.Object3D) => ({ position: n.position, quaternion: n.quaternion, scale: n.scale })
  const steam = Object.values(nodes).filter((n) => n.name.startsWith('steam'))
  // "Try me" floats above the lamp until she has tapped it once.
  const [tried, setTried] = useState(() => {
    try {
      return localStorage.getItem('elysium.lampTried') === '1'
    } catch {
      return false
    }
  })
  const hintAt = useMemo(() => {
    const box = new THREE.Box3().setFromObject(lamp)
    const c = box.getCenter(new THREE.Vector3())
    return [c.x, box.max.y + 0.18, c.z] as V3
  }, [lamp])
  const ink = theme.outline
  const outline = ink && <Outlines thickness={ink.thickness} color={ink.color} angle={Math.PI} />

  return (
    <group>
      <mesh {...at(shell)} geometry={shell.geometry} material={mats.shell.mat} />
      {walls && mats.walls && <mesh {...at(walls)} geometry={walls.geometry} material={mats.walls.mat} />}
      <mesh {...at(props)} geometry={props.geometry} material={mats.props.mat}>
        {outline}
      </mesh>
      {sofa && mats.sofa && (
        <mesh {...at(sofa)} geometry={sofa.geometry} material={mats.sofa.mat}>
          {outline}
        </mesh>
      )}
      <mesh
        {...at(lamp)}
        geometry={lamp.geometry}
        material={mats.props.mat}
        onClick={(e) => {
          e.stopPropagation()
          onLamp()
          if (!tried) {
            setTried(true)
            try {
              localStorage.setItem('elysium.lampTried', '1')
            } catch {
              /* ignore */
            }
          }
        }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
      >
        {outline}
      </mesh>
      {!tried && (
        <Html position={hintAt} center zIndexRange={[5, 0]}>
          <div className="lamp-hint">Try me</div>
        </Html>
      )}
      {theme.extras.steam &&
        !reduced &&
        steam.map((n) => <Steam key={n.name} position={n.position.toArray() as V3} />)}
    </group>
  )
}

/** Eases the tint toward the time of day, warmer during breaks. */
function TintDriver({ shared, tod, warm, still }: { shared: Shared; tod: TimeOfDay; warm: boolean; still: boolean }) {
  const goal = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    const t = TOD_TINT[tod]
    const w = warm ? BREAK_WARMTH : [1, 1, 1]
    goal.setRGB(t[0] * w[0], t[1] * w[1], t[2] * w[2])
    if (still) shared.tint.value.copy(goal)
    else shared.tint.value.lerp(goal, 1 - Math.exp(-1.5 * dt))
  })
  return null
}

/**
 * Moves the camera: in from outside on entry, then to the desk view (focus) or the
 * whole-room view (free). In the Cabin, focus mode first pauses on the whole house, then
 * walks in to the desk. Once there, she can always drag to look around and scroll or pinch
 * to zoom. `recenter` bumps glide the camera back to the current view.
 */
function CameraRig({
  poses,
  mode,
  still,
  recenter,
  intro,
  shelf,
}: {
  poses: CameraPoses
  mode: 'focus' | 'free'
  still: boolean
  recenter: number
  intro: boolean
  /** Bookshelf in the middle of the screen (camera held still there). */
  shelf: { pos: [number, number, number]; target: [number, number, number] } | null
}) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const look = useRef(new THREE.Vector3(...poses.free.target))
  const settled = useRef(false)
  // 'house' = holding on the whole-house view before walking in to the desk.
  const [phase, setPhase] = useState<'house' | 'goal'>(intro && mode === 'focus' && !still ? 'house' : 'goal')
  // After a study session the camera stays at the desk (Meg, 2026-12-15): free look starts from
  // there instead of stepping back to the whole house. Only a visit without a session starts outside.
  const [deskHome] = useState(mode === 'focus')
  const pose = shelf ?? (phase === 'house' || (mode === 'free' && !deskHome) ? poses.free : poses.focus)
  const goalPos = useMemo(() => new THREE.Vector3(...pose.pos), [pose])
  const goalTarget = useMemo(() => new THREE.Vector3(...pose.target), [pose])

  useEffect(() => {
    settled.current = false
    if (controls) controls.enabled = false
  }, [mode, controls, recenter, pose])

  // A "Back to my desk" press during the house pause skips straight to the desk.
  useEffect(() => {
    if (recenter || shelf) setPhase('goal')
  }, [recenter, shelf])

  useFrame((_, dt) => {
    if (settled.current) return
    // The walk-in from the whole house to the desk runs quicker than other camera moves.
    const k = still ? 1 : 1 - Math.exp((intro && mode === 'focus' ? -3.2 : -1.8) * dt)
    camera.position.lerp(goalPos, k)
    look.current.lerp(goalTarget, k)
    camera.lookAt(look.current)
    // The house pause only needs a rough arrival, so the walk-in doesn't crawl through its last centimetres.
    const near = phase === 'house' ? 0.25 : 0.01
    if (camera.position.distanceTo(goalPos) < near && look.current.distanceTo(goalTarget) < near) {
      settled.current = true
      if (shelf) return // held still in front of the shelf
      if (phase === 'house') {
        setTimeout(() => setPhase('goal'), 350)
        return
      }
      if (controls) {
        controls.target.copy(goalTarget)
        controls.enabled = true
        controls.update()
      }
    }
  })
  return null
}

export type RoomProps = {
  mode: 'focus' | 'free'
  clock: ClockState
  onClock?: () => void
  /** Break time: the room light warms. */
  breakTime: boolean
  /** Hide this session's book until it is named (it is still in progress). */
  hideSessionId?: string
  /** The book that just joined the shelf, to animate in. */
  freshId?: string
  /** Increase to glide the camera back to the desk (focus) or room (free) view. */
  recenter?: number
  lampOn: boolean
  onLamp: () => void
  /** The bookshelf is brought to the middle of the screen. */
  shelfView?: boolean
  onShelf?: () => void
  selectedBookId?: string | null
  onBook?: (id: string | null) => void
  /** Tapping the tree opens its card. */
  onTree?: () => void
}

export function Room({
  mode,
  clock,
  onClock,
  breakTime,
  hideSessionId,
  freshId,
  recenter = 0,
  lampOn,
  onLamp,
  shelfView = false,
  onShelf,
  selectedBookId,
  onBook,
  onTree,
}: RoomProps) {
  const { profile, sessions } = useElysium()
  const style = profile.style
  const theme = THEMES[style]
  const poses = cameraFor(style)
  // The Cabin and the Parisian apartment stand in a real 3D world (meadow or Paris street).
  const cabin = style === 'cabin' || style === 'parisian'
  const shelf = useMemo(() => (shelfView ? shelfPose(layoutFor(style)) : null), [shelfView, style])
  const reduced = usePrefersReducedMotion()
  const [tod, setTod] = useState<TimeOfDay>(timeOfDay)
  const shared = useMemo<Shared>(() => ({ tint: { value: new THREE.Color(...TOD_TINT[timeOfDay()]) }, lampOff: { value: 0 } }), [])
  const onShelfBooks = useMemo(() => sessions.filter((s) => s.id !== hideSessionId), [sessions, hideSessionId])
  const stage = useMemo(() => treeStage(sessions), [sessions])
  // Gifts she placed (only ones her tree has opened) and her firefly colour.
  const decor = useMemo(() => (profile.decor ?? []).filter((id) => (REWARDS.find((r) => r.id === id)?.stage ?? 99) <= stage), [profile.decor, stage])
  const fireflyGift = REWARDS.find((r) => r.kind === 'fireflies')
  const fireflyColor = fireflyGift && stage >= fireflyGift.stage ? FIREFLY_COLORS.find((c) => c.id === profile.fireflyColor)?.color : undefined

  // The window follows her real clock.
  useEffect(() => {
    const id = setInterval(() => setTod(timeOfDay()), 60_000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className={`room room--${style}`} style={{ background: theme.backdrop }}>
      <Canvas
        className="room__canvas"
        camera={{ position: reduced ? poses.free.pos : poses.start, fov: 45, far: 900 }}
        dpr={[1, 1.5]}
        flat /* the bake is already tone-mapped in Blender (AgX) */
        gl={{ antialias: false, powerPreference: 'high-performance', alpha: true }}
      >
        {/* Only the live objects are lit; the baked room ignores these lights. */}
        <hemisphereLight args={['#fff6e6', '#8a7a6a', 1.4]} />
        <directionalLight position={[2, 4, 3]} intensity={1.6} color="#fff1d8" />
        <Suspense fallback={null}>
          <BakedRoom key={style} style={style} theme={theme} palette={profile.palette} shared={shared} lampOn={lampOn} onLamp={onLamp} />
          <Books sessions={onShelfBooks} freshId={freshId} shelfView={shelfView} selectedId={selectedBookId} onShelf={onShelf} onBook={onBook} />
          <Tree kind={profile.tree} stage={stage} onClick={shelfView ? undefined : onTree} />
          {cabin && <Decor items={decor} />}
          <DeskClock state={clock} onClick={onClock} clickable={mode === 'focus'} />
          {cabin ? (
            <Outdoors weather={profile.weather} tod={tod} still={reduced} setting={style === 'parisian' ? 'city' : 'meadow'} />
          ) : (
            <WindowView weather={profile.weather} tod={tod} still={reduced} />
          )}
        </Suspense>
        {theme.extras.dust && !reduced && (
          <Sparkles count={70} scale={[2.2, 2.2, 2.6]} position={[0, 1.6, -2.6]} size={2.4} speed={0.12} color="#fff2c9" opacity={0.8} />
        )}
        {/* A little warm magic: golden motes drifting through both houses. */}
        {cabin && (
          <>
            <Fireflies still={reduced} night={tod === 'night' || tod === 'sunset'} count={30} color={fireflyColor} />
            {/* a few more around the desk and window, where her eyes rest while she studies */}
            <Fireflies still={reduced} night={tod === 'night' || tod === 'sunset'} count={18} color={fireflyColor} min={[-1.7, 0.95, -4.05]} max={[1.9, 2.7, -2.7]} scatter={29} />
          </>
        )}
        <TintDriver shared={shared} tod={tod} warm={breakTime} still={reduced} />
        <CameraRig key={style} poses={poses} mode={mode} still={reduced} recenter={recenter} intro={cabin} shelf={shelf} />
        <OrbitControls
          makeDefault
          enabled={false}
          target={poses.free.target}
          enablePan={false}
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.5}
          zoomSpeed={0.6}
          minDistance={1.2}
          maxDistance={poses.limits.maxDistance}
          minPolarAngle={poses.limits.minPolar}
          maxPolarAngle={poses.limits.maxPolar}
          minAzimuthAngle={-poses.limits.azimuth}
          maxAzimuthAngle={poses.limits.azimuth}
        />
        {/* Light, shadows and AO are baked; only a soft glow and vignette are added live. */}
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={theme.glow} radius={0.6} />
          <Vignette offset={0.3} darkness={0.4} />
        </EffectComposer>
      </Canvas>
      {theme.extras.paperGrain && <div className="room__grain" aria-hidden="true" />}
    </div>
  )
}

// Fetch the house she will walk into in the background.
useGLTF.preload(modelUrl(HOUSES[0].style ?? 'sketch'), DRACO)

export default Room
