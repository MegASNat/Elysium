import { OrbitControls, Sparkles } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useMemo, useRef, type ReactNode } from 'react'
import type { RoomStyleId } from '../house/rooms'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { Armchair, BookStack, Bookshelf, Chair, CocoaTreats, Desk, FairyLights, FloorLamp, InkAndPapers, Mug, Plant, Rug } from './Furniture'
import { ROOM_RADIUS, RoomShell, WALL_HEIGHT } from './Shell'
import { ThemeContext, useRoomTheme, type ThemeCtx } from './ThemeContext'
import { THEMES } from './themes'
import { floorPlanks, toonGradient, wallFinish, woodGrain } from './textures'
import { inkMaterial } from './inkMaterial'

type V3 = [number, number, number]

/** Rotation (around Y) that makes an object at (x, z) face the room's centre. */
const faceCenter = (x: number, z: number): V3 => [0, Math.atan2(-x, -z), 0]

function Scene() {
  return (
    <>
      <RoomShell />
      <Rug position={[0, 0, -1.4]} />
      <Desk position={[0, 0, -3.35]} />
      <Chair position={[0.15, 0, -2.55]} rotation={[0, Math.PI + 0.15, 0]} />
      <Bookshelf position={[3.0, 0, -2.55]} rotation={faceCenter(3.0, -2.55)} />
      <FloorLamp position={[-2.75, 0, -2.55]} />
      <Plant position={[-1.55, 0, -3.45]} scale={1.3} />
      <DeskTop />
      <SideCorner />
    </>
  )
}

/** What sits on the desk depends on the style. */
function DeskTop() {
  const reduced = usePrefersReducedMotion()
  return (
    <ThemeConsumer>
      {(t) => (
        <group position={[0, 0.82, -3.35]}>
          <BookStack position={[0.7, 0, -0.1]} rotation={[0, 0.2, 0]} count={4} />
          <Mug position={[0.3, 0, 0.18]} colorIndex={0} steam={!reduced} />
          {t.extras.inkAndPapers && <InkAndPapers position={[-0.35, 0, 0.05]} />}
          {t.extras.cocoaTreats && (
            <>
              <CocoaTreats position={[-0.45, 0, 0.05]} />
              <Mug position={[-0.05, 0, 0.2]} colorIndex={1} steam={!reduced} />
            </>
          )}
        </group>
      )}
    </ThemeConsumer>
  )
}

/** Left-front corner: an armchair for the cozy style, a reading pile for the sketch style. */
function SideCorner() {
  return (
    <ThemeConsumer>
      {(t) =>
        t.extras.armchair ? (
          <Armchair position={[-2.4, 0, -0.9]} rotation={faceCenter(-2.4, -0.9)} />
        ) : (
          <group position={[-2.3, 0, -1.0]} rotation={faceCenter(-2.3, -1.0)}>
            <BookStack position={[0, 0, 0]} count={6} />
            <Mug position={[0.35, 0, 0.2]} colorIndex={1} steam={false} />
          </group>
        )
      }
    </ThemeConsumer>
  )
}

function ThemeConsumer({ children }: { children: (t: ThemeCtx) => ReactNode }) {
  return <>{children(useRoomTheme())}</>
}

const TARGET: V3 = [0, 1.25, -1.8]
const CAMERA_END: V3 = [0, 2.3, 4.6]
const CAMERA_START: V3 = [0.6, 3.3, 7.2]

/** On entering, the camera glides in from the doorway and settles (about 2.5 s). */
function CameraIntro() {
  const done = useRef(false)
  const start = useRef<number | null>(null)
  const from = useMemo(() => new THREE.Vector3(...CAMERA_START), [])
  const to = useMemo(() => new THREE.Vector3(...CAMERA_END), [])
  useFrame(({ camera, clock }) => {
    if (done.current) return
    if (start.current === null) start.current = clock.elapsedTime
    const k = Math.min(1, (clock.elapsedTime - start.current) / 2.5)
    const e = 1 - Math.pow(1 - k, 3) // ease-out cubic
    camera.position.lerpVectors(from, to, e)
    if (k >= 1) done.current = true
  })
  return null
}

/**
 * Three-light setup used by cozy interior games:
 *  - hemisphere fill (warm from above, wood bounce from below) instead of flat ambient
 *  - daylight pouring in through the window, casting the window-frame and desk shadows
 *  - a soft key from the front so faces of furniture are readable
 * The floor lamp adds a warm point light on top of this (see Furniture.tsx).
 */
function Lighting() {
  const t = useRoomTheme()
  const spot = useRef<THREE.SpotLight>(null)
  const target = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0, 0, -1.6)
    return o
  }, [])
  return (
    <>
      <hemisphereLight args={[t.sunColor, t.floor, t.ambient]} />
      <primitive object={target} />
      <spotLight
        ref={spot}
        position={[0.3, 3.6, -6.5]}
        target={target}
        angle={0.55}
        penumbra={0.7}
        intensity={t.shading === 'toon' ? 60 : 90}
        distance={14}
        decay={1.6}
        color={t.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-radius={6}
      />
      <directionalLight
        position={[2.5, 5, 4]}
        intensity={t.shading === 'toon' ? 0.9 : 0.7}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-radius={8}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
    </>
  )
}

export function Room({ style }: { style: RoomStyleId }) {
  const theme = THEMES[style]
  const reduced = usePrefersReducedMotion()
  const ctx = useMemo(
    () => ({
      ...theme,
      gradient: toonGradient(theme.toneSteps),
      ink: inkMaterial(theme.outline.color, theme.outline.thickness),
      tex: {
        wood: woodGrain(theme.wood),
        woodDark: woodGrain(theme.woodDark),
        floor: floorPlanks(theme.floor),
        wall: wallFinish(theme.wall, theme.wallFinish),
      },
    }),
    [theme],
  )

  return (
    <div className={`room room--${style}`} style={{ background: theme.backdrop }}>
      <Canvas
        className="room__canvas"
        camera={{ position: reduced ? CAMERA_END : CAMERA_START, fov: 45 }}
        dpr={[1, 1.5]}
        shadows="soft"
        flat /* tone mapping happens in the effect stack below */
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <ThemeContext.Provider value={ctx}>
          <Lighting />
          <Scene />
          {theme.extras.fairyLights && <FairyLights radius={ROOM_RADIUS} height={WALL_HEIGHT - 0.15} />}
          {theme.extras.dust && !reduced && (
            <Sparkles count={70} scale={[2.2, 2.2, 2.6]} position={[0, 1.6, -2.6]} size={2.4} speed={0.12} color="#fff2c9" opacity={0.8} />
          )}
          {!reduced && <CameraIntro />}
          <OrbitControls
            target={TARGET}
            enablePan={false}
            enableDamping
            dampingFactor={0.05}
            rotateSpeed={0.5}
            zoomSpeed={0.6}
            minDistance={3}
            maxDistance={7}
            minPolarAngle={Math.PI / 4}
            maxPolarAngle={Math.PI / 2.05}
            minAzimuthAngle={-Math.PI / 3.2}
            maxAzimuthAngle={Math.PI / 3.2}
          />
          {/* Cozy-game finishing: contact shadows (AO), glow on lights, soft vignette, filmic tone mapping. */}
          <EffectComposer multisampling={4}>
            <N8AO halfRes aoRadius={0.5} distanceFalloff={0.6} intensity={theme.shading === 'toon' ? 1.6 : 2.4} color="#3a2a22" />
            <Bloom mipmapBlur luminanceThreshold={0.95} luminanceSmoothing={0.2} intensity={0.55} radius={0.65} />
            <Vignette offset={0.3} darkness={0.45} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        </ThemeContext.Provider>
      </Canvas>
      {theme.extras.paperGrain && <div className="room__grain" aria-hidden="true" />}
    </div>
  )
}

export default Room
